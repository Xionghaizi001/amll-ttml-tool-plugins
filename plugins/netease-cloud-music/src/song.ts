import type { PluginMetadataEntryV0 } from "@amll-ttml-tool/plugin-api";
import type {
	TrustedJsAudioFetchErrorCategoryV0,
	TrustedJsAudioFetchResultV0,
	TrustedJsAudioProviderV0,
	TrustedJsHostV0,
} from "@amll-ttml-tool/plugin-sdk-js";
import { readAccount } from "./account";
import { requestNetease } from "./client";
import { extractLyricCredits } from "./credits";

interface RawSong {
	name?: unknown;
	alia?: unknown;
	tns?: unknown;
	ar?: { name?: unknown }[];
	al?: { name?: unknown };
}

const strings = (items: unknown): string[] =>
	Array.isArray(items)
		? [
				...new Set(
					items
						.filter((item): item is string => typeof item === "string")
						.map((item) => item.trim())
						.filter(Boolean),
				),
			]
		: [];

async function fetchSong(host: TrustedJsHostV0, id: string, cookie?: string) {
	const res = await requestNetease<{ songs?: RawSong[] }>(
		host,
		"/song/detail",
		{ ids: id },
		cookie,
	);
	const song = res.songs?.[0];
	if (!song || typeof song.name !== "string") return null;
	return {
		name: song.name,
		aliases: [...strings(song.alia), ...strings(song.tns)],
		artists: strings(song.ar?.map((artist) => artist?.name)),
		album: typeof song.al?.name === "string" ? song.al.name : null,
	};
}

/** Metadata provider payload: names, artists, album and lyric credits. */
export async function fetchSongMetadata(
	host: TrustedJsHostV0,
	id: string,
	cookie?: string,
): Promise<PluginMetadataEntryV0[]> {
	const [song, lyric] = await Promise.all([
		fetchSong(host, id, cookie),
		requestNetease<{ lrc?: { lyric?: unknown } }>(
			host,
			"/lyric/new",
			{ id },
			cookie,
		).catch(() => null),
	]);
	if (!song) throw new Error(`NetEase song ${id} not found`);
	const merged = new Map<string, string[]>([
		["musicName", [song.name, ...song.aliases]],
		["artists", song.artists],
		["album", song.album ? [song.album] : []],
	]);
	const credits = extractLyricCredits(
		typeof lyric?.lrc?.lyric === "string" ? lyric.lrc.lyric : "",
	);
	for (const [key, values] of Object.entries(credits))
		merged.set(key, [...(merged.get(key) ?? []), ...values]);
	return [...merged]
		.map(([key, values]) => ({ key, values: [...new Set(values)] }))
		.filter((entry) => entry.values.length > 0);
}

const AUDIO_TYPES: [string, string][] = [
	["audio/mpeg", "mp3"],
	["audio/flac", "flac"],
	["audio/x-flac", "flac"],
	["audio/wav", "wav"],
	["audio/ogg", "ogg"],
	["audio/mp4", "m4a"],
	["audio/aac", "m4a"],
];

export function buildAudioFileName(
	song: { name: string; artists: string[] } | null,
	id: string,
	contentType: string | undefined,
	url: string,
): string {
	const type = contentType?.toLowerCase() ?? "";
	const ext =
		AUDIO_TYPES.find(([mime]) => type.includes(mime))?.[1] ??
		/\.(mp3|flac|m4a|ogg|wav)(?:[?#]|$)/i.exec(url)?.[1]?.toLowerCase() ??
		"mp3";
	const base = song
		? song.artists.length
			? `${song.artists.join(", ")} - ${song.name}`
			: song.name
		: `netease-${id}`;
	const safe = base.replace(/[\\/:*?"<>|]+/g, "_").trim() || "netease-audio";
	return `${safe}.${ext}`;
}

const levels = {
	标准: "standard",
	高质量: "exhigh",
	无损: "lossless",
	"Hi-Res": "hires",
};
const providerId = "provider.NeteaseCloudMusic.audio";

function failure(
	category: TrustedJsAudioFetchErrorCategoryV0,
	message: string,
	retryable = false,
): Extract<TrustedJsAudioFetchResultV0, { ok: false }> {
	return { ok: false, error: { category, message, providerId, retryable } };
}

export function createAudioProvider(host: TrustedJsHostV0): TrustedJsAudioProviderV0 {
	const t = host.i18n.t;
	return {
		providerId,
		name: t("title"),
		supports: {
			platformIds: ["com.netease.music"],
			links: [{ host: "music.163.com", pathPrefix: "/song" }],
			quality: ["标准", "高质量", "无损", "Hi-Res"],
		},
		async fetch({ source, quality, signal }) {
			let id: string | null;
			if (source.kind === "platform-track") {
				id = source.trackId;
			} else {
				const url = new URL(source.url);
				id = url.pathname === "/song" ? url.searchParams.get("id") : null;
			}
			if (!id || !/^\d{1,20}$/.test(id))
				return failure("unsupported-source", "Expected a NetEase song ID");
			if (quality === "省流") return failure("unavailable", t("audio.quality"));
			try {
				const account = await readAccount(host).catch(() => null);
				signal.throwIfAborted();
				const result = await downloadSong(host, id, account?.cookie, signal, quality && levels[quality]);
				signal.throwIfAborted();
				if (!result.ok) return result;
				return { ok: true, file: result.file, providerId, source };
			} catch {
				if (signal.aborted) return failure("cancelled", "Audio fetch cancelled");
				return failure("provider-error", t("audio.failed"));
			}
		},
	};
}

async function downloadSong(
	host: TrustedJsHostV0,
	id: string,
	cookie: string | undefined,
	signal: AbortSignal,
	level: string | undefined,
) {
	const t = host.i18n.t;
	const [song, urlRes] = await Promise.all([
		fetchSong(host, id, cookie).catch(() => null),
		requestNetease<{ data?: { url?: unknown; level?: string }[] }>(
			host,
			"/song/url/v1",
			{ id, level: level ?? "lossless" },
			cookie,
		),
	]);
	signal.throwIfAborted();
	const track = urlRes.data?.[0];
	const raw = track?.url;
	if (typeof raw !== "string" || !raw) return failure("unavailable", t("audio.noUrl"), true);
	if (level && track?.level && track.level !== level) return failure("unavailable", t("audio.quality"), true);
	const url = raw.replace(/^http:/, "https:");
	const progressId = `audio-${id}`;
	let lastPercent = -1;
	const download = await host.network.download(
		{ url, timeoutMs: 120_000 },
		{
			onProgress: (received, total) => {
				if (!total || signal.aborted) return;
				const percent = Math.floor((received / total) * 100);
				if (percent === lastPercent) return;
				lastPercent = percent;
				host.ui.notify({
					id: progressId,
					level: "info",
					message: t("audio.downloading"),
					progress: received / total,
					clearOnComplete: true,
				});
			},
		},
	);
	signal.throwIfAborted();
	if (!download.ok) return failure("network", t("audio.failed"), true);
	if (!download.value.ok) {
		const { status } = download.value;
		if (status === 429) return failure("rate-limited", "HTTP 429", true);
		return failure("network", "HTTP " + status, status >= 500);
	}
	const contentType = download.value.headers["content-type"];
	if (!download.value.body.byteLength || contentType?.toLowerCase().startsWith("image/"))
		return failure("invalid-audio", t("audio.failed"));
	return {
		ok: true as const,
		file: {
			name: buildAudioFileName(song, id, contentType, url),
			data: download.value.body,
			...(contentType?.startsWith("audio/") ? { type: contentType } : {}),
		},
	};
}

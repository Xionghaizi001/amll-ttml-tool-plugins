import type { PluginMetadataEntryV0 } from "@amll-ttml-tool/plugin-api";
import type { TrustedJsHostV0 } from "@amll-ttml-tool/plugin-sdk-js";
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

/** Downloads one song and hands it to the host audio engine. */
export async function loadSongAudio(
	host: TrustedJsHostV0,
	id: string,
	cookie: string | undefined,
	signal: AbortSignal,
): Promise<string> {
	const t = host.i18n.t;
	const [song, urlRes] = await Promise.all([
		fetchSong(host, id, cookie).catch(() => null),
		requestNetease<{ data?: { url?: unknown }[] }>(
			host,
			"/song/url/v1",
			{ id, level: "lossless" },
			cookie,
		),
	]);
	const raw = urlRes.data?.[0]?.url;
	if (typeof raw !== "string" || !raw) throw new Error(t("audio.noUrl"));
	signal.throwIfAborted();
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
					persistent: true,
					clearOnComplete: true,
				});
			},
		},
	);
	if (!download.ok) throw new Error(download.error.message);
	if (!download.value.ok)
		throw new Error(`HTTP ${download.value.status} ${download.value.statusText}`);
	const contentType = download.value.headers["content-type"];
	if (contentType?.toLowerCase().startsWith("image/"))
		throw new Error(t("audio.noUrl"));
	signal.throwIfAborted();
	const name = buildAudioFileName(song, id, contentType, url);
	const loaded = await host.audio.load({
		name,
		data: download.value.body,
		...(contentType?.startsWith("audio/") ? { type: contentType } : {}),
	});
	if (!loaded.ok) throw new Error(loaded.error.message);
	return name;
}

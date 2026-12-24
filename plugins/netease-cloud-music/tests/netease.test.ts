import { describe, expect, it, vi } from "vitest";
import { parseManifest, type HttpRequestV0 } from "@amll-ttml-tool/plugin-api";
import { MockTrustedJsHost } from "@amll-ttml-tool/plugin-sdk-js/testing";
import manifest from "../manifest.json";
import strings from "../strings/strings.json";
import { normalizeCookie } from "../src/client";
import { extractLyricCredits } from "../src/credits";
import type { MetadataProviderV1 } from "../src/metadata-api";
import { activate } from "../src/plugin";
import { buildAudioFileName } from "../src/song";

const ID = "provider.NeteaseCloudMusic";
const json = (body: unknown) => ({
	ok: true,
	status: 200,
	statusText: "OK",
	headers: {},
	body: JSON.stringify(body),
});
const credits = [
	'{"t":0,"c":[{"tx":"作词: "},{"tx":"A"}]}',
	'{"t":1,"c":[{"tx":"制作人："},{"tx":"B"}]}',
	"[00:01.00]plain line: ignored",
].join("\n");
const api = (request: HttpRequestV0) => {
	const url = new URL(request.url);
	switch (url.pathname) {
		case "/song/detail":
			return json({
				code: 200,
				songs: [
					{
						name: "Song",
						alia: ["Alias", "Song"],
						tns: ["译名"],
						ar: [{ name: "X" }, { name: "Y" }],
						al: { name: "Album" },
					},
				],
			});
		case "/lyric/new":
			return json({ code: 200, lrc: { lyric: credits } });
		case "/song/url/v1":
			return json({ code: 200, data: [{ url: "http://m7.music.126.net/a.flac" }] });
		default:
			return json({ code: 400, msg: "unexpected" });
	}
};

const setup = (options: Partial<ConstructorParameters<typeof MockTrustedJsHost>[0]> = {}) => {
	const host = new MockTrustedJsHost({
		pluginId: ID,
		capabilities: ["ui.notify", "network.http", "storage.kv"],
		strings,
		onRequest: api,
		onDownload: () => ({
			ok: true,
			status: 200,
			statusText: "OK",
			headers: { "content-type": "audio/flac" },
			body: new Uint8Array([1, 2, 3]).buffer,
		}),
		...options,
	});
	const providers: MetadataProviderV1[] = [];
	const execute = host.commands.execute.bind(host.commands);
	vi.spyOn(host.commands, "execute").mockImplementation(async (id, args) =>
		id === "builtin.metadata.getApi"
			? {
					version: 1,
					registerProvider: (provider: MetadataProviderV1) => {
						providers.push(provider);
						return { dispose() {} };
					},
				}
			: execute(id, args),
	);
	const controller = new AbortController();
	activate({ host, pluginId: ID, signal: controller.signal });
	return { host, providers };
};

describe("NetEase Cloud Music plugin", () => {
	it("has a valid manifest", () => {
		expect(parseManifest(manifest).ok).toBe(true);
	});

	it("registers a metadata provider that returns names, artists, album and credits", async () => {
		const { providers } = setup();
		await vi.waitFor(() => expect(providers).toHaveLength(1));
		expect(providers[0]).toMatchObject({ id: `${ID}.metadata`, platforms: ["ncmMusicId"] });
		const entries = await providers[0].fetch({
			platform: "ncmMusicId",
			id: "123",
			signal: new AbortController().signal,
		});
		expect(entries).toEqual([
			{ key: "musicName", values: ["Song", "Alias", "译名"] },
			{ key: "artists", values: ["X", "Y"] },
			{ key: "album", values: ["Album"] },
			{ key: "songwriter", values: ["A"] },
			{ key: "Producer", values: ["B"] },
		]);
	});

	const source = { kind: "platform-track", platformId: "com.netease.music", trackId: "00222" } as const;

	it("provides audio without a duplicate command, menu or implicit load", async () => {
		const { host } = setup();
		expect(host.getMenus("menu.file")).toEqual([]);
		expect(host.getCommandIds()).not.toContain("provider.NeteaseCloudMusic.loadAudio");
		const result = await host.audio.fetch({ source, quality: "高质量" });
		expect(result).toMatchObject({
			ok: true, source, providerId: "provider.NeteaseCloudMusic.audio",
			file: { name: "X, Y - Song.flac", type: "audio/flac" },
		});
		expect(host.loadedAudio).toEqual([]);
		expect(host.requests.at(-1)?.url).toBe("https://m7.music.126.net/a.flac");
		expect(host.requests.some((r) => r.url.includes("id=00222&level=exhigh"))).toBe(true);
		if (!result.ok) throw new Error(result.error.message);
		await host.audio.load(result.file);
		expect(host.loadedAudio).toEqual([
			{ name: "X, Y - Song.flac", type: "audio/flac", byteLength: 3 },
		]);
	});

	it("resolves song links and rejects invalid IDs before network access", async () => {
		const { host } = setup();
		expect(await host.audio.fetch({ source: { ...source, trackId: "bad" } }))
			.toMatchObject({ ok: false, error: { category: "unsupported-source" } });
		expect(host.requests).toEqual([]);
		const link = { kind: "link", url: "https://music.163.com/song?id=222" } as const;
		expect(await host.audio.fetch({ source: link })).toMatchObject({ ok: true, source: link });
		expect(host.requests.some((r) => r.url.includes("id=222&level=lossless"))).toBe(true);
	});

	it("rejects downgraded audio before download", async () => {
		const { host } = setup({
			onRequest: () => json({ code: 200, data: [{ url: "https://m7.music.126.net/a.mp3", level: "standard" }] }),
		});
		expect(await host.audio.fetch({ source, quality: "无损" }))
			.toMatchObject({ ok: false, error: { category: "unavailable", retryable: true } });
		expect(host.requests).toHaveLength(2);
	});

	it("stops before downloading if cancelled during lookup", async () => {
		const controller = new AbortController();
		const { host } = setup({
			onRequest(request) {
				if (request.url.includes("/song/url/v1")) controller.abort();
				return api(request);
			},
		});
		expect(await host.audio.fetch({ source, signal: controller.signal }))
			.toMatchObject({ ok: false, error: { category: "cancelled" } });
		expect(host.requests).toHaveLength(2);
		expect(host.loadedAudio).toEqual([]);
	});
});

describe("helpers", () => {
	it("normalizes cookies to MUSIC_U only", () => {
		expect(normalizeCookie("a=1; MUSIC_U=abc123; Path=/")).toBe("MUSIC_U=abc123;");
		expect(normalizeCookie("MUSIC_U=ab;c")).toBe("MUSIC_U=ab;");
		expect(normalizeCookie("token=1")).toBeNull();
	});

	it("parses credits and builds safe file names", () => {
		expect(extractLyricCredits(credits)).toEqual({ songwriter: ["A"], Producer: ["B"] });
		expect(buildAudioFileName({ name: "a/b", artists: [] }, "1", undefined, "https://x/y.mp3?k")).toBe("a_b.mp3");
		expect(buildAudioFileName(null, "9", "audio/mpeg", "")).toBe("netease-9.mp3");
	});
});

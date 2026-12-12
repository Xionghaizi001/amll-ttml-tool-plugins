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
		capabilities: ["ui.notify", "ui.form", "network.http", "storage.kv"],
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

	it("loads audio for the chosen ncmMusicId", async () => {
		const { host } = setup({
			document: {
				revision: 0,
				lines: [],
				metadata: [{ key: "ncmMusicId", values: ["111", "222", "bad"] }],
			},
			onShowForm: () => ({ submitted: true, values: { id: "222" } }),
		});
		await host.commands.execute(`${ID}.loadAudio`);
		expect(host.loadedAudio).toEqual([
			{ name: "X, Y - Song.flac", type: "audio/flac", byteLength: 3 },
		]);
		expect(host.requests.at(-1)?.url).toBe("https://m7.music.126.net/a.flac");
		expect(host.requests.some((r) => r.url.includes("id=222"))).toBe(true);
		expect(host.notifications.at(-1)?.level).toBe("success");
	});

	it("warns without an ID and reports API failures", async () => {
		const { host } = setup({
			onRequest: () => json({ code: 404, msg: "gone" }),
		});
		await host.commands.execute(`${ID}.loadAudio`);
		expect(host.notifications.at(-1)?.level).toBe("warning");
		await host.commands.execute(`${ID}.loadAudio`, { id: "1" });
		expect(host.notifications.at(-1)).toMatchObject({ level: "error" });
		expect(host.loadedAudio).toEqual([]);
		await expect(host.commands.execute(`${ID}.loadAudio`, { id: "x" })).rejects.toThrow();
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

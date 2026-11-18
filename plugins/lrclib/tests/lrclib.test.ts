import { describe, it, expect, vi } from "vitest";
import { MockTrustedJsHost } from "@amll-ttml-tool/plugin-sdk-js/testing";
import { searchTracks, parseTracks } from "../src/client";
import { convertTrack, importTrack } from "../src/import";
import { extractParenthesesToBg } from "../src/background";
import { parseLrc } from "../src/parse-lrc";
import { activate } from "../src/plugin";
const track = {
	id: 1,
	name: "Song",
	artistName: "Artist",
	albumName: "Album",
	duration: 30,
	instrumental: false,
	plainLyrics: null,
	syncedLyrics:
		"[00:01.00]Main (back)\n[00:01.00]Translation\n[00:01.00]Roman\n[00:02.00]Next",
};
const options = { autoSegment: false, extractBackground: false };
const signal = () => new AbortController().signal;
const host = (extra = {}) =>
	new MockTrustedJsHost({ capabilities: ["ui.notify"], pluginId: "builtin.lrclib", ...extra });
describe("LRCLIB", () => {
	it("parses duplicate/multiple timestamps, translation, romanization and trailing blank timing", () => {
		const lines = parseLrc(track.syncedLyrics + "\n[00:03.00]");
		expect(lines).toHaveLength(2);
		expect(lines[0]).toMatchObject({
			startTime: 1000,
			endTime: 2000,
			translation: "Translation",
			romanization: "Roman",
		});
		expect(lines[1].endTime).toBe(3000);
		expect(parseLrc("[00:01.1][00:02.12]Hi").map((l) => l.startTime)).toEqual([
			1100, 2120,
		]);
	});
	it("imports plain lyrics and metadata using the public document shape", () => {
		expect(
			convertTrack({
				...track,
				syncedLyrics: null,
				plainLyrics: " one \n\n two ",
			}),
		).toMatchObject({
			lines: [{ words: [{ text: "one" }] }, { words: [{ text: "two" }] }],
			metadata: [
				{ key: "musicName", values: ["Song"] },
				{ key: "artists", values: ["Artist"] },
				{ key: "album", values: ["Album"] },
			],
		});
	});
	it("extracts background vocals and preserves timing and metadata", () => {
		const [main, bg] = extractParenthesesToBg(parseLrc(track.syncedLyrics)[0]);
		expect(main.words[0].text).toBe("Main");
		expect(bg.words[0].text).toBe("Back");
		expect(bg.isBackground).toBe(true);
		expect(main.endTime).toBe(bg.startTime);
		expect(bg.endTime).toBe(2000);
		expect(
			extractParenthesesToBg(parseLrc("[00:01](only)")[0])[0],
		).toMatchObject({ isBackground: true, words: [{ text: "Only" }] });
	});
	it("uses anonymous network requests, handles offline/HTTP failures and validates responses", async () => {
		const onRequest = vi.fn(async () => ({
			ok: true,
			status: 200,
			statusText: "OK",
			headers: {},
			body: JSON.stringify([track]),
		}));
		const h = host({ onRequest });
		expect(await searchTracks(h, " Song & Artist ")).toEqual([track]);
		expect(h.requests[0].url).toBe(
			"https://lrclib.net/api/search?q=Song%20%26%20Artist",
		);
		expect(await searchTracks(h, " ")).toEqual([]);
		h.setOffline(true);
		await expect(searchTracks(h, "a")).rejects.toThrow("network-unavailable");
		expect(onRequest).toHaveBeenCalledTimes(1);
		expect(() => parseTracks([{ ...track, id: "1" }])).toThrow();
		expect(() => parseTracks({})).toThrow();
		expect(
			parseTracks([{ ...track, name: undefined, trackName: "Title" }])[0].name,
		).toBe("Title");
		const failed = host({
			onRequest: async () => ({
				ok: false,
				status: 503,
				statusText: "Unavailable",
				headers: {},
				body: "",
			}),
		});
		await expect(searchTracks(failed, "a")).rejects.toThrow("503");
	});
	it("preserves the document when confirmation is declined and supports one undo", async () => {
		const h = host({ onConfirmImport: () => false });
		const before = h.document.readSnapshot();
		expect(await importTrack(h, track, options, signal())).toBe(false);
		expect(h.document.readSnapshot()).toEqual(before);
		const accepted = host();
		const initial = accepted.document.readSnapshot();
		expect(
			await importTrack(
				accepted,
				track,
				{ ...options, extractBackground: true },
				signal(),
			),
		).toBe(true);
		expect(accepted.document.readSnapshot().lines).toHaveLength(3);
		accepted.undo();
		expect(accepted.document.readSnapshot().lines).toEqual(initial.lines);
	});
	it("uses the segmentation port and refuses imports after unload during segmentation", async () => {
		const controller = new AbortController();
		const segmentText = vi.fn(
			async (input: { text: string; startTime: number; endTime: number }) => {
				controller.abort();
				return [input];
			},
		);
		const h = host({ segmentation: { isKanaOnly: () => false, segmentText } });
		const before = h.document.readSnapshot();
		expect(
			await importTrack(
				h,
				track,
				{ ...options, autoSegment: true },
				controller.signal,
			),
		).toBe(false);
		expect(segmentText).toHaveBeenCalledTimes(1);
		expect(h.document.readSnapshot()).toEqual(before);
	});
	it("registers a dialog and File menu command through the SDK", () => {
		const h = host();
		activate({ pluginId: "builtin.lrclib", host: h, signal: signal() });
		expect(h.getCommandIds()).toContain("builtin.lrclib.run");
		h.dispose();
		expect(h.getCommandIds()).toEqual([]);
	});
});

it("imports segmented words and rejects a project switch during segmentation", async () => {
 const h=host({segmentation:{isKanaOnly:()=>false,segmentText:async (input: {text:string;startTime:number;endTime:number}) => [{...input,text:"segmented"}]}});
 expect(await importTrack(h,track,{...options,autoSegment:true},signal())).toBe(true);
 expect(h.document.readSnapshot().lines[0].words[0].text).toBe("segmented");
 const switched=host();
 const before=switched.document.readSnapshot();
 switched.segmentation.segmentText=async input=>{switched.setProjectInfo({projectId:"other",fileName:"other.ttml"});return [input];};
 await expect(importTrack(switched,track,{...options,autoSegment:true},signal())).rejects.toThrow();
 expect(switched.document.readSnapshot()).toEqual(before);
});

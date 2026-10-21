import { readFile } from "node:fs/promises";
import { parseManifest, type PluginLineV0 } from "@amll-ttml-tool/plugin-api";
import { MockTrustedJsHost } from "@amll-ttml-tool/plugin-sdk-js/testing";
import { describe, expect, it } from "vitest";
import { FORMATS_PLUGIN_ID, toUpstream } from "../src/index";
import { parseLrc } from "../src/lrc";
import { activate } from "../src/plugin";

const line = (text: string, startTime: number, endTime: number, extra: Partial<PluginLineV0> = {}): PluginLineV0 => ({
	id: `line-${text}`,
	words: [{ id: `word-${text}`, text, startTime, endTime, emptyBeat: 0, romanText: "" }],
	translation: "",
	romanization: "",
	isBackground: false,
	isDuet: false,
	startTime,
	endTime,
	ignoreSync: false,
	...extra,
});

const activated = async () => {
	const host = new MockTrustedJsHost({ pluginId: FORMATS_PLUGIN_ID });
	await activate({ pluginId: FORMATS_PLUGIN_ID, host, signal: new AbortController().signal });
	return host;
};
const provider = (host: MockTrustedJsHost, id: string) => {
	const found = host.getFormatProviders().find((p) => p.formatId === `${FORMATS_PLUGIN_ID}.${id}`);
	if (!found?.importer || !found.exporter) throw new Error(`missing ${id}`);
	return found as Required<typeof found>;
};

describe("lyric formats plugin", () => {
	it("ships a valid manifest and registers the five namespaced providers", async () => {
		expect(parseManifest(JSON.parse(await readFile("manifest.json", "utf8"))).ok).toBe(true);
		const host = await activated();
		expect(host.getFormatProviders().map((p) => [p.formatId, p.extensions, p.order])).toEqual([
			["builtin.formats.lrc", ["lrc"], 200],
			["builtin.formats.eslrc", ["eslrc"], 300],
			["builtin.formats.qrc", ["qrc"], 400],
			["builtin.formats.yrc", ["yrc"], 500],
			["builtin.formats.lys", ["lys"], 600],
		]);
		host.dispose();
		expect(host.getFormatProviders()).toEqual([]);
	});

	it("parses LRC subtitle lines sharing a timestamp", () => {
		const [first, second] = parseLrc("[00:01.00]Hello\n[00:01.00]你好\n[00:03.5]Next\n[00:04.00]");
		expect(first).toMatchObject({ startTime: 1000, endTime: 3500, translation: "你好" });
		expect(first.words[0]).toMatchObject({ text: "Hello", startTime: 1000, endTime: 3500 });
		expect(second).toMatchObject({ startTime: 3500, endTime: 4000 });
	});

	it("rounds export timing to whole milliseconds", () => {
		const [exported] = toUpstream([line("a", 1.4, 3.6)]);
		expect(exported).toMatchObject({ startTime: 1, endTime: 4 });
		expect(exported.words[0]).toMatchObject({ word: "a", startTime: 1, endTime: 4 });
	});

	it.each(["lrc", "eslrc", "qrc", "yrc", "lys"])("round-trips %s through its provider", async (id) => {
		const host = await activated();
		const format = provider(host, id);
		const lines = [line("Hello", 1000, 2000), line("World", 2000, 3000, id === "lys" ? { isDuet: true } : {})];
		const text = await format.exporter({ document: { lines, metadata: [] }, fileName: `song.${id}` });
		const { lines: parsed, metadata } = await format.importer({ text, fileName: `song.${id}` });
		expect(metadata).toEqual([]);
		expect(parsed.map((l) => l.words.map((w) => w.text).join(""))).toEqual(["Hello", "World"]);
		expect(parsed[0].startTime).toBe(1000);
		if (id === "lys") expect(parsed[1].isDuet).toBe(true);
	});
});

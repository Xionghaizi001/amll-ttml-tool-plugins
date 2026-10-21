import { readFile } from "node:fs/promises";
import {
	parseFormSchema,
	parseManifest,
	parseStringTable,
	type PluginDocumentV0,
} from "@amll-ttml-tool/plugin-api";
import { MockTrustedJsHost } from "@amll-ttml-tool/plugin-sdk-js/testing";
import { describe, expect, it } from "vitest";
import strings from "../strings/strings.json";
import {
	createImportForm,
	PLAIN_TEXT_IMPORT_COMMAND_ID,
	PLAIN_TEXT_IMPORT_PLUGIN_ID,
	readOptions,
} from "../src/index";
import { DEFAULT_PLAIN_TEXT_IMPORT_OPTIONS, parsePlainTextLyrics } from "../src/parse";
import { activate } from "../src/plugin";

const options = {
	mode: "lyric-trans-roman" as const,
	lineSeparatorMode: "same-line-separator" as const,
	lineSeparator: "|",
	swapTransAndRoman: false,
	wordSeparator: "\\",
	enableSpecialPrefix: true,
	bgLyricPrefix: "<",
	duetLyricPrefix: ">",
	enableEmptyBeat: true,
	emptyBeatSymbol: "^",
};

describe("plain text parser", () => {
	it("parses subtitles, prefixes, word separators, and empty beats", () => {
		const [line] = parsePlainTextLyrics(">hello\\world^^|translated|roman", options);
		expect(line.isDuet).toBe(true);
		expect(line.words.map((word) => word.text)).toEqual(["hello", "world"]);
		expect(line.words[1]?.emptyBeat).toBe(2);
		expect(line.translation).toBe("translated");
		expect(line.romanization).toBe("roman");
	});

	it("reads interleaved lines and swaps translation with romanization", () => {
		const lines = parsePlainTextLyrics("<a\nb\nc\nd", {
			...options,
			mode: "lyric-trans",
			lineSeparatorMode: "interleaved-line",
			swapTransAndRoman: true,
		});
		expect(lines).toHaveLength(2);
		expect(lines[0]).toMatchObject({ isBackground: true, translation: "", romanization: "b" });
		expect(lines[1].words[0].text).toBe("c");
	});

	it("ignores empty prefixes instead of looping", () => {
		const [line] = parsePlainTextLyrics("x", { ...options, mode: "lyric", bgLyricPrefix: "", duetLyricPrefix: "" });
		expect(line).toMatchObject({ isBackground: false, isDuet: false });
	});
});

describe("plain text import plugin", () => {
	it("ships a valid manifest, string table and form", async () => {
		expect(parseManifest(JSON.parse(await readFile("manifest.json", "utf8"))).ok).toBe(true);
		expect(parseStringTable(strings).ok).toBe(true);
		const form = createImportForm((key) => key, DEFAULT_PLAIN_TEXT_IMPORT_OPTIONS, "");
		expect(parseFormSchema(form)).toMatchObject({ ok: true });
	});

	it("falls back to defaults for malformed stored options", () => {
		expect(readOptions({ mode: 1, wordSeparator: "/", extra: true } as never)).toEqual({
			...DEFAULT_PLAIN_TEXT_IMPORT_OPTIONS,
			wordSeparator: "/",
		});
		expect(readOptions(null)).toEqual(DEFAULT_PLAIN_TEXT_IMPORT_OPTIONS);
	});

	it("imports through the host import path, remembers options and respects a kept document", async () => {
		let confirmImport = false;
		const document: PluginDocumentV0 = { revision: 0, metadata: [], lines: [] };
		const host = new MockTrustedJsHost({
			pluginId: PLAIN_TEXT_IMPORT_PLUGIN_ID,
			document,
			strings,
			onConfirmImport: () => confirmImport,
			onShowForm: () => ({
				submitted: true,
				values: { ...DEFAULT_PLAIN_TEXT_IMPORT_OPTIONS, text: "a\\b\nc", wordSeparator: "\\" },
			}),
		});
		await activate({ pluginId: PLAIN_TEXT_IMPORT_PLUGIN_ID, host, signal: new AbortController().signal });
		expect(host.getMenus("menu.file")[0]?.command).toBe(PLAIN_TEXT_IMPORT_COMMAND_ID);

		await host.executeCommand(PLAIN_TEXT_IMPORT_COMMAND_ID);
		expect(host.edits).toEqual([]);
		expect(host.notifications).toEqual([]);

		confirmImport = true;
		await host.executeCommand(PLAIN_TEXT_IMPORT_COMMAND_ID);
		expect(host.edits).toEqual([{ label: "Import plain text lyrics", appliedOps: 1, revision: 1 }]);
		expect(host.document.readSnapshot().lines.map((line) => line.words.map((word) => word.text))).toEqual([["a", "b"], ["c"]]);
		expect(host.project.getInfo().projectId).not.toBe("mock-project");
		expect(await host.storage.kv.get("options")).toEqual(DEFAULT_PLAIN_TEXT_IMPORT_OPTIONS);
		expect(host.shownForms[1].fields[0]).toMatchObject({ key: "text", default: "a\\b\nc" });
		expect(host.undo()).toBe(true);
		expect(host.document.readSnapshot().lines).toEqual([]);

		host.dispose();
		expect(host.getCommandIds()).toEqual([]);
		expect(host.getMenus()).toEqual([]);
	});
});

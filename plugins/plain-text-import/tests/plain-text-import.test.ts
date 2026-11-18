import { readFile } from "node:fs/promises";
import {
	parseManifest,
	parseStringTable,
} from "@amll-ttml-tool/plugin-api";
import { MockTrustedJsHost } from "@amll-ttml-tool/plugin-sdk-js/testing";
import { describe, expect, it } from "vitest";
import strings from "../strings/strings.json";
import { Theme } from "@radix-ui/themes";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import {
	PLAIN_TEXT_IMPORT_COMMAND_ID,
	PLAIN_TEXT_IMPORT_PLUGIN_ID,
	PLAIN_TEXT_IMPORT_VIEW_ID,
	readOptions,
	runImport,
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
	it("ships a valid manifest and string table", async () => {
		expect(parseManifest(JSON.parse(await readFile("manifest.json", "utf8"))).ok).toBe(true);
		expect(parseStringTable(strings).ok).toBe(true);
	});

	it("falls back to defaults for malformed stored options", () => {
		expect(readOptions({ mode: 1, wordSeparator: "/", extra: true } as never)).toEqual({
			...DEFAULT_PLAIN_TEXT_IMPORT_OPTIONS,
			wordSeparator: "/",
		});
		expect(readOptions(null)).toEqual(DEFAULT_PLAIN_TEXT_IMPORT_OPTIONS);
	});

	it("opens a full-width dialog from the File menu and disposes everything", async () => {
		const host = new MockTrustedJsHost({ capabilities: ["ui.notify"], pluginId: PLAIN_TEXT_IMPORT_PLUGIN_ID, strings });
		await activate({ pluginId: PLAIN_TEXT_IMPORT_PLUGIN_ID, host, signal: new AbortController().signal });
		expect(host.getMenus("menu.file")[0]?.command).toBe(PLAIN_TEXT_IMPORT_COMMAND_ID);
		expect(host.getViews()[0]).toMatchObject({ id: PLAIN_TEXT_IMPORT_VIEW_ID, kind: "dialog-view", size: "full" });
		await host.executeCommand(PLAIN_TEXT_IMPORT_COMMAND_ID);
		expect(host.getOpenViewIds()).toEqual([PLAIN_TEXT_IMPORT_VIEW_ID]);
		host.dispose();
		expect(host.getCommandIds()).toEqual([]);
		expect(host.getMenus()).toEqual([]);
		expect(host.getViews()).toEqual([]);
	});

	it("renders the original layout with host Radix controls", async () => {
		const host = new MockTrustedJsHost({ capabilities: ["ui.notify"], pluginId: PLAIN_TEXT_IMPORT_PLUGIN_ID, strings, locale: "zh-CN" });
		await activate({ pluginId: PLAIN_TEXT_IMPORT_PLUGIN_ID, host, signal: new AbortController().signal });
		const View = host.getViews()[0].view;
		const html = renderToString(createElement(Theme, null, createElement(View)));
		expect(html).toContain("rt-TextAreaRoot");
		expect(html).toContain("var(--code-font-family)");
		expect(html).toContain("rt-SwitchRoot");
		expect(html).toContain("导入模式");
		expect(html).toContain("导入歌词");
	});

	it("imports through the host import path and keeps the dialog when the document is kept", async () => {
		let confirmImport = false;
		const host = new MockTrustedJsHost({
			capabilities: ["ui.notify"],
			pluginId: PLAIN_TEXT_IMPORT_PLUGIN_ID,
			document: { revision: 0, metadata: [], lines: [] },
			strings,
			onConfirmImport: () => confirmImport,
		});
		const options = { ...DEFAULT_PLAIN_TEXT_IMPORT_OPTIONS, enableSpecialPrefix: true };
		expect(await runImport(host, "a\\b\n<c", options)).toBe(false);
		expect(host.edits).toEqual([]);
		expect(host.notifications).toEqual([]);

		confirmImport = true;
		expect(await runImport(host, "a\\b\n<c", options)).toBe(true);
		expect(host.edits).toEqual([{ label: "Import plain text lyrics", appliedOps: 1, revision: 1 }]);
		const lines = host.document.readSnapshot().lines;
		expect(lines.map((line) => line.words.map((word) => word.text))).toEqual([["a", "b"], ["c"]]);
		expect(lines[1].isBackground).toBe(true);
		expect(host.project.getInfo().projectId).not.toBe("mock-project");
		expect(host.undo()).toBe(true);
		expect(host.document.readSnapshot().lines).toEqual([]);
	});
});

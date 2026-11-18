import type { PluginLineV0, PluginWordV0 } from "@amll-ttml-tool/plugin-api";
import { MockTrustedJsHost } from "@amll-ttml-tool/plugin-sdk-js/testing";
import { describe, expect, it } from "vitest";
import {
	checkRomanization,
	distributeRomanization,
	replaceWord,
	resolveScopeLineIds,
	smoothLines,
	splitParts,
	splitWord,
} from "../src/edits";
import { activate } from "../src/plugin";
import { predictLineRomanization, romanizationWarnings } from "../src/romanization";
import { smoothSyllables } from "../src/smoothing";

const word = (id: string, text: string, startTime = 0, endTime = 100): PluginWordV0 => ({
	id,
	text,
	startTime,
	endTime,
	emptyBeat: 0,
	romanText: "",
});
const line = (id: string, words: PluginWordV0[], romanization = ""): PluginLineV0 => ({
	id,
	words,
	translation: "",
	romanization,
	isBackground: false,
	isDuet: false,
	startTime: 0,
	endTime: 1000,
	ignoreSync: false,
});
// Even split by token count, standing in for the host's recalculateWordTime.
const segmentation: MockTrustedJsHost["segmentation"] = {
	isKanaOnly: () => false,
	segmentText: async (input, segments = [...input.text]) => {
		const step = (input.endTime - input.startTime) / segments.length;
		return segments.map((text, index) => ({
			text,
			startTime: input.startTime + Math.round(step * index),
			endTime:
				index === segments.length - 1
					? input.endTime
					: input.startTime + Math.round(step * (index + 1)),
		}));
	},
};
const makeHost = (lines: PluginLineV0[]) =>
	new MockTrustedJsHost({
		capabilities: ["ui.notify"],
		pluginId: "builtin.word-tools",
		segmentation,
		document: { revision: 0, metadata: [], lines },
	});
const texts = (host: MockTrustedJsHost) =>
	host.document.readSnapshot().lines.map((item) => item.words.map((w) => w.text));

describe("word tools", () => {
	it("builds split parts and ignores invalid points", () => {
		expect(splitParts("abcdef", [4, 2, 2, 0, 6])).toEqual(["ab", "cd", "ef"]);
	});

	it("splits one word, or every matching word, in one undoable edit", async () => {
		const host = makeHost([
			line("l1", [{ ...word("w1", "Hello", 0, 400), romanText: "x", emptyBeat: 2 }, word("w2", "hello")]),
		]);
		await splitWord(host, { wordId: "w1", splitIndices: [2], applyToAll: false, ignoreCase: true });
		const [first, second] = host.document.readSnapshot().lines[0].words;
		expect(texts(host)).toEqual([["He", "llo", "hello"]]);
		expect(first).toMatchObject({ startTime: 0, endTime: 200, emptyBeat: 0, romanText: "" });
		expect(second).toMatchObject({ startTime: 200, endTime: 400 });
		host.undo();
		await splitWord(host, { wordId: "w1", splitIndices: [2], applyToAll: true, ignoreCase: true });
		expect(texts(host)).toEqual([["He", "llo", "he", "llo"]]);
		expect(host.edits).toHaveLength(2);
	});

	it("replaces matching words", () => {
		const host = makeHost([line("l1", [word("w1", "Foo"), word("w2", "foo"), word("w3", "bar")])]);
		replaceWord(host, { wordId: "w1", text: "baz", applyToAll: true, ignoreCase: false });
		expect(texts(host)).toEqual([["baz", "foo", "bar"]]);
		replaceWord(host, { wordId: "w2", text: "qux", applyToAll: true, ignoreCase: true });
		expect(texts(host)).toEqual([["baz", "qux", "bar"]]);
	});

	it("distributes line romanization and flags suspicious kana", () => {
		const words = [word("w1", "ぼ"), word("w2", "く"), word("w3", "ら")];
		expect(predictLineRomanization(words, "bokura")).toEqual(["bo", "ku", "ra"]);
		const host = makeHost([line("l1", words, "bo ku xa")]);
		expect(distributeRomanization(host)).toEqual([]);
		const result = host.document.readSnapshot().lines[0].words;
		expect(result.map((w) => w.romanText)).toEqual(["bo", "ku", "xa"]);
		expect(result.map((w) => Boolean(w.romanWarning))).toEqual([false, false, true]);
		host.document.applyEdit(
			[{ op: "updateWord", wordId: "w3", patch: { romanText: "ra" } }],
			"fix",
			{ expectedRevision: host.document.revision },
		);
		checkRomanization(host);
		expect(host.document.readSnapshot().lines[0].words[2].romanWarning).toBe(false);
		expect(romanizationWarnings([{ text: "は", romanText: "wa" }])).toEqual([false]);
	});

	it("smooths CJK syllables and merges them when asked", () => {
		const words = [word("a", "你", 0, 100), word("b", "好", 100, 210), word("c", "x", 210, 300)];
		expect(smoothSyllables(words, { threshold: 15 }).map((w) => [w.startTime, w.endTime])).toEqual([
			[0, 105],
			[105, 210],
			[210, 300],
		]);
		const host = makeHost([line("l1", words), line("l2", [word("d", "我", 0, 50), word("e", "们", 50, 100)])]);
		smoothLines(host, new Set(["l1"]), { threshold: 15, mergeSyllables: true });
		expect(texts(host)).toEqual([["你好", "x"], ["我", "们"]]);
		expect(host.document.readSnapshot().lines[0].words[0].id).toBe("a");
	});

	it("resolves dialog scopes", () => {
		const snapshot = { revision: 0, metadata: [], lines: ["a", "b", "c"].map((id) => line(id, [])) };
		const selection = { lineIds: ["b"], wordIds: [] };
		const ids = (...args: Parameters<typeof resolveScopeLineIds>) => [...resolveScopeLineIds(...args)];
		expect(ids(snapshot, selection, "all", "", "")).toEqual(["a", "b", "c"]);
		expect(ids(snapshot, selection, "selected", "", "")).toEqual(["b"]);
		expect(ids(snapshot, selection, "selected-following", "", "")).toEqual(["b", "c"]);
		expect(ids(snapshot, selection, "custom", "1", "2")).toEqual(["a", "b"]);
	});

	it("registers commands, dialogs and the predictor, and opens dialogs for a target word", async () => {
		const host = makeHost([line("l1", [word("w1", "ab")])]);
		activate({ pluginId: host.pluginId, host, signal: new AbortController().signal });
		expect(host.getCommandIds()).toEqual(
			expect.arrayContaining([
				"builtin.word-tools.split",
				"builtin.word-tools.replace",
				"builtin.word-tools.smooth",
				"builtin.word-tools.distribute-romanization",
				"builtin.word-tools.check-romanization",
			]),
		);
		expect(host.romanizationPredictors).toHaveLength(1);
		await host.executeCommand("builtin.word-tools.split", { wordId: "w1" });
		expect(host.getOpenViewIds()).toEqual(["builtin.word-tools.split"]);
		await host.executeCommand("builtin.word-tools.replace");
		expect(host.notifications.at(-1)?.level).toBe("warning");
		host.dispose();
		expect(host.romanizationPredictors).toHaveLength(0);
	});
});

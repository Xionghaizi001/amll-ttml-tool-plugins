import { describe, it, expect, vi } from "vitest";
import { MockTrustedJsHost } from "@amll-ttml-tool/plugin-sdk-js/testing";
import type { PluginWordV0 } from "@amll-ttml-tool/plugin-api";
import {
	editRuby,
	removeRuby,
	mergeRuby,
	generateRuby,
	applyRubyToMatching,
	segmentRuby,
	transformTextInput,
} from "../src/edits";
import { generateRubyFromRomanWord } from "../src/ruby-generator";
import { activate } from "../src/plugin";
const word = (id = "w1", text = "漢字"): PluginWordV0 => ({
	id,
	text,
	romanText: "kanji",
	startTime: 100,
	endTime: 500,
	emptyBeat: 0,
});
const kana = (text: string) => ["「かな」♪", "カナ・"].includes(text);
const makeHost = (
	words = [word(), { ...word("w2"), startTime: 1000, endTime: 2000 }],
) =>
	new MockTrustedJsHost({
		capabilities: ["ui.notify"],
		pluginId: "builtin.ruby",
		document: {
			revision: 0,
			metadata: [],
			lines: [
				{
					id: "l1",
					words,
					translation: "",
					romanization: "",
					startTime: 100,
					endTime: 2000,
					isBackground: false,
					isDuet: false,
					ignoreSync: false,
				},
			],
		},
		segmentation: {
			isKanaOnly: kana,
			segmentText: async (input, segments) =>
				(segments ?? [input.text]).map((text, i, all) => ({
					text,
					startTime:
						input.startTime +
						((input.endTime - input.startTime) * i) / all.length,
					endTime:
						input.startTime +
						((input.endTime - input.startTime) * (i + 1)) / all.length,
				})),
		},
	});
const words = (h: MockTrustedJsHost) =>
	h.document.readSnapshot().lines[0].words;
describe("45494a1 and Ruby editing", () => {
	it("skips Latin/mixed Latin and punctuated kana, keeps supported kana generation", () => {
		for (const text of ["Hello", "écho", "漢A", "「かな」♪", "カナ・"])
			expect(generateRubyFromRomanWord(word("w", text), kana)).toBeUndefined();
		expect(generateRubyFromRomanWord(word(), kana)?.map((x) => x.text)).toEqual(
			["か", "ん", "じ"],
		);
		expect(
			generateRubyFromRomanWord({ ...word(), romanText: "kya" }, kana)?.map(
				(x) => x.text,
			),
		).toEqual(["きゃ"]);
	});
	it("deletes the last Ruby structure and restores it with one undo", () => {
		const host = makeHost();
		editRuby(
			host,
			"w1",
			(w) => {
				w.ruby = [{ text: "", startTime: 100, endTime: 500 }];
			},
			"add",
		);
		editRuby(host, "w1", (w) => removeRuby(w, 0), "remove");
		expect(words(host)[0].ruby).toBeUndefined();
		expect(host.edits.at(-1)?.appliedOps).toBe(1);
		host.undo();
		expect(words(host)[0].ruby).toHaveLength(1);
	});
	it("merges previous text and timing without touching other word fields", () => {
		const host = makeHost([
			{
				...word(),
				ruby: [
					{ text: "か", startTime: 200, endTime: 300 },
					{ text: "ん", startTime: 100, endTime: 500 },
				],
			},
		]);
		editRuby(host, "w1", (w) => mergeRuby(w, 1), "merge");
		expect(words(host)[0]).toEqual({
			...word(),
			ruby: [{ text: "かん", startTime: 100, endTime: 500 }],
		});
	});
	it("generates in the selected lines without overwriting existing Ruby", () => {
		const host = makeHost([
			word(),
			{ ...word("w2"), ruby: [{ text: "keep", startTime: 100, endTime: 500 }] },
			word("w3", "Hello"),
		]);
		generateRuby(host);
		expect(words(host).map((w) => w.ruby?.map((r) => r.text))).toEqual([
			["か", "ん", "じ"],
			["keep"],
			undefined,
		]);
		expect(host.edits).toHaveLength(1);
		host.undo();
		expect(words(host)[0].ruby).toBeUndefined();
	});
	it("applies Ruby to matching words using each target's timing in one transaction", async () => {
		const host = makeHost();
		editRuby(
			host,
			"w1",
			(w) => {
				w.ruby = [
					{ text: "か", startTime: 100, endTime: 300 },
					{ text: "ん", startTime: 300, endTime: 500 },
				];
			},
			"seed",
		);
		await applyRubyToMatching(host, "w1");
		expect(words(host)[1].ruby).toEqual([
			{ text: "か", startTime: 1000, endTime: 1500 },
			{ text: "ん", startTime: 1500, endTime: 2000 },
		]);
		expect(host.edits.at(-1)?.appliedOps).toBe(2);
		host.undo();
		expect(words(host)[1].ruby).toBeUndefined();
	});
	it("preserves original vs extra-pipe timing and respects word selection", async () => {
		const host = makeHost([
			{ ...word(), ruby: [{ text: "か|ん", startTime: 150, endTime: 250 }] },
			{
				...word("w2"),
				ruby: [{ text: "other", startTime: 100, endTime: 500 }],
			},
		]);
		host.setSelection({ lineIds: [], wordIds: ["w1"] });
		await segmentRuby(host);
		expect(words(host)[0].ruby).toEqual([
			{ text: "か", startTime: 150, endTime: 250 },
			{ text: "ん", startTime: 100, endTime: 500 },
		]);
		expect(words(host)[1].ruby?.[0].text).toBe("other");
	});
	it("rejects stale async segmentation without overwriting a concurrent edit", async () => {
		const host = makeHost([
			{ ...word(), ruby: [{ text: "か", startTime: 100, endTime: 500 }] },
		]);
		vi.spyOn(host.segmentation, "segmentText").mockImplementation(
			async (input) => {
				host.document.applyEdit(
					[{ op: "updateWord", wordId: "w1", patch: { text: "changed" } }],
					"concurrent",
				);
				return [input];
			},
		);
		await segmentRuby(host);
		expect(words(host)[0].text).toBe("changed");
		expect(host.notifications.at(-1)?.level).toBe("error");
	});
	it("owns commands, view and text shortcuts until disposal", () => {
		const host = makeHost();
		activate({
			host,
			pluginId: host.pluginId,
			signal: new AbortController().signal,
		});
		expect(host.getViews()[0].kind).toBe("word-editor");
		expect(transformTextInput("字|", word(), "insert")).toMatchObject({
			text: "字",
			ruby: [{ text: "" }],
		});
		expect(transformTextInput("字", word(), "edit")).toBeUndefined();
		host.dispose();
		expect(host.getViews()).toHaveLength(0);
	});
});

it("skips unselected lines during generation", () => {
	const host = makeHost();
	const snapshot = host.document.readSnapshot();
	snapshot.lines.push({
		...snapshot.lines[0],
		id: "l2",
		words: [word("other")],
	});
	const selected = new MockTrustedJsHost({
		capabilities: ["ui.notify"],
		pluginId: "builtin.ruby",
		document: snapshot,
		selection: { lineIds: ["l2"], wordIds: [] },
		segmentation: host.segmentation,
	});
	generateRuby(selected);
	const result = selected.document.readSnapshot();
	expect(result.lines[0].words[0].ruby).toBeUndefined();
	expect(result.lines[1].words[0].ruby).toHaveLength(3);
	expect(selected.edits).toHaveLength(1);
});


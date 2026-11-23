import { MockTrustedJsHost } from "@amll-ttml-tool/plugin-sdk-js/testing";
import { describe, expect, it } from "vitest";
import { parseTaggedLyrics, switchLanguage } from "../src/lyrics";

describe("localized lyric tracks", () => {
	it("migrates live translation and preserves edited text when switching", () => {
		const host = new MockTrustedJsHost({ pluginId: "builtin.lyric-i18n" });
		const fixture = parseTaggedLyrics(
			"source\n@en: English\n@ja: Japanese",
			"translation",
			" ",
		);
		if (!Array.isArray(fixture)) throw Error(fixture.error);
		expect(
			host.document.applyEdit(
				[{ op: "insertLine", afterLineId: null, line: fixture[0] }],
				"Import",
			).ok,
		).toBe(true);
		let snapshot = host.document.readSnapshot();
		expect(snapshot.lines[0].translation).toBe("English");
		expect(
			host.document.applyEdit(
				switchLanguage(snapshot.lines, "translation", "ja")!,
				"Switch",
			).ok,
		).toBe(true);
		snapshot = host.document.readSnapshot();
		expect(snapshot.lines[0].translation).toBe("Japanese");
		const id = snapshot.lines[0].id;
		host.document.applyEdit(
			[{ op: "updateLine", lineId: id, patch: { translation: "Edited" } }],
			"Edit",
		);
		host.document.applyEdit(
			switchLanguage(host.document.readSnapshot().lines, "translation", "en")!,
			"Switch",
		);
		expect(host.document.readSnapshot().lines[0]).toMatchObject({
			translation: "English",
			localized: {
				translation: {
					activeLanguage: "en",
					alternatives: [{ language: "ja", value: "Edited" }],
				},
			},
		});
	});

	it("aligns imported romanization by word order before timing", () => {
		const host = new MockTrustedJsHost({ pluginId: "builtin.lyric-i18n" });
		const result = parseTaggedLyrics(
			"first|second\n@en: a|b\n@ja: c|d",
			"wordRomanization",
			"|",
		);
		if (!Array.isArray(result)) throw Error(result.error);
		host.document.applyEdit(
			[{ op: "insertLine", afterLineId: null, line: result[0] }],
			"Import",
		);
		const ops = switchLanguage(
			host.document.readSnapshot().lines,
			"wordRomanization",
			"ja",
		);
		expect(ops).toBeDefined();
		host.document.applyEdit(ops!, "Switch");
		expect(
			host.document.readSnapshot().lines[0].words.map((word) => word.romanText),
		).toEqual(["c", "", "d"]);
		expect(
			parseTaggedLyrics("first|second\n@en: a", "wordRomanization", "|"),
		).toEqual({ error: "invalidWords", line: 1 });
	});

	it("rejects duplicate and malformed tags without inserting partial lyrics", () => {
		expect(
			parseTaggedLyrics("source\n@en: one\n@EN: two", "translation", " "),
		).toEqual({ error: "invalidBatch", line: 3 });
		expect(
			parseTaggedLyrics("@ja: Japanese\nsource", "translation", " "),
		).toEqual({ error: "invalidBatch", line: 1 });
	});
});

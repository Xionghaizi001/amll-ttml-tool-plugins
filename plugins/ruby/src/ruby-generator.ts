import * as wanakana from "wanakana";
import type {
	PluginWordV0,
	PluginRubySegmentV0,
} from "@amll-ttml-tool/plugin-api";

const EXCLUDED_KANA_COMBOS = new Set([
	"きゃ",
	"きゅ",
	"きょ",
	"ぎゃ",
	"ぎゅ",
	"ぎょ",
	"キャ",
	"キュ",
	"キョ",
	"ギャ",
	"ギュ",
	"ギョ",
	"しゃ",
	"しゅ",
	"しょ",
	"じゃ",
	"じゅ",
	"じょ",
	"ちゃ",
	"ちゅ",
	"ちょ",
	"にゃ",
	"にゅ",
	"にょ",
	"ひゃ",
	"ひゅ",
	"ひょ",
	"びゃ",
	"びゅ",
	"びょ",
	"ぴゃ",
	"ぴゅ",
	"ぴょ",
	"みゃ",
	"みゅ",
	"みょ",
	"りゃ",
	"りゅ",
	"りょ",
	"じょ",
]);

const buildRubyEntries = (
	word: PluginWordV0,
	tokens: string[],
): PluginRubySegmentV0[] =>
	tokens.map((token) => ({
		text: token,
		startTime: word.startTime,
		endTime: word.endTime,
	}));

const toKanaToken = (token: string) => wanakana.toKana(token).trim();
// Avoid interpreting English lyrics as Japanese romaji.
const containsLatinText = (text: string) => /\p{Script=Latin}/u.test(text);

const normalizeSokuon = (token: string) => {
	const lower = token.toLowerCase();
	if (lower === "t" || lower === "s") return "っ";
	return token;
};

export const generateRubyFromRomanWord = (
	word: PluginWordV0,
	isKanaOnly: (text: string) => boolean,
): PluginRubySegmentV0[] | undefined => {
	const romanWord = (word.romanText ?? "").trim();
	if (!romanWord) return;
	if (isKanaOnly(word.text) || containsLatinText(word.text)) {
		return;
	}

	const kanaWord = toKanaToken(romanWord);
	if (!kanaWord) return;

	const compactKana = kanaWord.replace(/\s+/g, "");
	if (!compactKana) return;
	for (const combo of EXCLUDED_KANA_COMBOS) {
		if (compactKana.includes(combo)) {
			return buildRubyEntries(word, [compactKana]);
		}
	}
	const kanaChars = Array.from(compactKana)
		.map((char) => normalizeSokuon(char))
		.filter((char) => char.trim() !== "");
	if (kanaChars.length === 0) return;
	return buildRubyEntries(word, kanaChars);
};

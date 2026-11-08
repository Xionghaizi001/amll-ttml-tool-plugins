import type { NewLineV0, NewWordV0 } from "@amll-ttml-tool/plugin-api";

export type PlainTextImportMode =
	| "lyric"
	| "lyric-trans"
	| "lyric-roman"
	| "lyric-trans-roman";

export type PlainTextLineSeparatorMode =
	| "interleaved-line"
	| "same-line-separator";

export interface PlainTextImportOptions {
	mode: PlainTextImportMode;
	lineSeparatorMode: PlainTextLineSeparatorMode;
	lineSeparator: string;
	swapTransAndRoman: boolean;
	wordSeparator: string;
	enableSpecialPrefix: boolean;
	bgLyricPrefix: string;
	duetLyricPrefix: string;
	enableEmptyBeat: boolean;
	emptyBeatSymbol: string;
}

export const DEFAULT_PLAIN_TEXT_IMPORT_OPTIONS: PlainTextImportOptions = {
	mode: "lyric",
	lineSeparatorMode: "interleaved-line",
	lineSeparator: "|",
	swapTransAndRoman: false,
	wordSeparator: "\\",
	enableSpecialPrefix: false,
	bgLyricPrefix: "<",
	duetLyricPrefix: ">",
	enableEmptyBeat: false,
	emptyBeatSymbol: "^",
};

const newWord = (text: string): NewWordV0 => ({
	text,
	startTime: 0,
	endTime: 0,
	emptyBeat: 0,
	romanText: "",
});

const fieldsForMode = (mode: PlainTextImportMode) => {
	switch (mode) {
		case "lyric-trans":
			return ["translation"] as const;
		case "lyric-roman":
			return ["romanization"] as const;
		case "lyric-trans-roman":
			return ["translation", "romanization"] as const;
		default:
			return [] as const;
	}
};

/** Plain text -> v0 lines; each line starts as one word until `wordSeparator` splits it. */
export function parsePlainTextLyrics(
	text: string,
	options: PlainTextImportOptions,
): NewLineV0[] {
	const lines = text.split("\n");
	const result: NewLineV0[] = [];

	const addLine = (orig = "") => {
		let finalOrig = orig;
		let isBackground = false;
		let isDuet = false;
		if (options.enableSpecialPrefix) {
			while (true) {
				if (options.bgLyricPrefix && finalOrig.startsWith(options.bgLyricPrefix)) {
					isBackground = true;
					finalOrig = finalOrig.slice(options.bgLyricPrefix.length);
				} else if (
					options.duetLyricPrefix &&
					finalOrig.startsWith(options.duetLyricPrefix)
				) {
					isDuet = true;
					finalOrig = finalOrig.slice(options.duetLyricPrefix.length);
				} else break;
			}
		}
		const line: NewLineV0 = {
			words: [newWord(finalOrig)],
			translation: "",
			romanization: "",
			isBackground,
			isDuet,
			startTime: 0,
			endTime: 0,
			ignoreSync: false,
		};
		result.push(line);
		return line;
	};

	const [sub1, sub2] = fieldsForMode(options.mode);
	if (!sub1) {
		for (const line of lines) addLine(line);
	} else if (options.lineSeparatorMode === "interleaved-line") {
		const skip = sub2 ? 3 : 2;
		for (let i = 0; i < lines.length; i += skip) {
			const line = addLine(lines[i]);
			line[sub1] = lines[i + 1] ?? "";
			if (sub2) line[sub2] = lines[i + 2] ?? "";
		}
	} else {
		for (const lineText of lines) {
			const parts = lineText.split(options.lineSeparator);
			const line = addLine(parts[0] ?? "");
			line[sub1] = parts[1] ?? "";
			if (sub2) line[sub2] = parts[2] ?? "";
		}
	}

	if (options.swapTransAndRoman)
		for (const line of result)
			[line.romanization, line.translation] = [line.translation, line.romanization];

	if (options.wordSeparator.length > 0)
		for (const line of result) {
			const wholeLine = line.words.map((word) => word.text).join("");
			line.words = wholeLine.split(options.wordSeparator).map(newWord);
		}

	if (options.enableEmptyBeat && options.emptyBeatSymbol.length > 0)
		for (const line of result)
			for (const word of line.words)
				while (word.text.endsWith(options.emptyBeatSymbol)) {
					word.text = word.text.slice(0, -options.emptyBeatSymbol.length);
					word.emptyBeat += 1;
				}

	return result;
}

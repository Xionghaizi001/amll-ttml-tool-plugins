import type { NewLineV0, PluginLineV0 } from "@amll-ttml-tool/plugin-api";
import type { TrustedJsHostV0 } from "@amll-ttml-tool/plugin-sdk-js";
import {
	type LyricLine,
	parseEslrc,
	parseLys,
	parseQrc,
	parseYrc,
	stringifyEslrc,
	stringifyLrc,
	stringifyLys,
	stringifyQrc,
	stringifyYrc,
} from "@applemusic-like-lyrics/lyric";
import { parseLrc } from "./lrc";

export const FORMATS_PLUGIN_ID = "builtin.formats";

/** Upstream parser output -> v0 lines; upstream has no empty beats or sync flags. */
export const fromUpstream = (lines: LyricLine[]): NewLineV0[] =>
	lines.map((line) => ({
		words: line.words.map((word) => ({
			text: word.word,
			startTime: word.startTime,
			endTime: word.endTime,
			emptyBeat: 0,
			romanText: word.romanWord ?? "",
		})),
		translation: line.translatedLyric,
		romanization: line.romanLyric,
		isBackground: line.isBG,
		isDuet: line.isDuet,
		startTime: line.startTime,
		endTime: line.endTime,
		ignoreSync: false,
	}));

/** v0 lines -> upstream lines with times rounded to whole milliseconds, as the host exported them. */
export const toUpstream = (lines: readonly PluginLineV0[]): LyricLine[] =>
	lines.map((line) => ({
		words: line.words.map((word) => ({
			word: word.text,
			startTime: Math.round(word.startTime),
			endTime: Math.round(word.endTime),
			romanWord: word.romanText,
		})),
		translatedLyric: line.translation,
		romanLyric: line.romanization,
		isBG: line.isBackground,
		isDuet: line.isDuet,
		startTime: Math.round(line.startTime),
		endTime: Math.round(line.endTime),
	}));

const FORMATS: {
	id: string;
	title: string;
	order: number;
	parse: (text: string) => NewLineV0[];
	stringify: (lines: LyricLine[]) => string;
}[] = [
	{ id: "lrc", title: "LyRiC", order: 200, parse: parseLrc, stringify: stringifyLrc },
	{ id: "eslrc", title: "ESLyRiC", order: 300, parse: (text) => fromUpstream(parseEslrc(text)), stringify: stringifyEslrc },
	{ id: "qrc", title: "QRC", order: 400, parse: (text) => fromUpstream(parseQrc(text)), stringify: stringifyQrc },
	{ id: "yrc", title: "YRC", order: 500, parse: (text) => fromUpstream(parseYrc(text)), stringify: stringifyYrc },
	{ id: "lys", title: "Lyricify Syllable", order: 600, parse: (text) => fromUpstream(parseLys(text)), stringify: stringifyLys },
];

/** Registers one provider per format; the host derives the File menu import/export commands. */
export const activateFormats = (host: TrustedJsHostV0): void => {
	for (const format of FORMATS)
		host.formats.register({
			formatId: `${FORMATS_PLUGIN_ID}.${format.id}`,
			title: format.title,
			extensions: [format.id],
			order: format.order,
			importer: ({ text }) => ({ lines: format.parse(text), metadata: [] }),
			exporter: ({ document }) => format.stringify(toUpstream(document.lines)),
		});
};

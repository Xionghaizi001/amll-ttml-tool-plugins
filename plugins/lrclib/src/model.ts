import type { NewLineV0, NewWordV0 } from "@amll-ttml-tool/plugin-api";
export const newLyricWord = (): NewWordV0 => ({
	text: "",
	startTime: 0,
	endTime: 0,
	emptyBeat: 0,
	romanText: "",
});
export const newLyricLine = (): NewLineV0 => ({
	words: [],
	translation: "",
	romanization: "",
	isBackground: false,
	isDuet: false,
	startTime: 0,
	endTime: 0,
	ignoreSync: false,
});

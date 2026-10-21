import type { NewLineV0 } from "@amll-ttml-tool/plugin-api";

interface ParsedEvent {
	time: number;
	text: string;
	index: number;
}

const newLine = (text: string, startTime: number, endTime: number): NewLineV0 => ({
	words: [{ text, startTime, endTime, emptyBeat: 0, romanText: "" }],
	translation: "",
	romanization: "",
	isBackground: false,
	isDuet: false,
	startTime,
	endTime,
	ignoreSync: false,
});

/**
 * Drops empty lines, trims text, and reads the 2nd/3rd line sharing a
 * timestamp as translation/romanization. Same rules as the host's LRCLIB parser.
 */
export function parseLrc(lrcContent: string): NewLineV0[] {
	const lines = lrcContent.split(/\r?\n/);
	const parsedEvents: ParsedEvent[] = [];
	const timeTagRegex = /\[(\d{1,2}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
	let globalIndex = 0;

	for (const line of lines) {
		const text = line.replace(timeTagRegex, "").trim();
		for (const match of line.matchAll(timeTagRegex)) {
			const minutes = Number.parseInt(match[1], 10);
			const seconds = Number.parseInt(match[2], 10);
			const fraction = Number.parseFloat(match[3] ? `0.${match[3]}` : "0");
			parsedEvents.push({
				time: Math.round((minutes * 60 + seconds + fraction) * 1000),
				text,
				index: globalIndex++,
			});
		}
	}

	parsedEvents.sort(
		(left, right) => left.time - right.time || left.index - right.index,
	);
	const result: NewLineV0[] = [];
	let index = 0;
	while (index < parsedEvents.length) {
		const currentTime = parsedEvents[index].time;
		const group: ParsedEvent[] = [];
		while (
			index < parsedEvents.length &&
			parsedEvents[index].time === currentTime
		)
			group.push(parsedEvents[index++]);

		const textEvents = group.filter((event) => event.text.length > 0);
		if (textEvents.length === 0) continue;
		const endTime = parsedEvents[index]?.time ?? currentTime + 10000;
		const mainLine = newLine(textEvents[0].text, currentTime, endTime);
		mainLine.translation = textEvents[1]?.text ?? "";
		mainLine.romanization = textEvents[2]?.text ?? "";
		result.push(mainLine);
		for (const extraEvent of textEvents.slice(3))
			result.push(newLine(extraEvent.text, currentTime, endTime));
	}

	return result;
}

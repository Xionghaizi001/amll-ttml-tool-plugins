import type {
	DocumentOpV0,
	NewLineV0,
	PluginLineV0,
	PluginLyricTrackV0,
	PluginLocalizedLyricsV0,
	PluginRubySegmentV0,
} from "@amll-ttml-tool/plugin-api";

export type TrackKind = keyof PluginLocalizedLyricsV0;

export function canonicalLanguage(input: string): string | undefined {
	const tag = input.trim().replaceAll("_", "-");
	try {
		return Intl.getCanonicalLocales(tag)[0];
	} catch {
		return undefined;
	}
}

function changeTrack<T>(
	track: PluginLyricTrackV0<T> | undefined,
	live: T,
	language: string,
	empty: T,
	defaultLanguage: string | undefined,
) {
	const alternatives = new Map(
		track?.alternatives.map(({ language, value }) => [language, value]),
	);
	const previous =
		track?.activeLanguage ?? (track ? undefined : defaultLanguage);
	if (previous) alternatives.set(previous, live);
	const value =
		alternatives.get(language) ?? (track || previous ? empty : live);
	alternatives.delete(language);
	return {
		value,
		track: {
			activeLanguage: language,
			alternatives: Array.from(alternatives, ([language, value]) => ({
				language,
				value,
			})),
		},
	};
}

export function switchLanguage(
	lines: readonly PluginLineV0[],
	kind: TrackKind,
	language: string,
): DocumentOpV0[] | undefined {
	const defaultLanguage = lines.find(
		(line) => line.localized?.[kind]?.activeLanguage,
	)?.localized?.[kind]?.activeLanguage;
	const ops: DocumentOpV0[] = [];
	for (const line of lines) {
		const localized = { ...line.localized };
		if (localized[kind]?.activeLanguage === language) continue;
		if (kind === "wordRomanization") {
			const words = line.words.filter((word) => word.text.trim());
			const live = words.flatMap(({ romanText, startTime, endTime }) =>
				romanText.trim() ? [{ text: romanText, startTime, endTime }] : [],
			);
			const { value, track } = changeTrack(
				localized.wordRomanization,
				live,
				language,
				[],
				defaultLanguage,
			);
			localized.wordRomanization = track;
			const aligned =
				value.length === words.length &&
				value.every((word) => word.startTime === 0 && word.endTime === 0);
			const remaining = [...value];
			for (const word of words) {
				const matched = aligned
					? 0
					: remaining.findIndex(
							(entry) =>
								entry.startTime === word.startTime &&
								entry.endTime === word.endTime,
						);
				const romanText =
					matched < 0 ? "" : (remaining.splice(matched, 1)[0]?.text ?? "");
				if (romanText !== word.romanText)
					ops.push({ op: "updateWord", wordId: word.id, patch: { romanText } });
			}
			if (remaining.length) return;
			ops.push({ op: "updateLine", lineId: line.id, patch: { localized } });
		} else {
			const { value, track } = changeTrack(
				localized[kind],
				line[kind],
				language,
				"",
				defaultLanguage,
			);
			localized[kind] = track;
			ops.push({
				op: "updateLine",
				lineId: line.id,
				patch: { localized, [kind]: value },
			});
		}
	}
	return ops;
}

type ImportError = {
	error: "invalidBatch" | "invalidWords" | "emptyBatch";
	line?: number;
};

export function parseTaggedLyrics(
	text: string,
	kind: TrackKind,
	wordSeparator: string,
): NewLineV0[] | ImportError {
	const groups: { text: string; tracks: Map<string, string>; index: number }[] =
		[];
	for (const [index, raw] of text.split(/\r?\n/).entries()) {
		const line = raw.trim();
		if (!line) continue;
		if (!line.startsWith("@")) {
			groups.push({ text: line, tracks: new Map(), index: index + 1 });
			continue;
		}
		const group = groups.at(-1);
		const match = /^@([^\s:=]+)(?:\s*[:=]\s*|\s+)(.*)$/.exec(line);
		const tag = match && canonicalLanguage(match[1]);
		if (!group || !match || !tag || group.tracks.has(tag))
			return { error: "invalidBatch", line: index + 1 };
		group.tracks.set(tag, match[2]);
	}
	if (!groups.some(({ tracks }) => tracks.size)) return { error: "emptyBatch" };

	const lines: NewLineV0[] = [];
	for (const { text, tracks, index } of groups) {
		const localized: PluginLocalizedLyricsV0 = {};
		let translation = "";
		let romanization = "";
		const split = (value: string) =>
			value
				.split(wordSeparator || " ")
				.map((word) => word.trim())
				.filter(Boolean);
		const words = (kind === "wordRomanization" ? split(text) : [text]).flatMap(
			(word, i) => [
				...(i > 0
					? [
							{
								text: " ",
								romanText: "",
								startTime: 0,
								endTime: 0,
								emptyBeat: 0,
							},
						]
					: []),
				{ text: word, romanText: "", startTime: 0, endTime: 0, emptyBeat: 0 },
			],
		);
		if (kind === "wordRomanization") {
			const alternatives: NonNullable<
				PluginLocalizedLyricsV0["wordRomanization"]
			>["alternatives"] = [];
			for (const [language, content] of tracks) {
				const value: PluginRubySegmentV0[] = split(content).map((text) => ({
					text,
					startTime: 0,
					endTime: 0,
				}));
				if (value.length !== Math.ceil(words.length / 2))
					return { error: "invalidWords", line: index };
				alternatives.push({ language, value });
			}
			const active = alternatives.shift();
			if (active) {
				active.value.forEach(({ text }, i) => {
					words[i * 2].romanText = text;
				});
				localized.wordRomanization = {
					activeLanguage: active.language,
					alternatives,
				};
			}
		} else {
			const alternatives = Array.from(tracks, ([language, value]) => ({
				language,
				value,
			}));
			const active = alternatives.shift();
			if (active) {
				localized[kind] = { activeLanguage: active.language, alternatives };
				if (kind === "translation") translation = active.value;
				else romanization = active.value;
			}
		}

		lines.push({
			words,
			translation,
			romanization,
			...(tracks.size && { localized }),
			isBackground: false,
			isDuet: false,
			startTime: 0,
			endTime: 0,
			ignoreSync: false,
		});
	}
	return lines;
}

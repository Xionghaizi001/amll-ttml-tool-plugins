import type {
	DocumentOpV0,
	PluginDocumentV0,
	PluginSelectionV0,
	PluginWordV0,
} from "@amll-ttml-tool/plugin-api";
import type { TrustedJsHostV0 } from "@amll-ttml-tool/plugin-sdk-js";
import { predictLineRomanization, romanizationWarnings } from "./romanization";
import { smoothSyllableOps, type SyllableSmoothingOptions } from "./smoothing";

const commit = (
	host: TrustedJsHostV0,
	snapshot: PluginDocumentV0,
	ops: DocumentOpV0[],
	label: string,
) => {
	if (!ops.length) return;
	const result = host.document.applyEdit(ops, label, {
		expectedRevision: snapshot.revision,
	});
	if (!result.ok) throw new Error(result.error.message);
};

export const findWord = (snapshot: PluginDocumentV0, wordId: string) =>
	snapshot.lines.flatMap((line) => line.words).find((word) => word.id === wordId);

/** Text pieces for sorted split points; out-of-range or duplicate points are ignored. */
export function splitParts(text: string, splitIndices: Iterable<number>) {
	const parts: string[] = [];
	let lastIndex = 0;
	for (const index of [...splitIndices].sort((a, b) => a - b)) {
		if (index <= lastIndex || index >= text.length) continue;
		parts.push(text.slice(lastIndex, index));
		lastIndex = index;
	}
	parts.push(text.slice(lastIndex));
	return parts.filter(Boolean);
}

/** Split points of the host's automatic segmentation, used to prefill the dialog. */
export async function suggestSplitIndices(
	host: TrustedJsHostV0,
	word: PluginWordV0,
) {
	const parts = await host.segmentation.segmentText({
		text: word.text,
		startTime: word.startTime,
		endTime: word.endTime,
	});
	const indices = new Set<number>();
	let offset = 0;
	for (const part of parts.slice(0, -1)) {
		offset += part.text.length;
		indices.add(offset);
	}
	return indices;
}

const matches = (text: string, target: string, ignoreCase: boolean) =>
	ignoreCase ? text.toLowerCase() === target.toLowerCase() : text === target;

/**
 * Replaces each target word by its timed pieces. New pieces start with empty
 * romanization, no Ruby and no empty beats, like the former host dialog.
 */
export async function splitWord(
	host: TrustedJsHostV0,
	request: {
		wordId: string;
		splitIndices: Iterable<number>;
		applyToAll: boolean;
		ignoreCase: boolean;
	},
) {
	const snapshot = host.document.readSnapshot();
	const target = findWord(snapshot, request.wordId);
	if (!target) return;
	const indices = [...request.splitIndices];
	const targetParts = splitParts(target.text, indices);
	if (targetParts.length <= 1) return;
	const ops: DocumentOpV0[] = [];
	for (const line of snapshot.lines)
		for (const word of line.words) {
			if (
				request.applyToAll
					? !matches(word.text, target.text, request.ignoreCase)
					: word.id !== target.id
			)
				continue;
			const segments = request.ignoreCase ? splitParts(word.text, indices) : targetParts;
			const parts = await host.segmentation.segmentText(
				{ text: word.text, startTime: word.startTime, endTime: word.endTime },
				segments.length ? segments : targetParts,
			);
			// An empty result would delete the word; keep it instead.
			if (parts.length <= 1) continue;
			const [first, ...rest] = parts;
			ops.push({
				op: "updateWord",
				wordId: word.id,
				patch: { ...first, emptyBeat: 0, romanText: "", romanWarning: false, ruby: null },
			});
			for (const part of rest.reverse())
				ops.push({
					op: "insertWord",
					lineId: line.id,
					afterWordId: word.id,
					word: { ...part, emptyBeat: 0, romanText: "" },
				});
		}
	commit(host, snapshot, ops, "Split lyric word");
}

export function replaceWord(
	host: TrustedJsHostV0,
	request: { wordId: string; text: string; applyToAll: boolean; ignoreCase: boolean },
) {
	const snapshot = host.document.readSnapshot();
	const target = findWord(snapshot, request.wordId);
	if (!target || target.text === request.text) return;
	const ops: DocumentOpV0[] = snapshot.lines
		.flatMap((line) => line.words)
		.filter((word) =>
			request.applyToAll
				? matches(word.text, target.text, request.ignoreCase)
				: word.id === target.id,
		)
		.map((word) => ({ op: "updateWord", wordId: word.id, patch: { text: request.text } }));
	commit(host, snapshot, ops, "Replace lyric word");
}

const warningOps = (words: PluginWordV0[], romanTexts?: string[]): DocumentOpV0[] => {
	const next = words.map((word, index) => ({
		...word,
		romanText: romanTexts?.[index] || word.romanText,
	}));
	const warnings = romanizationWarnings(next);
	return next.flatMap((word, index): DocumentOpV0[] => {
		const patch: { romanText?: string; romanWarning?: boolean } = {};
		if (word.romanText !== words[index].romanText) patch.romanText = word.romanText;
		if (warnings[index] !== Boolean(words[index].romanWarning))
			patch.romanWarning = warnings[index];
		return Object.keys(patch).length ? [{ op: "updateWord", wordId: word.id, patch }] : [];
	});
};

/** Distributes each line's romanization onto its words; returns the failed line numbers. */
export function distributeRomanization(host: TrustedJsHostV0, lineIds?: ReadonlySet<string>) {
	const snapshot = host.document.readSnapshot();
	const ops: DocumentOpV0[] = [];
	const failedLines: number[] = [];
	snapshot.lines.forEach((line, index) => {
		if (lineIds && !lineIds.has(line.id)) return;
		if (!line.words.length || !line.romanization.trim()) return;
		try {
			ops.push(...warningOps(line.words, predictLineRomanization(line.words, line.romanization)));
		} catch {
			failedLines.push(index + 1);
		}
	});
	commit(host, snapshot, ops, "Distribute line romanization");
	return failedLines;
}

export function checkRomanization(host: TrustedJsHostV0) {
	const snapshot = host.document.readSnapshot();
	commit(
		host,
		snapshot,
		snapshot.lines.flatMap((line) => warningOps(line.words)),
		"Refresh romanization warnings",
	);
}

export function smoothLines(
	host: TrustedJsHostV0,
	lineIds: ReadonlySet<string>,
	options: SyllableSmoothingOptions,
) {
	const snapshot = host.document.readSnapshot();
	commit(
		host,
		snapshot,
		snapshot.lines
			.filter((line) => lineIds.has(line.id))
			.flatMap((line) => smoothSyllableOps(line.words, options)),
		"Smooth lyric syllables",
	);
}

export type LineScope = "all" | "selected" | "selected-following" | "custom";

export function resolveScopeLineIds(
	snapshot: PluginDocumentV0,
	selection: PluginSelectionV0,
	scope: LineScope,
	customStart: string,
	customEnd: string,
) {
	const lines = snapshot.lines;
	const selected = new Set(selection.lineIds);
	let picked = lines;
	if (scope === "selected") picked = lines.filter((line) => selected.has(line.id));
	else if (scope === "selected-following") {
		const first = lines.findIndex((line) => selected.has(line.id));
		picked = first < 0 ? [] : lines.slice(first);
	} else if (scope === "custom") {
		const start = Number.parseInt(customStart, 10);
		const end = Number.parseInt(customEnd, 10);
		picked =
			Number.isNaN(start) || Number.isNaN(end)
				? []
				: lines.slice(Math.max(0, start - 1), Math.max(0, end));
	}
	return new Set(picked.map((line) => line.id));
}

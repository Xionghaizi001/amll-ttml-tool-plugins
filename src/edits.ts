import type {
	DocumentOpV0,
	PluginWordV0,
	PluginRubySegmentV0,
} from "@amll-ttml-tool/plugin-api";
import type { TrustedJsHostV0 } from "@amll-ttml-tool/plugin-sdk-js";
import { generateRubyFromRomanWord } from "./ruby-generator";

export function commit(
	host: TrustedJsHostV0,
	ops: DocumentOpV0[],
	label: string,
	expectedRevision: number,
) {
	if (!ops.length) return true;
	const result = host.document.applyEdit(ops, label, { expectedRevision });
	if (!result.ok)
		host.ui.notify({
			level: "error",
			message: host.i18n.t("editFailed"),
			detail: result.error.message,
		});
	return result.ok;
}
export function editRuby(
	host: TrustedJsHostV0,
	wordId: string,
	update: (word: PluginWordV0) => void,
	label: string,
) {
	const snapshot = host.document.readSnapshot();
	const word = snapshot.lines
		.flatMap((line) => line.words)
		.find((word) => word.id === wordId);
	if (!word) return false;
	update(word);
	return commit(
		host,
		[{ op: "updateWord", wordId, patch: { ruby: word.ruby ?? null } }],
		label,
		snapshot.revision,
	);
}
export function removeRuby(word: PluginWordV0, index: number) {
	if (!word.ruby?.[index]) return;
	word.ruby.splice(index, 1);
	if (!word.ruby.length) delete word.ruby;
}
export function mergeRuby(word: PluginWordV0, index: number) {
	const prev = word.ruby?.[index - 1];
	const current = word.ruby?.[index];
	if (!prev || !current) return;
	prev.text += current.text;
	prev.startTime = Math.min(prev.startTime, current.startTime);
	prev.endTime = Math.max(prev.endTime, current.endTime);
	word.ruby?.splice(index, 1);
}
export function transformTextInput(
	text: string,
	word: PluginWordV0,
	context: "insert" | "edit",
) {
	if (!text.endsWith("|")) return;
	return {
		text: text.slice(0, -1),
		...(!word.ruby
			? {
					ruby:
						context === "insert"
							? [{ text: "", startTime: word.startTime, endTime: word.endTime }]
							: [],
				}
			: {}),
	};
}
export function generateRuby(host: TrustedJsHostV0) {
	const snapshot = host.document.readSnapshot();
	const selected = new Set(host.selection.get().lineIds);
	const ops: DocumentOpV0[] = [];
	for (const line of snapshot.lines) {
		if (selected.size && !selected.has(line.id)) continue;
		for (const word of line.words) {
			if (word.ruby?.length) continue;
			const ruby = generateRubyFromRomanWord(
				word,
				host.segmentation.isKanaOnly,
			);
			if (ruby?.length)
				ops.push({ op: "updateWord", wordId: word.id, patch: { ruby } });
		}
	}
	return commit(host, ops, "Generate lyric ruby", snapshot.revision);
}

export async function applyRubyToMatching(
	host: TrustedJsHostV0,
	wordId: string,
) {
	const snapshot = host.document.readSnapshot();
	const words = snapshot.lines.flatMap((line) => line.words);
	const source = words.find((w) => w.id === wordId);
	if (!source?.ruby?.length) return;
	const ops: DocumentOpV0[] = [];
	for (const word of words) {
		if (word.text !== source.text) continue;
		const ruby = await host.segmentation.segmentText(
			word,
			source.ruby.map((r) => r.text),
		);
		if (ruby.length)
			ops.push({ op: "updateWord", wordId: word.id, patch: { ruby } });
	}
	return commit(host, ops, "Apply lyric word ruby segments", snapshot.revision);
}
export async function segmentRuby(host: TrustedJsHostV0) {
	const snapshot = host.document.readSnapshot();
	const selected = new Set(host.selection.get().wordIds);
	const ops: DocumentOpV0[] = [];
	for (const line of snapshot.lines)
		for (const word of line.words) {
			if ((selected.size && !selected.has(word.id)) || !word.ruby?.length)
				continue;
			const ruby: PluginRubySegmentV0[] = [];
			for (const item of word.ruby) {
				const parts = item.text.split("|");
				for (let i = 0; i < parts.length; i++) {
					const base = {
						text: parts[i],
						startTime: i === 0 ? item.startTime : word.startTime,
						endTime: i === 0 ? item.endTime : word.endTime,
					};
					const segments = await host.segmentation.segmentText(base);
					ruby.push(...(segments.length ? segments : [base]));
				}
			}
			ops.push({ op: "updateWord", wordId: word.id, patch: { ruby } });
		}
	return commit(host, ops, "Segment lyric ruby", snapshot.revision);
}
export async function reportErrors(
	host: TrustedJsHostV0,
	action: () => unknown,
) {
	try {
		await action();
	} catch (error) {
		host.ui.notify({
			level: "error",
			message: host.i18n.t("editFailed"),
			detail: String(error),
		});
	}
}

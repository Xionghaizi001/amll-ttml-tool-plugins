import type {
	TrustedJsHostV0,
	TrustedJsImportDocumentV0,
} from "@amll-ttml-tool/plugin-sdk-js";
import type { LrcLibTrack } from "./types";
import { newLyricLine, newLyricWord } from "./model";
import { parseLrc } from "./parse-lrc";
import { extractParenthesesToBg } from "./background";
export interface ImportOptions {
	extractBackground: boolean;
	autoSegment: boolean;
}
export function convertTrack(track: LrcLibTrack): TrustedJsImportDocumentV0 {
	const lines = track.syncedLyrics
		? parseLrc(track.syncedLyrics)
		: (track.plainLyrics ?? "")
				.split(/\r?\n/)
				.map((text) => text.trim())
				.filter(Boolean)
				.map((text) => ({
					...newLyricLine(),
					words: [{ ...newLyricWord(), text }],
				}));
	const metadata = [
		{ key: "musicName", values: [track.name] },
		{ key: "artists", values: [track.artistName] },
		{ key: "album", values: [track.albumName] },
	].filter((entry) => entry.values[0]);
	return { lines, metadata };
}
export async function importTrack(
	host: TrustedJsHostV0,
	track: LrcLibTrack,
	options: ImportOptions,
	signal: AbortSignal,
): Promise<boolean> {
	if (signal.aborted) return false;
	const revision = host.document.revision;
	const projectId = host.project.getInfo().projectId;
	const document = convertTrack(track);
	if (!document.lines.length) throw new Error("No lyrics to import");
	if (options.extractBackground)
		document.lines = document.lines.flatMap(extractParenthesesToBg);
	if (options.autoSegment) {
		for (const line of document.lines) {
			if (signal.aborted) return false;
			const words = [];
			for (const word of line.words) {
				const segments = await host.segmentation.segmentText({
					text: word.text,
					startTime: word.startTime,
					endTime: word.endTime,
				});
				words.push(
					...segments.map((segment) => ({ ...newLyricWord(), ...segment })),
				);
			}
			line.words = words;
		}
	}
	if (signal.aborted) return false;
	if (
		host.document.revision !== revision ||
		host.project.getInfo().projectId !== projectId
	)
		throw new Error(host.i18n.t("changed"));
	const result = await host.project.importDocument(
		document,
		"Import lyrics from LRCLIB",
	);
	if (!result.ok && result.error.code !== "cancelled")
		throw new Error(result.error.code);
	return result.ok;
}

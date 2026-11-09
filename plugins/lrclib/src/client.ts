import type { TrustedJsHostV0 } from "@amll-ttml-tool/plugin-sdk-js";
import type { LrcLibTrack } from "./types";
export function parseTracks(input: unknown): LrcLibTrack[] {
	if (!Array.isArray(input) || input.length > 1000)
		throw new Error("Invalid LRCLIB results");
	return input.map((value) => {
		if (!value || typeof value !== "object")
			throw new Error("Invalid LRCLIB track");
		const name = value.name ?? value.trackName;
		if (
			!Number.isSafeInteger(value.id) ||
			value.id < 0 ||
			typeof name !== "string" ||
			typeof value.artistName !== "string" ||
			typeof value.albumName !== "string" ||
			!Number.isFinite(value.duration) ||
			value.duration < 0 ||
			typeof value.instrumental !== "boolean" ||
			![value.plainLyrics, value.syncedLyrics].every(
				(text) => text === null || typeof text === "string",
			)
		)
			throw new Error("Invalid LRCLIB track");
		return {
			id: value.id,
			name,
			artistName: value.artistName,
			albumName: value.albumName,
			duration: value.duration,
			instrumental: value.instrumental,
			plainLyrics: value.plainLyrics,
			syncedLyrics: value.syncedLyrics,
		};
	});
}
export async function searchTracks(
	host: TrustedJsHostV0,
	query: string,
): Promise<LrcLibTrack[]> {
	if (!query.trim()) return [];
	const result = await host.network.request({
		url: `https://lrclib.net/api/search?q=${encodeURIComponent(query.trim())}`,
	});
	if (!result.ok) throw new Error(result.error.code);
	if (!result.value.ok) throw new Error(`LRCLIB HTTP ${result.value.status}`);
	return parseTracks(JSON.parse(result.value.body));
}

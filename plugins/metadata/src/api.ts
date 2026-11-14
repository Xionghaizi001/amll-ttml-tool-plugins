import type {
	HostResult,
	ApplyEditResult,
	PluginMetadataEntryV0,
} from "@amll-ttml-tool/plugin-api";
import type { DisposableV0 } from "@amll-ttml-tool/plugin-sdk-js";

export const platforms = [
	"ncmMusicId",
	"qqMusicId",
	"spotifyId",
	"appleMusicId",
] as const;
export type MetadataPlatform = (typeof platforms)[number];
export interface MetadataProviderV1 {
	id: string;
	title: string;
	platforms: MetadataPlatform[];
	/** Pass the provider plugin's activation signal so unloading removes it. */
	signal: AbortSignal;
	fetch(input: {
		platform: MetadataPlatform;
		id: string;
		signal: AbortSignal;
	}): Promise<PluginMetadataEntryV0[]>;
}
export interface MetadataApiV1 {
	readonly version: 1;
	read(): { revision: number; metadata: PluginMetadataEntryV0[] };
	create(
		key: string,
		values: string[],
		expectedRevision?: number,
	): HostResult<ApplyEditResult>;
	update(
		key: string,
		values: string[],
		expectedRevision?: number,
	): HostResult<ApplyEditResult>;
	delete(key: string, expectedRevision?: number): HostResult<ApplyEditResult>;
	registerProvider(provider: MetadataProviderV1): DisposableV0;
}

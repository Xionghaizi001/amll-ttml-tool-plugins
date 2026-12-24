import { createElement } from "react";
import type {
	TrustedJsActivationContextV0,
	TrustedJsHostV0,
} from "@amll-ttml-tool/plugin-sdk-js";
import strings from "../strings/strings.json";
import { readAccount } from "./account";
import type { MetadataApiV1 } from "./metadata-api";
import { Settings } from "./Settings";
import { createAudioProvider, fetchSongMetadata } from "./song";

const ID = "provider.NeteaseCloudMusic";

async function registerMetadataProvider(
	host: TrustedJsHostV0,
	signal: AbortSignal,
) {
	try {
		const api = (await host.commands.execute(
			"builtin.metadata.getApi",
		)) as MetadataApiV1;
		if (api?.version !== 1) throw new Error("Unsupported metadata API");
		signal.throwIfAborted();
		api.registerProvider({
			id: `${ID}.metadata`,
			title: host.i18n.t("title"),
			platforms: ["ncmMusicId"],
			signal,
			async fetch({ id, signal: requestSignal }) {
				requestSignal.throwIfAborted();
				const account = await readAccount(host).catch(() => null);
				return fetchSongMetadata(host, id, account?.cookie);
			},
		});
	} catch (error) {
		if (!signal.aborted)
			host.ui.notify({
				level: "warning",
				message: host.i18n.t("metadata.unavailable"),
				detail: String(error),
			});
	}
}

export function activate({ host, signal }: TrustedJsActivationContextV0) {
	host.views.registerView({
		id: `${ID}.settings`,
		kind: "settings-view",
		title: strings.title,
		view: () => createElement(Settings, { host, signal }),
	});
	host.audio.registerProvider(createAudioProvider(host));
	void registerMetadataProvider(host, signal);
}

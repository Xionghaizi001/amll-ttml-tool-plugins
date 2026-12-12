import { createElement } from "react";
import type { JsonValue } from "@amll-ttml-tool/plugin-api";
import type {
	TrustedJsActivationContextV0,
	TrustedJsHostV0,
} from "@amll-ttml-tool/plugin-sdk-js";
import strings from "../strings/strings.json";
import { readAccount } from "./account";
import type { MetadataApiV1 } from "./metadata-api";
import { Settings } from "./Settings";
import { fetchSongMetadata, loadSongAudio } from "./song";

const ID = "provider.NeteaseCloudMusic";
const isSongId = (value: unknown): value is string =>
	typeof value === "string" && /^\d{1,20}$/.test(value);

/** `args.id` wins; otherwise the document's ncmMusicId values, asking when there are several. */
async function pickSongId(
	host: TrustedJsHostV0,
	args: JsonValue | undefined,
): Promise<string | null> {
	const requested =
		args && typeof args === "object" && !Array.isArray(args) ? args.id : undefined;
	if (requested !== undefined) {
		if (!isSongId(requested)) throw new Error("Expected { id: digits }");
		return requested;
	}
	const ids = [
		...new Set(
			host.document
				.readSnapshot()
				.metadata.filter((entry) => entry.key === "ncmMusicId")
				.flatMap((entry) => entry.values.map((value) => value.trim()))
				.filter(isSongId),
		),
	];
	if (ids.length <= 1) return ids[0] ?? null;
	const result = await host.ui.showForm({
		title: strings["selectId.title"],
		description: strings["selectId.desc"],
		size: "small",
		fields: [
			{
				kind: "radio",
				key: "id",
				label: strings["selectId.label"],
				options: ids.map((id) => ({ value: id, label: id })),
				default: ids[0],
			},
		],
	});
	return result.submitted && isSongId(result.values.id) ? result.values.id : null;
}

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
	const t = host.i18n.t;
	let pending = false;
	host.views.registerView({
		id: `${ID}.settings`,
		kind: "settings-view",
		title: strings.title,
		view: () => createElement(Settings, { host, signal }),
	});
	host.commands.register({
		id: `${ID}.loadAudio`,
		title: strings["command.loadAudio"],
		handler: async (args) => {
			if (pending) return;
			const id = await pickSongId(host, args);
			if (!id) {
				if (args === undefined)
					host.ui.notify({ level: "warning", message: t("audio.noId") });
				return;
			}
			pending = true;
			try {
				const account = await readAccount(host).catch(() => null);
				const name = await loadSongAudio(host, id, account?.cookie, signal);
				host.ui.notify({
					level: "success",
					message: t("audio.loaded", { name }),
				});
			} catch (error) {
				if (!signal.aborted)
					host.ui.notify({
						level: "error",
						message: t("audio.failed", {
							message: error instanceof Error ? error.message : String(error),
						}),
					});
			} finally {
				pending = false;
			}
		},
	});
	host.menus.register({
		id: `${ID}.menu.file`,
		command: `${ID}.loadAudio`,
		menu: "menu.file",
		group: "import",
		order: 120,
	});
	void registerMetadataProvider(host, signal);
}

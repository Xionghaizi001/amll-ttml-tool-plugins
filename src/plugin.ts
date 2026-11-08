import type { JsonValue } from "@amll-ttml-tool/plugin-api";
import type { TrustedJsActivationContextV0, TrustedJsHostV0 } from "@amll-ttml-tool/plugin-sdk-js";
import { createElement } from "react";
import strings from "../strings/strings.json";
import { checkRomanization, distributeRomanization } from "./edits";
import { predictLineRomanization } from "./romanization";
import { ReplaceWordView, SmoothingView, SplitWordView, type WordTarget } from "./views";

const prefix = "builtin.word-tools";

const reportErrors = (host: TrustedJsHostV0, run: () => void) => {
	try {
		run();
	} catch (error) {
		host.ui.notify({ level: "error", message: host.i18n.t("failed"), detail: String(error) });
	}
};

/** Host menus pass `{ wordId }`; otherwise fall back to a single selected word. */
const targetWordId = (host: TrustedJsHostV0, args?: JsonValue) => {
	if (args && typeof args === "object" && !Array.isArray(args) && typeof args.wordId === "string")
		return args.wordId;
	const { wordIds } = host.selection.get();
	return wordIds.length === 1 ? wordIds[0] : undefined;
};

export function activate({ host }: TrustedJsActivationContextV0) {
	host.romanization.registerPredictor((words, romanization) =>
		predictLineRomanization(words, romanization),
	);

	for (const [key, View] of [
		["split", SplitWordView],
		["replace", ReplaceWordView],
	] as const) {
		const id = `${prefix}.${key}`;
		const target: WordTarget = {};
		host.views.registerView({
			id,
			kind: "dialog-view",
			title: key === "split" ? strings.splitTitle : strings.replaceTitle,
			size: "small",
			view: () => createElement(View, { host, viewId: id, target }),
		});
		host.commands.register({
			id,
			title: strings[key],
			handler: (args) => {
				target.wordId = targetWordId(host, args);
				if (target.wordId) host.ui.openView(id);
				else host.ui.notify({ level: "warning", message: host.i18n.t("noWord") });
			},
		});
		host.menus.register({ id: `${id}.menu`, menu: "context.lyricWord", command: id });
	}

	const smooth = `${prefix}.smooth`;
	host.views.registerView({
		id: smooth,
		kind: "dialog-view",
		title: strings.smoothTitle,
		size: "small",
		view: () => createElement(SmoothingView, { host, viewId: smooth }),
	});
	host.commands.register({ id: smooth, title: strings.smooth, handler: () => host.ui.openView(smooth) });
	host.menus.register({ id: `${smooth}.menu`, menu: "menu.tool", command: smooth });

	const distribute = `${prefix}.distribute-romanization`;
	host.commands.register({
		id: distribute,
		title: strings.distribute,
		handler: () =>
			reportErrors(host, () => {
				const { lineIds } = host.selection.get();
				const failed = distributeRomanization(host, lineIds.length ? new Set(lineIds) : undefined);
				if (failed.length)
					host.ui.notify({
						level: "error",
						message: host.i18n.t("distributeFailed", { count: failed.length }),
						detail: failed.join(", "),
					});
			}),
	});
	const check = `${prefix}.check-romanization`;
	host.commands.register({
		id: check,
		title: strings.check,
		handler: () => reportErrors(host, () => checkRomanization(host)),
	});
	for (const id of [distribute, check])
		host.menus.register({ id: `${id}.menu`, menu: "menu.tool", command: id, group: "romanization" });
}

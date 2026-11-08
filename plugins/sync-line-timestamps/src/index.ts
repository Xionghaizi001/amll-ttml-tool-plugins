import type {
	DocumentOpV0,
	FormSchemaV0,
	PluginDocumentV0,
} from "@amll-ttml-tool/plugin-api";
import type { TrustedJsHostV0 } from "@amll-ttml-tool/plugin-sdk-js";
import strings from "../strings/strings.json";

export const SYNC_LINE_TIMESTAMPS_PLUGIN_ID = "builtin.sync-line-timestamps";
export const SYNC_LINE_TIMESTAMPS_COMMAND_ID = `${SYNC_LINE_TIMESTAMPS_PLUGIN_ID}.run`;

/**
 * Line timing = first word start .. last word end. A background line that
 * follows widens the line before it, so the main line covers its vocals.
 * Lines without words are left alone; only changed lines produce ops.
 */
export const buildSyncLineTimestampOps = (
	document: PluginDocumentV0,
): DocumentOpV0[] => {
	const ops: DocumentOpV0[] = [];
	document.lines.forEach((line, index) => {
		if (line.words.length === 0) return;
		let startTime = line.words[0].startTime;
		let endTime = line.words[line.words.length - 1].endTime;
		const next = document.lines[index + 1];
		if (next?.isBackground && next.words.length > 0) {
			startTime = Math.min(startTime, next.words[0].startTime);
			endTime = Math.max(endTime, next.words[next.words.length - 1].endTime);
		}
		if (startTime !== line.startTime || endTime !== line.endTime)
			ops.push({
				op: "updateLine",
				lineId: line.id,
				patch: { startTime, endTime },
			});
	});
	return ops;
};

export const createConfirmForm = (t: TrustedJsHostV0["i18n"]["t"]): FormSchemaV0 => ({
	title: t("confirm.title"),
	size: "small",
	fields: [{ kind: "note", text: t("confirm.description") }],
	submitLabel: t("confirm.submit"),
	cancelLabel: t("confirm.cancel"),
});

/** Registers the command and Tool menu entry; disposal is owned by the host scope. */
export const activateSyncLineTimestamps = (host: TrustedJsHostV0): void => {
	host.commands.register({
		id: SYNC_LINE_TIMESTAMPS_COMMAND_ID,
		title: strings["command.title"],
		handler: async () => {
			const result = await host.ui.showForm(createConfirmForm(host.i18n.t));
			if (!result.submitted) return;
			const snapshot = host.document.readSnapshot();
			const ops = buildSyncLineTimestampOps(snapshot);
			if (ops.length === 0) return;
			const applied = host.document.applyEdit(ops, "Sync line timestamps", {
				expectedRevision: snapshot.revision,
			});
			if (!applied.ok)
				host.ui.notify({
					level: "error",
					message: host.i18n.t("error.failed"),
					detail: applied.error.message,
				});
		},
	});
	host.menus.register({
		id: `${SYNC_LINE_TIMESTAMPS_PLUGIN_ID}.menu.tool`,
		command: SYNC_LINE_TIMESTAMPS_COMMAND_ID,
		menu: "menu.tool",
		group: "timing",
		order: 100,
	});
};

import type { TrustedJsHostV0 } from "@amll-ttml-tool/plugin-sdk-js";
import strings from "../strings/strings.json";
import { createImportView } from "./view";

export { OPTIONS_KEY, readOptions, runImport } from "./import";
export const PLAIN_TEXT_IMPORT_PLUGIN_ID = "builtin.plain-text-import";
export const PLAIN_TEXT_IMPORT_COMMAND_ID = `${PLAIN_TEXT_IMPORT_PLUGIN_ID}.run`;
export const PLAIN_TEXT_IMPORT_VIEW_ID = `${PLAIN_TEXT_IMPORT_PLUGIN_ID}.dialog`;

/** Registers the dialog, command and File menu entry; disposal is owned by the host scope. */
export const activatePlainTextImport = (host: TrustedJsHostV0): void => {
	host.views.registerView({
		id: PLAIN_TEXT_IMPORT_VIEW_ID,
		kind: "dialog-view",
		title: strings["form.title"],
		size: "full",
		view: createImportView(host, PLAIN_TEXT_IMPORT_VIEW_ID),
	});
	host.commands.register({
		id: PLAIN_TEXT_IMPORT_COMMAND_ID,
		title: strings["command.title"],
		handler: () => host.ui.openView(PLAIN_TEXT_IMPORT_VIEW_ID),
	});
	host.menus.register({
		id: `${PLAIN_TEXT_IMPORT_PLUGIN_ID}.menu.file`,
		command: PLAIN_TEXT_IMPORT_COMMAND_ID,
		menu: "menu.file",
		group: "import",
		order: 100,
	});
};

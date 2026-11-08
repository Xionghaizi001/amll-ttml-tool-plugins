import { createElement } from "react";
import type { TrustedJsActivationContextV0 } from "@amll-ttml-tool/plugin-sdk-js";
import { MetadataEditor } from "./MetadataEditor";
import strings from "../strings/strings.json";
export function activate({ host }: TrustedJsActivationContextV0) {
	host.views.registerView({
		id: "builtin.metadata.dialog",
		kind: "dialog-view",
		title: strings["metadataDialog.title"],
		size: "full",
		view: () => createElement(MetadataEditor, { host }),
	});
	host.commands.register({
		id: "builtin.metadata.run",
		title: strings["command.title"],
		handler: () => host.ui.openView("builtin.metadata.dialog"),
	});
	host.menus.register({
		id: "builtin.metadata.menu.edit",
		command: "builtin.metadata.run",
		menu: "menu.edit",
	});
}

import { createElement } from "react";
import type { TrustedJsActivationContextV0 } from "@amll-ttml-tool/plugin-sdk-js";
import strings from "../strings/strings.json";
import { ImportView } from "./view";
export function activate({ host, signal }: TrustedJsActivationContextV0) {
	host.views.registerView({
		id: "builtin.lrclib.dialog",
		kind: "dialog-view",
		title: strings["lrclib.title"],
		size: "full",
		view: () => createElement(ImportView, { host, signal }),
	});
	host.commands.register({
		id: "builtin.lrclib.run",
		title: strings["command.title"],
		handler: () => host.ui.openView("builtin.lrclib.dialog"),
	});
	host.menus.register({
		id: "builtin.lrclib.menu.file",
		command: "builtin.lrclib.run",
		menu: "menu.file",
		group: "import",
		order: 110,
	});
}

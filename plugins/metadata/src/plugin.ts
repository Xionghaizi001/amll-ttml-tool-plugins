import { createElement } from "react";
import type { TrustedJsActivationContextV0 } from "@amll-ttml-tool/plugin-sdk-js";
import { MetadataEditor } from "./MetadataEditor";
import strings from "../strings/strings.json";
import { createMetadataService } from "./providers";
import { Settings } from "./Settings";
export function activate({ host, signal }: TrustedJsActivationContextV0) {
	const service = createMetadataService(host, signal);
	host.commands.register({
		id: "builtin.metadata.getApi",
		handler: () => service.api,
	});
	host.views.registerView({
		id: "builtin.metadata.settings",
		kind: "settings-view",
		title: strings["providers.title"],
		view: () => createElement(Settings, { host, service }),
	});
	host.views.registerView({
		id: "builtin.metadata.dialog",
		kind: "dialog-view",
		title: strings["metadataDialog.title"],
		size: "full",
		view: () => createElement(MetadataEditor, { host, service }),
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

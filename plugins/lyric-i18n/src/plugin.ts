import type { TrustedJsActivationContextV0 } from "@amll-ttml-tool/plugin-sdk-js";
import { createElement } from "react";
import strings from "../strings/strings.json";
import { LanguageEditor } from "./LanguageEditor";
import { LanguageControls, kinds } from "./LanguageControls";

const id = "builtin.lyric-i18n.manage";

export function activate({ host }: TrustedJsActivationContextV0) {
	host.formats.enableLocalizedTtml();
	host.views.registerView({
		id: "builtin.lyric-i18n.ribbon",
		title: strings.title,
		kind: "edit-ribbon",
		view: () => createElement(LanguageControls, { host, trackKinds: kinds }),
	});
	host.views.registerView({
		id,
		title: strings.title,
		kind: "dialog-view",
		size: "medium",
		view: () => createElement(LanguageEditor, { host }),
	});
	host.commands.register({
		id,
		title: strings.title,
		handler: () => host.ui.openView(id),
	});
	host.menus.register({ id: id + ".menu", menu: "menu.tool", command: id });
}

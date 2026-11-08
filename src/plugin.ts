import { createElement } from "react";
import type { TrustedJsActivationContextV0 } from "@amll-ttml-tool/plugin-sdk-js";
import { OutlinePanel } from "./Panel";
export function activate({ host }: TrustedJsActivationContextV0) {
	const view = host.views.registerView({
		id: "builtin.outline.sidebar",
		kind: "sidebar",
		title: { default: "Outline", "en-US": "Outline", "zh-CN": "大纲" },
		view: () => createElement(OutlinePanel, { host }),
	});
	return () => view.dispose();
}

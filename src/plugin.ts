import { createElement } from "react";
import type { TrustedJsActivationContextV0 } from "@amll-ttml-tool/plugin-sdk-js";
import { BpmPanel } from "./Panel";
import { MetronomeModel } from "./model";
export function activate({ host, signal }: TrustedJsActivationContextV0) {
	const model = new MetronomeModel(host);
	const view = host.views.registerView({
		id: "builtin.metronome.sidebar",
		kind: "sidebar",
		title: { default: "BPM", "zh-CN": "节拍器" },
		view: () => createElement(BpmPanel, { model }),
	});
	const dispose = () => {
		signal.removeEventListener("abort", dispose);
		model.dispose();
		view.dispose();
	};
	signal.addEventListener("abort", dispose, { once: true });
	if (signal.aborted) dispose();
	return dispose;
}

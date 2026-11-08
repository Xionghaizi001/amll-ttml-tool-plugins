import { createElement } from "react";
import type { TrustedJsActivationContextV0 } from "@amll-ttml-tool/plugin-sdk-js";
import { RubyEditor } from "./RubyEditor";
import {
	generateRuby,
	segmentRuby,
	transformTextInput,
	reportErrors,
} from "./edits";
import strings from "../strings/strings.json";
export function activate({ host }: TrustedJsActivationContextV0) {
	const warnedProjects = new Set<string>();
	host.views.registerView({
		id: "builtin.ruby.word-editor",
		kind: "word-editor",
		title: strings.title,
		view: (props) =>
			createElement(RubyEditor, { ...props, host, warnedProjects }),
		transformTextInput,
	});
	for (const [key, handler] of [
		["generate", generateRuby],
		["segment", segmentRuby],
	] as const) {
		const id = `builtin.ruby.${key}`;
		host.commands.register({
			id,
			title: strings[key],
			handler: () => reportErrors(host, () => handler(host)),
		});
		host.menus.register({ id: `${id}.menu`, menu: "menu.tool", command: id });
	}
}

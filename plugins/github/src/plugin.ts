import { createElement } from "react";
import type { TrustedJsActivationContextV0 } from "@amll-ttml-tool/plugin-sdk-js";
import { Settings } from "./settings";
import strings from "../strings/strings.json";

export function activate({ host, signal }: TrustedJsActivationContextV0) {
	host.views.registerView({
		id: "github.auth.settings",
		kind: "settings-view",
		title: strings.title,
		view: () => createElement(Settings, { host, signal }),
	});
	host.commands.register({
		id: "github.auth.getIdentity",
		handler: () => host.github.getIdentity(),
	});
	host.commands.register({
		id: "github.auth.post",
		handler: (args) => {
			if (
				!args ||
				typeof args !== "object" ||
				Array.isArray(args) ||
				typeof args.path !== "string" ||
				!("body" in args)
			) {
				throw new Error("Expected { path: string, body: JsonValue }");
			}
			return host.github.post(args.path, args.body);
		},
	});
}

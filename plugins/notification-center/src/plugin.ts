import { createElement } from "react";
import type { TrustedJsActivationContextV0 } from "@amll-ttml-tool/plugin-sdk-js";
import { createNotificationModel } from "./model";
import { NotificationCenter, NotificationSettings } from "./views";

export async function activate({ host, signal }: TrustedJsActivationContextV0) {
	const [mode, mutedSources] = await Promise.all([host.storage.kv.get("mode"), host.storage.kv.get("mutedSources")]);
	const model = createNotificationModel(mode, mutedSources);
	if (signal.aborted) return;
	host.notificationCenter.registerHandler(model.receive);
	const title = { default: "Notifications", "zh-CN": "通知中心" };
	host.titleBarActions.registerView({
		id: "builtin.notification-center.titlebar",
		title, slot: "after-title", order: 100,
		view: () => createElement(NotificationCenter, { model, host }),
	});
	host.views.registerView({
		id: "builtin.notification-center.settings",
		kind: "settings-view", settingsPlacement: "root", title: { default: "Notifications", "zh-CN": "通知" },
		view: () => createElement(NotificationSettings, { model, host, signal }),
	});
}

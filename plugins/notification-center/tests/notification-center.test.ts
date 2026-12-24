import { describe, expect, it } from "vitest";
import { MockTrustedJsHost } from "@amll-ttml-tool/plugin-sdk-js/testing";
import { createNotificationModel } from "../src/model";
import { activate } from "../src/plugin";

describe("notification center", () => {
	it("queues only new notifications while the center is closed in center mode", () => {
		const model = createNotificationModel("toast");
		const notice = { level: "info", content: "hello", source: "$app" } as const;
		model.receive(notice);
		model.setMode("center");
		expect(model.getSnapshot().previewIds).toEqual([]);
		model.receive({ ...notice, key: "task", progress: 0 });
		expect(model.getSnapshot().items[0].level).toBe("info");
		model.receive({ ...notice, key: "task", progress: 1 });
		model.receive(notice);
		const [latest, task] = model.getSnapshot().items;
		expect(task.level).toBe("success");
		expect(model.getSnapshot().previewIds).toEqual([task.id, latest.id]);
		model.finishPreview(task.id);
		expect(model.getSnapshot().previewIds).toEqual([latest.id]);
		expect(model.getSnapshot().items[1].read).toBe(false);
		model.setOpen(true);
		model.receive(notice);
		model.setOpen(false);
		expect(model.getSnapshot().previewIds).toEqual([]);
		model.receive(notice);
		model.setMode("toast");
		expect(model.getSnapshot().previewIds).toEqual([]);
	});
	it.each(["toast", "center"])("hides muted sources from both history and delivery in %s mode", (mode) => {
		const model = createNotificationModel(mode, ["muted.plugin", "$app"]);
		expect(model.receive({ level: "error", content: "hidden", source: "muted.plugin" })).toBe(true);
		expect(model.receive({ level: "info", content: "application", source: "$app" })).toBe(true);
		expect(model.getSnapshot().items).toEqual([]);
		expect(model.receive({ level: "info", content: "allowed", source: "other.plugin" })).toBe(mode === "center");
		model.setMutedSources(["other.plugin"]);
		expect(model.getSnapshot().items).toEqual([]);
		model.setMutedSources([]);
		expect(model.receive({ level: "info", content: "restored", source: "other.plugin" })).toBe(mode === "center");
	});
	it("keeps popups by default, stores sources in bounded newest-first history and marks read", () => {
		const model = createNotificationModel("invalid");
		expect(model.receive({ level: "error", content: "first", source: "$app" })).toBe(false);
		model.setOpen(true);
		expect(model.getSnapshot().items[0].read).toBe(false);
		model.setMode("center");
		model.setOpen(true);
		expect(model.getSnapshot().items[0].read).toBe(true);
		for (let i = 0; i < 101; i++) expect(model.receive({ level: "info", content: String(i), source: "$app" })).toBe(true);
		expect(model.getSnapshot().items).toHaveLength(100);
		expect(model.getSnapshot().items[0]).toMatchObject({ content: "100", read: true, source: "$app" });
		model.setOpen(false);
		model.receive({ level: "info", content: "unread", source: "other.plugin" });
		expect(model.getSnapshot().items[0]).toMatchObject({ read: false, source: "other.plugin" });
		model.remove(model.getSnapshot().items[0].id);
		expect(model.getSnapshot().items[0].content).toBe("100");
		model.clear();
		expect(model.getSnapshot().items).toEqual([]);
	});

	it("loads persisted display mode and registers SDK titlebar and root settings views", async () => {
		const host = new MockTrustedJsHost({ pluginId: "builtin.notification-center" });
		await host.storage.kv.set("mode", "center");
		await host.storage.kv.set("mutedSources", ["muted.plugin"]);
		await activate({ host, pluginId: host.pluginId, signal: new AbortController().signal });
		expect(host.getViews()).toEqual(expect.arrayContaining([
			expect.objectContaining({ id: "builtin.notification-center.settings", settingsPlacement: "root", title: { default: "Notifications", "zh-CN": "通知" } }),
		]));
		expect(host.deliverNotification({ level: "success", content: "hello", source: "$app" })).toBe(true);
		expect(host.deliverNotification({ level: "info", content: "hidden", source: "muted.plugin" })).toBe(true);
		host.ui.openSettings("builtin.notification-center.settings");
		expect(host.openedSettingsView).toBe("builtin.notification-center.settings");
		host.dispose();
		expect(host.deliverNotification({ level: "info", content: "stale", source: "$app" })).toBe(false);
	});
});

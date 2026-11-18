import { readFile } from "node:fs/promises";
import {
	parseFormSchema,
	parseManifest,
	parseStringTable,
	type PluginDocumentV0,
	type PluginLineV0,
} from "@amll-ttml-tool/plugin-api";
import { MockTrustedJsHost } from "@amll-ttml-tool/plugin-sdk-js/testing";
import { describe, expect, it } from "vitest";
import strings from "../strings/strings.json";
import {
	buildSyncLineTimestampOps,
	createConfirmForm,
	SYNC_LINE_TIMESTAMPS_COMMAND_ID,
	SYNC_LINE_TIMESTAMPS_PLUGIN_ID,
} from "../src/index";
import { activate } from "../src/plugin";

const word = (id: string, startTime: number, endTime: number) => ({
	id,
	text: id,
	startTime,
	endTime,
	emptyBeat: 0,
	romanText: "",
});
const line = (
	id: string,
	words: PluginLineV0["words"],
	extra: Partial<PluginLineV0> = {},
): PluginLineV0 => ({
	id,
	words,
	translation: "",
	romanization: "",
	isBackground: false,
	isDuet: false,
	startTime: 0,
	endTime: 0,
	ignoreSync: false,
	...extra,
});
const fixture = (): PluginDocumentV0 => ({
	revision: 0,
	metadata: [],
	lines: [
		line("main", [word("a", 1000, 1500), word("b", 1500, 2000)]),
		line("bg", [word("c", 900, 2500)], { isBackground: true }),
		line("empty", [], { startTime: 7, endTime: 9 }),
		line("synced", [word("d", 3000, 3500)], { startTime: 3000, endTime: 3500 }),
	],
});

describe("sync line timestamps", () => {
	it("spans first..last word, widens for a following background line and skips unchanged lines", () => {
		expect(buildSyncLineTimestampOps(fixture())).toEqual([
			{ op: "updateLine", lineId: "main", patch: { startTime: 900, endTime: 2500 } },
			{ op: "updateLine", lineId: "bg", patch: { startTime: 900, endTime: 2500 } },
		]);
	});

	it("ships a valid manifest, string table and confirm form", async () => {
		const manifest = JSON.parse(await readFile("manifest.json", "utf8"));
		expect(parseManifest(manifest).ok).toBe(true);
		expect(parseStringTable(strings).ok).toBe(true);
		const form = createConfirmForm((key) => key);
		expect(parseFormSchema(form).ok).toBe(true);
	});

	it("runs menu -> confirm -> one transaction -> undo, and does nothing when cancelled", async () => {
		let confirm = false;
		const host = new MockTrustedJsHost({
			capabilities: ["ui.notify"],
			pluginId: SYNC_LINE_TIMESTAMPS_PLUGIN_ID,
			document: fixture(),
			strings,
			locale: "zh-CN",
			onShowForm: () => (confirm ? { submitted: true, values: {} } : { submitted: false }),
		});
		await activate({ pluginId: SYNC_LINE_TIMESTAMPS_PLUGIN_ID, host, signal: new AbortController().signal });
		expect(host.getMenus("menu.tool")[0]?.command).toBe(SYNC_LINE_TIMESTAMPS_COMMAND_ID);

		await host.executeCommand(SYNC_LINE_TIMESTAMPS_COMMAND_ID);
		expect(host.shownForms[0].title).toBe("确认同步行时间戳");
		expect(host.edits).toEqual([]);

		confirm = true;
		await host.executeCommand(SYNC_LINE_TIMESTAMPS_COMMAND_ID);
		expect(host.edits).toEqual([{ label: "Sync line timestamps", appliedOps: 2, revision: 1 }]);
		expect(host.document.readSnapshot().lines[0]).toMatchObject({ startTime: 900, endTime: 2500 });
		expect(host.undo()).toBe(true);
		expect(host.document.readSnapshot().lines).toEqual(fixture().lines);

		host.dispose();
		expect(host.getCommandIds()).toEqual([]);
		expect(host.getMenus()).toEqual([]);
	});
});

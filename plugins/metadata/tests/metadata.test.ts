import { describe, it, expect, vi } from "vitest";
import { MockTrustedJsHost } from "@amll-ttml-tool/plugin-sdk-js/testing";
import {
	addMetadataKey,
	addMetadataValue,
	updateMetadataValue,
	removeMetadataValue,
	appendDroppedMetadataValues,
	clearMetadata,
	hasDuplicateMetadataValues,
} from "../src/metadata";
const makeHost = () =>
	new MockTrustedJsHost({
		capabilities: ["ui.notify"],
		pluginId: "builtin.metadata",
		document: {
			revision: 0,
			lines: [],
			metadata: [{ key: "artists", values: ["A", "", " "] }],
		},
	});
describe("metadata edits", () => {
	it("deduplicates drops, fills empty slots and undoes as one transaction", () => {
		const host = makeHost();
		const original = host.document.readSnapshot().metadata;
		appendDroppedMetadataValues(host, "artists", "A, B；C\nB/D");
		expect(host.document.readSnapshot().metadata[0].values).toEqual([
			"A",
			"B",
			"C",
			"D",
		]);
		expect(host.document.revision).toBe(1);
		host.undo();
		expect(host.document.readSnapshot().metadata).toEqual(original);
	});
	it("adds custom keys, edits positional values, removes empty categories and clears", () => {
		const host = makeHost();
		expect(addMetadataKey(host, "  custom  ")).toBe(true);
		addMetadataValue(host, "custom", "x");
		updateMetadataValue(host, "custom", 0, "y");
		expect(host.document.readSnapshot().metadata[1]).toEqual({
			key: "custom",
			values: ["y"],
		});
		removeMetadataValue(host, "custom", 0);
		expect(host.document.readSnapshot().metadata).toHaveLength(1);
		clearMetadata(host);
		expect(host.document.readSnapshot().metadata).toEqual([]);
		host.undo();
		expect(host.document.readSnapshot().metadata).toHaveLength(1);
		expect(hasDuplicateMetadataValues(["", " ", "x"])).toBe(false);
		expect(hasDuplicateMetadataValues(["x", "x"])).toBe(true);
	});
	it("surfaces rejected edits without changing data", () => {
		const host = makeHost();
		vi.spyOn(host.document, "applyEdit").mockReturnValue({
			ok: false,
			error: { code: "revision-conflict", message: "changed" },
		});
		clearMetadata(host);
		expect(host.document.readSnapshot().metadata).toHaveLength(1);
		expect(host.notifications[0]).toMatchObject({
			level: "error",
			detail: "changed",
		});
	});
});

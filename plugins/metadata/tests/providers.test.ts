import { describe, it, expect, vi } from "vitest";
import { MockTrustedJsHost } from "@amll-ttml-tool/plugin-sdk-js/testing";
import type { MetadataApiV1, MetadataProviderV1 } from "../src/api";
import { createMetadataService } from "../src/providers";
import { activate } from "../src/plugin";

function setup() {
	const host = new MockTrustedJsHost({
		capabilities: ["ui.notify"],
		pluginId: "builtin.metadata",
		document: {
			revision: 0,
			lines: [],
			metadata: [{ key: "artists", values: ["A", ""] }],
		},
	});
	const lifetime = new AbortController();
	const service = createMetadataService(host, lifetime.signal);
	const source = new AbortController();
	const provider: MetadataProviderV1 = {
		id: "example.source",
		title: "Example",
		platforms: ["ncmMusicId", "qqMusicId"],
		signal: source.signal,
		fetch: vi.fn(async () => [
			{ key: "artists", values: [" A ", "B", "B", " "] },
			{ key: "album", values: ["Album"] },
		]),
	};
	return { host, lifetime, service, source, provider };
}

describe("public metadata API", () => {
	it("registers settings and a callable API without a documentation dialog", async () => {
		const { host, lifetime } = setup();
		activate({ host, signal: lifetime.signal, pluginId: host.pluginId });
		expect(host.getViews().map((view) => [view.id, view.kind])).toContainEqual([
			"builtin.metadata.settings",
			"settings-view",
		]);
		expect(host.getViews().map((view) => view.id)).not.toContain(
			"builtin.metadata.docs",
		);
		const api = (await host.commands.execute(
			"builtin.metadata.getApi",
		)) as MetadataApiV1;
		expect(api.version).toBe(1);
		expect(api.create("musicName", ["Song"]).ok).toBe(true);
		expect(api.read().metadata).toContainEqual({
			key: "musicName",
			values: ["Song"],
		});
		lifetime.abort();
		expect(() => api.read()).toThrow();
	});
	it("creates, reads, updates and deletes with revisions, detached values and undo", () => {
		const {
			host,
			service: { api },
		} = setup();
		const values = ["Song"];
		expect(api.create("musicName", values, 0).ok).toBe(true);
		values[0] = "mutated";
		const read = api.read();
		read.metadata[0].values.push("detached");
		expect(api.read().metadata).toEqual([
			{ key: "artists", values: ["A", ""] },
			{ key: "musicName", values: ["Song"] },
		]);
		expect(api.update("musicName", ["New"], 0)).toMatchObject({
			ok: false,
			error: { code: "revision-conflict" },
		});
		expect(api.update("musicName", ["New"], 1).ok).toBe(true);
		expect(api.delete("musicName", 2).ok).toBe(true);
		host.undo();
		expect(api.read().metadata[1].values).toEqual(["New"]);
		expect(() => api.create("artists", [])).toThrow("already exists");
		expect(() => api.update("missing", [])).toThrow("does not exist");
		expect(() => api.delete("missing")).toThrow("does not exist");
		expect(() => api.create(" ", [])).toThrow();
		expect(() => api.update("artists", [123] as unknown as string[])).toThrow();
		expect(() => api.update("artists", [], NaN)).toThrow();
	});
});

describe("metadata providers", () => {
	it("merges multiple sources in selection order with one undo record", async () => {
		const { host, service, provider } = setup();
		service.api.registerProvider(provider);
		service.api.registerProvider({
			...provider,
			id: "example.second",
			fetch: async () => [{ key: "artists", values: ["C", "B"] }],
		});
		await service.select("ncmMusicId", [
			"example.second",
			provider.id,
			provider.id,
		]);
		expect(service.selectionIds("ncmMusicId")).toEqual([
			"example.second",
			provider.id,
		]);
		await service.fetch("ncmMusicId", "123");
		expect(service.api.read().metadata[0].values).toEqual(["A", "C", "B"]);
		expect(host.edits).toHaveLength(1);
		host.undo();
		expect(service.api.read().metadata[0].values).toEqual(["A", ""]);
	});
	it("keeps valid results and warns when another selected source fails", async () => {
		const { host, service, provider } = setup();
		service.api.registerProvider(provider);
		service.api.registerProvider({
			...provider,
			id: "example.broken",
			title: "Broken",
			fetch: async () => {
				throw new Error("offline");
			},
		});
		await service.select("ncmMusicId", ["example.broken", provider.id]);
		await service.fetch("ncmMusicId", "123");
		expect(service.api.read().metadata[0].values).toEqual(["A", "B"]);
		expect(host.notifications).toContainEqual(
			expect.objectContaining({
				level: "warning",
				message: "providers.partialFailed",
				detail: "Broken: Error: offline",
			}),
		);
		expect(host.edits).toHaveLength(1);
	});
	it("restores multiple selections and preserves unavailable sources until unchecked", async () => {
		const { host, provider, lifetime } = setup();
		await host.storage.kv.set("providers.v1", {
			ncmMusicId: [provider.id, "example.absent", provider.id, 3],
		});
		const service = createMetadataService(host, lifetime.signal);
		await service.ready;
		service.api.registerProvider(provider);
		expect(service.selectionIds("ncmMusicId")).toEqual([
			provider.id,
			"example.absent",
		]);
		expect(service.selected("ncmMusicId").map((source) => source.id)).toEqual([
			provider.id,
		]);
		await service.select("ncmMusicId", ["example.absent"]);
		expect(service.selected("ncmMusicId")).toEqual([]);
		await service.select("ncmMusicId", []);
		expect(service.selectionIds("ncmMusicId")).toEqual([]);
		await expect(
			service.select("ncmMusicId", ["example.absent"]),
		).rejects.toThrow();
	});
	it("requires explicit per-platform selection and removes unloaded sources immediately", async () => {
		const { host, service, source, provider } = setup();
		const listener = vi.fn();
		const unsubscribe = service.subscribe(listener);
		const registration = service.api.registerProvider(provider);
		expect(service.selected("ncmMusicId")).toEqual([]);
		await service.select("ncmMusicId", [provider.id]);
		expect(service.selected("ncmMusicId")[0]?.id).toBe(provider.id);
		expect(service.selected("qqMusicId")).toEqual([]);
		expect(service.selected("isrc")).toEqual([]);
		await expect(service.select("spotifyId", [provider.id])).rejects.toThrow();
		expect(await host.storage.kv.get("providers.v1")).toEqual({
			ncmMusicId: [provider.id],
		});
		source.abort();
		expect(service.selected("ncmMusicId")).toEqual([]);
		expect(service.list("ncmMusicId")).toEqual([]);
		service.api.registerProvider({
			...provider,
			signal: new AbortController().signal,
		});
		registration.dispose();
		expect(service.selected("ncmMusicId")[0]?.id).toBe(provider.id);
		await service.select("ncmMusicId", []);
		expect(service.selected("ncmMusicId")).toEqual([]);
		expect(listener).toHaveBeenCalled();
		unsubscribe();
	});
	it("restores persisted selections only when the source registers", async () => {
		const { host, provider, lifetime } = setup();
		await host.storage.kv.set("providers.v1", {
			ncmMusicId: provider.id,
			spotifyId: 3,
		});
		const service = createMetadataService(host, lifetime.signal);
		await service.ready;
		expect(service.selected("ncmMusicId")).toEqual([]);
		service.api.registerProvider(provider);
		expect(service.selected("ncmMusicId")[0]?.id).toBe(provider.id);
		expect(service.selected("spotifyId")).toEqual([]);
	});
	it("rejects invalid providers and duplicate IDs", () => {
		const { service, provider, source } = setup();
		expect(() =>
			service.api.registerProvider({ ...provider, platforms: [] }),
		).toThrow();
		expect(() =>
			service.api.registerProvider({ ...provider, id: "invalid" }),
		).toThrow();
		service.api.registerProvider(provider);
		expect(() => service.api.registerProvider(provider)).toThrow(
			"already registered",
		);
		source.abort();
		expect(() => service.api.registerProvider(provider)).toThrow();
	});
	it("appends and deduplicates in one undoable transaction", async () => {
		const { host, service, provider } = setup();
		const original = service.api.read().metadata;
		service.api.registerProvider(provider);
		await service.select("ncmMusicId", [provider.id]);
		await service.fetch("ncmMusicId", "123");
		expect(service.api.read().metadata).toEqual([
			{ key: "artists", values: ["A", "B"] },
			{ key: "album", values: ["Album"] },
		]);
		expect(host.edits).toHaveLength(1);
		host.undo();
		expect(service.api.read().metadata).toEqual(original);
		await expect(service.fetch("ncmMusicId", "bad")).rejects.toThrow(
			"Invalid platform ID",
		);
		await expect(service.fetch("spotifyId", "abc")).rejects.toThrow();
	});
	it.each([
		"edit",
		"project",
		"unregister",
		"selection",
		"source abort",
		"host abort",
	])("discards results after %s", async (change) => {
		const { host, service, provider, source, lifetime } = setup();
		let resolve!: (value: { key: string; values: string[] }[]) => void;
		provider.fetch = () =>
			new Promise((done) => {
				resolve = done;
			});
		const registration = service.api.registerProvider(provider);
		await service.select("ncmMusicId", [provider.id]);
		const request = service.fetch("ncmMusicId", "123");
		const rejected = expect(request).rejects.toThrow();
		await Promise.resolve();
		if (change === "edit") service.api.update("artists", ["Edited"]);
		if (change === "project")
			host.setProjectInfo({ projectId: "other", fileName: "other.ttml" });
		if (change === "unregister") registration.dispose();
		if (change === "selection") await service.select("ncmMusicId", []);
		if (change === "source abort") source.abort();
		if (change === "host abort") lifetime.abort();
		resolve([{ key: "artists", values: ["Late result"] }]);
		await rejected;
		expect(host.document.readSnapshot().metadata[0].values).not.toContain(
			"Late result",
		);
	});
	it("rejects malformed responses atomically and surfaces provider failures", async () => {
		const { host, service, provider } = setup();
		provider.fetch = vi.fn(
			async () =>
				[
					{ key: "album", values: ["ok"] },
					{ key: "bad", values: [1] },
				] as never,
		);
		const registration = service.api.registerProvider(provider);
		await service.select("ncmMusicId", [provider.id]);
		await expect(service.fetch("ncmMusicId", "123")).rejects.toThrow(
			"Expected metadata",
		);
		expect(host.edits).toHaveLength(0);
		registration.dispose();
		service.api.registerProvider({
			...provider,
			fetch: async () => {
				throw new Error("offline");
			},
		});
		await expect(service.fetch("ncmMusicId", "123")).rejects.toThrow("offline");
		expect(host.edits).toHaveLength(0);
	});
	it("does not wait indefinitely for a provider ignoring cancellation", async () => {
		const { service, provider, source, host } = setup();
		provider.fetch = () => new Promise(() => {});
		service.api.registerProvider(provider);
		await service.select("ncmMusicId", [provider.id]);
		const pending = service.fetch("ncmMusicId", "123");
		const rejected = expect(pending).rejects.toThrow();
		source.abort();
		await rejected;
		expect(host.edits).toHaveLength(0);
	});
	it("reports load failures and preserves selections after failed saves", async () => {
		const { host, provider, lifetime } = setup();
		vi.spyOn(host.storage.kv, "get").mockRejectedValue(
			new Error("storage unavailable"),
		);
		const service = createMetadataService(host, lifetime.signal);
		await service.ready;
		expect(host.notifications).toContainEqual(
			expect.objectContaining({
				level: "warning",
				message: "providers.loadFailed",
			}),
		);
		service.api.registerProvider(provider);
		await service.select("ncmMusicId", [provider.id]);
		vi.spyOn(host.storage.kv, "set").mockRejectedValue(new Error("disk full"));
		await expect(service.select("ncmMusicId", [])).rejects.toThrow("disk full");
		expect(service.selected("ncmMusicId")[0]?.id).toBe(provider.id);
	});
});

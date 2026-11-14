import type { PluginMetadataEntryV0 } from "@amll-ttml-tool/plugin-api";
import type { TrustedJsHostV0 } from "@amll-ttml-tool/plugin-sdk-js";
import {
	platforms,
	type MetadataApiV1,
	type MetadataPlatform,
	type MetadataProviderV1,
} from "./api";

function validateEntries(
	input: unknown,
): asserts input is PluginMetadataEntryV0[] {
	if (
		!Array.isArray(input) ||
		input.some(
			(entry) =>
				!entry ||
				typeof entry.key !== "string" ||
				!entry.key.trim() ||
				!Array.isArray(entry.values) ||
				entry.values.some((value: unknown) => typeof value !== "string"),
		) ||
		new Set(input.map((entry) => entry.key)).size !== input.length
	) {
		throw new Error(
			"Expected metadata entries with unique non-empty keys and string[] values",
		);
	}
}

export function createMetadataService(
	host: TrustedJsHostV0,
	signal: AbortSignal,
) {
	const providers = new Map<string, MetadataProviderV1>();
	const listeners = new Set<() => void>();
	let selections: Partial<Record<MetadataPlatform, string[]>> = {};
	let version = 0;
	let saving = false;
	const changed = () => {
		version++;
		for (const listener of listeners) listener();
	};
	const assertActive = () => signal.throwIfAborted();
	const commit = (
		metadata: PluginMetadataEntryV0[],
		revision: number,
		label: string,
	) => {
		assertActive();
		return host.document.applyEdit(
			[{ op: "setMetadata", entries: metadata }],
			label,
			{ expectedRevision: revision },
		);
	};
	const edit = (
		operation: "create" | "update" | "delete",
		key: string,
		values: string[],
		revision?: number,
	) => {
		assertActive();
		validateEntries([{ key, values }]);
		if (
			revision !== undefined &&
			(!Number.isSafeInteger(revision) || revision < 0)
		)
			throw new Error("Invalid revision");
		const snapshot = host.document.readSnapshot();
		const metadata = structuredClone(snapshot.metadata);
		const index = metadata.findIndex((entry) => entry.key === key);
		if (operation === "create" && index >= 0)
			throw new Error("Metadata key already exists");
		if (operation !== "create" && index < 0)
			throw new Error("Metadata key does not exist");
		if (operation === "create") metadata.push({ key, values: [...values] });
		else if (operation === "update") metadata[index].values = [...values];
		else metadata.splice(index, 1);
		return commit(
			metadata,
			revision ?? snapshot.revision,
			`Metadata ${operation}`,
		);
	};
	const api: MetadataApiV1 = Object.freeze({
		version: 1 as const,
		read() {
			assertActive();
			const { revision, metadata } = host.document.readSnapshot();
			return { revision, metadata: structuredClone(metadata) };
		},
		create: (key: string, values: string[], revision?: number) =>
			edit("create", key, values, revision),
		update: (key: string, values: string[], revision?: number) =>
			edit("update", key, values, revision),
		delete: (key: string, revision?: number) =>
			edit("delete", key, [], revision),
		registerProvider(input: MetadataProviderV1) {
			assertActive();
			if (
				!input ||
				typeof input.id !== "string" ||
				!/^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)+$/.test(input.id) ||
				typeof input.title !== "string" ||
				!input.title.trim() ||
				typeof input.fetch !== "function" ||
				!(input.signal instanceof AbortSignal) ||
				!Array.isArray(input.platforms) ||
				!input.platforms.length ||
				input.platforms.some((platform) => !platforms.includes(platform))
			)
				throw new Error("Invalid metadata provider");
			input.signal.throwIfAborted();
			if (providers.has(input.id))
				throw new Error("Metadata provider already registered");
			const provider = { ...input, platforms: [...new Set(input.platforms)] };
			const dispose = () => {
				input.signal.removeEventListener("abort", dispose);
				signal.removeEventListener("abort", dispose);
				if (providers.get(provider.id) === provider) {
					providers.delete(provider.id);
					changed();
				}
			};
			providers.set(provider.id, provider);
			input.signal.addEventListener("abort", dispose, { once: true });
			signal.addEventListener("abort", dispose, { once: true });
			changed();
			return { dispose };
		},
	});
	const ready = host.storage.kv
		.get("providers.v1")
		.then((value) => {
			assertActive();
			if (value && typeof value === "object" && !Array.isArray(value)) {
				for (const platform of platforms) {
					const saved = value[platform];
					selections[platform] =
						typeof saved === "string"
							? saved
								? [saved]
								: []
							: Array.isArray(saved)
								? [
										...new Set(
											saved.filter(
												(id): id is string => typeof id === "string" && !!id,
											),
										),
									]
								: [];
				}
			}
			changed();
		})
		.catch((error) => {
			if (!signal.aborted)
				host.ui.notify({
					level: "warning",
					message: host.i18n.t("providers.loadFailed"),
					detail: String(error),
				});
		});
	const selected = (platform: string): MetadataProviderV1[] => {
		if (!platforms.includes(platform as MetadataPlatform)) return [];
		return (selections[platform as MetadataPlatform] ?? []).flatMap((id) => {
			const provider = providers.get(id);
			return provider?.platforms.includes(platform as MetadataPlatform)
				? [provider]
				: [];
		});
	};
	return {
		api,
		ready,
		isActive: () => !signal.aborted,
		subscribe(listener: () => void) {
			listeners.add(listener);
			return () => {
				listeners.delete(listener);
			};
		},
		getVersion: () => version,
		list: (platform: MetadataPlatform) =>
			[...providers.values()].filter((provider) =>
				provider.platforms.includes(platform),
			),
		selected,
		selectionIds: (platform: MetadataPlatform) => [
			...(selections[platform] ?? []),
		],
		async select(platform: MetadataPlatform, ids: string[]) {
			await ready;
			assertActive();
			if (saving) throw new Error("Settings save already in progress");
			if (
				!platforms.includes(platform) ||
				!Array.isArray(ids) ||
				ids.some(
					(id) =>
						typeof id !== "string" ||
						!id ||
						(!providers.get(id)?.platforms.includes(platform) &&
							!selections[platform]?.includes(id)),
				)
			)
				throw new Error("Provider unavailable");
			const next = { ...selections, [platform]: [...new Set(ids)] };
			saving = true;
			try {
				await host.storage.kv.set("providers.v1", next);
				assertActive();
				selections = next;
				changed();
			} finally {
				saving = false;
			}
		},
		async fetch(platform: MetadataPlatform, id: string) {
			assertActive();
			const sources = selected(platform);
			const selection = selections[platform];
			if (!sources.length)
				throw new Error(host.i18n.t("providers.unavailable"));
			if (
				typeof id !== "string" ||
				!(
					platform === "ncmMusicId" || platform === "appleMusicId"
						? /^\d+$/
						: /^[a-zA-Z0-9]+$/
				).test(id)
			)
				throw new Error("Invalid platform ID");
			const snapshot = host.document.readSnapshot();
			const projectId = host.project.getInfo().projectId;
			const results = await Promise.allSettled(
				sources.map(async (provider) => {
					const requestSignal = AbortSignal.any([
						signal,
						provider.signal,
						AbortSignal.timeout(30_000),
					]);
					let onAbort = () => {};
					try {
						const entries = await Promise.race([
							Promise.resolve().then(() => {
								requestSignal.throwIfAborted();
								return provider.fetch({ platform, id, signal: requestSignal });
							}),
							new Promise<never>((_, reject) => {
								onAbort = () => reject(requestSignal.reason);
								requestSignal.addEventListener("abort", onAbort, {
									once: true,
								});
								if (requestSignal.aborted) onAbort();
							}),
						]);
						requestSignal.throwIfAborted();
						validateEntries(entries);
						return structuredClone(entries);
					} finally {
						requestSignal.removeEventListener("abort", onAbort);
					}
				}),
			);
			assertActive();
			if (
				selections[platform] !== selection ||
				host.project.getInfo().projectId !== projectId
			)
				throw new Error(host.i18n.t("providers.stale"));
			const metadata = structuredClone(snapshot.metadata);
			const failures: string[] = [];
			let succeeded = 0;
			for (const [index, result] of results.entries()) {
				const provider = sources[index];
				if (
					result.status === "rejected" ||
					providers.get(provider.id) !== provider
				) {
					failures.push(
						`${provider.title}: ${result.status === "rejected" ? String(result.reason) : host.i18n.t("providers.unavailable")}`,
					);
					continue;
				}
				succeeded++;
				for (const entry of result.value) {
					const values = entry.values
						.map((value) => value.trim())
						.filter(Boolean);
					if (!values.length) continue;
					let target = metadata.find((item) => item.key === entry.key);
					if (!target) {
						target = { key: entry.key, values: [] };
						metadata.push(target);
					}
					target.values = [
						...new Set([
							...target.values.map((value) => value.trim()).filter(Boolean),
							...values,
						]),
					];
				}
			}
			if (!succeeded) throw new Error(failures.join("\n"));
			const result = commit(metadata, snapshot.revision, "Metadata fetch");
			if (!result.ok) throw new Error(result.error.message);
			if (failures.length)
				host.ui.notify({
					level: "warning",
					message: host.i18n.t("providers.partialFailed"),
					detail: failures.join("\n"),
				});
			return result;
		},
	};
}

export type MetadataService = ReturnType<typeof createMetadataService>;

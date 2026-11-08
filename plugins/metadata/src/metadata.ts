import type { PluginMetadataEntryV0 as TTMLMetadata } from "@amll-ttml-tool/plugin-api";
import type { TrustedJsHostV0 } from "@amll-ttml-tool/plugin-sdk-js";
type MetadataDocumentPort = TrustedJsHostV0;
const transact = (
	host: TrustedJsHostV0,
	label: string,
	update: (metadata: TTMLMetadata[]) => void,
) => {
	const snapshot = host.document.readSnapshot();
	const metadata = structuredClone(snapshot.metadata);
	update(metadata);
	const result = host.document.applyEdit(
		[{ op: "setMetadata", entries: metadata }],
		`Metadata ${label}`,
		{ expectedRevision: snapshot.revision },
	);
	if (!result.ok)
		host.ui.notify({
			level: "error",
			message: host.i18n.t("editFailed"),
			detail: result.error.message,
		});
	return result;
};

export const splitDroppedMetadataValues = (text: string) =>
	text
		.split(/[\n,;/，；、|\\]/)
		.map((value) => value.trim())
		.filter(Boolean);

export function hasDuplicateMetadataValues(values: readonly string[]) {
	const filled = values.filter((value) => value.trim());
	return new Set(filled).size !== filled.length;
}

export function updateMetadataValue(
	document: MetadataDocumentPort,
	key: string,
	index: number,
	value: string,
) {
	return transact(document, "update value", (metadata) => {
		let entry = metadata.find((item) => item.key === key);
		if (!entry) {
			entry = { key, values: [] };
			metadata.push(entry);
		}
		entry.values[index] = value;
	});
}

export function addMetadataValue(
	document: MetadataDocumentPort,
	key: string,
	value = "",
) {
	return transact(document, "add value", (metadata) => {
		let entry = metadata.find((item) => item.key === key);
		if (!entry) {
			entry = { key, values: [] };
			metadata.push(entry);
		}
		entry.values.push(value);
	});
}

export function removeMetadataValue(
	document: MetadataDocumentPort,
	key: string,
	index: number,
) {
	return transact(document, "remove value", (metadata) => {
		const entryIndex = metadata.findIndex((item) => item.key === key);
		if (entryIndex < 0) return;
		metadata[entryIndex].values.splice(index, 1);
		if (!metadata[entryIndex].values.length) metadata.splice(entryIndex, 1);
	});
}

export function appendDroppedMetadataValues(
	document: MetadataDocumentPort,
	key: string,
	text: string,
) {
	const values = splitDroppedMetadataValues(text);
	if (!values.length) return;
	return transact(document, "append dropped values", (metadata) => {
		let entry = metadata.find((item) => item.key === key);
		if (!entry) {
			entry = { key, values: [] };
			metadata.push(entry);
		}
		const existing = new Set(entry.values.filter((value) => value.trim()));
		const emptyIndices = entry.values.flatMap((value, index) =>
			value.trim() ? [] : [index],
		);
		for (const value of values) {
			if (existing.has(value)) continue;
			const emptyIndex = emptyIndices.shift();
			if (emptyIndex == null) entry.values.push(value);
			else entry.values[emptyIndex] = value;
			existing.add(value);
		}
	});
}

export function addMetadataKey(document: MetadataDocumentPort, key: string) {
	const normalized = key.trim();
	if (!normalized) return false;
	transact(document, "add custom key", (metadata) => {
		if (!metadata.some((entry) => entry.key === normalized))
			metadata.push({ key: normalized, values: [] });
	});
	return true;
}

export function clearMetadata(document: MetadataDocumentPort) {
	return transact(document, "clear all", (metadata) => {
		metadata.splice(0);
	});
}

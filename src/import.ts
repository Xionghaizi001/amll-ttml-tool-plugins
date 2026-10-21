import type { JsonValue } from "@amll-ttml-tool/plugin-api";
import type { TrustedJsHostV0 } from "@amll-ttml-tool/plugin-sdk-js";
import {
	DEFAULT_PLAIN_TEXT_IMPORT_OPTIONS,
	parsePlainTextLyrics,
	type PlainTextImportOptions,
} from "./parse";

export const OPTIONS_KEY = "options";

/** Stored options are untrusted JSON: unknown keys and wrong types fall back to defaults. */
export const readOptions = (stored: JsonValue | null): PlainTextImportOptions => {
	const options = { ...DEFAULT_PLAIN_TEXT_IMPORT_OPTIONS };
	if (stored === null || typeof stored !== "object" || Array.isArray(stored)) return options;
	for (const key of Object.keys(options) as (keyof PlainTextImportOptions)[])
		if (typeof stored[key] === typeof options[key])
			(options as Record<string, unknown>)[key] = stored[key];
	return options;
};

/** Parses and imports through the host; true once the document was replaced. */
export const runImport = async (
	host: TrustedJsHostV0,
	text: string,
	options: PlainTextImportOptions,
): Promise<boolean> => {
	try {
		const imported = await host.project.importDocument(
			{ lines: parsePlainTextLyrics(text, options), metadata: [] },
			"Import plain text lyrics",
		);
		if (imported.ok) return true;
		if (imported.error.code !== "cancelled")
			host.ui.notify({
				level: "error",
				message: host.i18n.t("error.failed"),
				detail: imported.error.message,
			});
	} catch (error) {
		host.ui.notify({ level: "error", message: host.i18n.t("error.failed"), detail: String(error) });
	}
	return false;
};

import type { FormSchemaV0, FormValueV0, JsonValue } from "@amll-ttml-tool/plugin-api";
import type { TrustedJsHostV0 } from "@amll-ttml-tool/plugin-sdk-js";
import strings from "../strings/strings.json";
import {
	DEFAULT_PLAIN_TEXT_IMPORT_OPTIONS,
	parsePlainTextLyrics,
	type PlainTextImportOptions,
} from "./parse";

export const PLAIN_TEXT_IMPORT_PLUGIN_ID = "builtin.plain-text-import";
export const PLAIN_TEXT_IMPORT_COMMAND_ID = `${PLAIN_TEXT_IMPORT_PLUGIN_ID}.run`;
const OPTIONS_KEY = "options";
export const MAX_TEXT_LENGTH = 65536;

type T = TrustedJsHostV0["i18n"]["t"];

export const createImportForm = (
	t: T,
	options: PlainTextImportOptions,
	text: string,
): FormSchemaV0 => {
	const textField = (key: keyof PlainTextImportOptions, visibleWhen?: { field: string; equals: FormValueV0 }) => ({
		kind: "text" as const,
		key,
		label: t(key),
		default: String(options[key]),
		maxLength: 64,
		controlSize: "small" as const,
		...(visibleWhen ? { visibleWhen } : {}),
	});
	const booleanField = (key: keyof PlainTextImportOptions) => ({
		kind: "boolean" as const,
		key,
		label: t(key),
		default: Boolean(options[key]),
	});
	return {
		title: t("form.title"),
		size: "large",
		fields: [
			{
				kind: "text",
				key: "text",
				label: t("text"),
				default: text,
				multiline: true,
				required: true,
				maxLength: MAX_TEXT_LENGTH,
			},
			{
				kind: "select",
				key: "mode",
				label: t("mode.caption"),
				default: options.mode,
				options: [
					{ value: "lyric", label: t("mode.lyric") },
					{ value: "lyric-trans", label: t("mode.withTranslation") },
					{ value: "lyric-roman", label: t("mode.withRoman") },
					{ value: "lyric-trans-roman", label: t("mode.withBoth") },
				],
			},
			{
				kind: "select",
				key: "lineSeparatorMode",
				label: t("separation.caption"),
				default: options.lineSeparatorMode,
				options: [
					{ value: "interleaved-line", label: t("separation.multipleLine") },
					{ value: "same-line-separator", label: t("separation.sameLine") },
				],
			},
			textField("lineSeparator", { field: "lineSeparatorMode", equals: "same-line-separator" }),
			booleanField("swapTransAndRoman"),
			textField("wordSeparator"),
			booleanField("enableSpecialPrefix"),
			textField("bgLyricPrefix", { field: "enableSpecialPrefix", equals: true }),
			textField("duetLyricPrefix", { field: "enableSpecialPrefix", equals: true }),
			booleanField("enableEmptyBeat"),
			textField("emptyBeatSymbol", { field: "enableEmptyBeat", equals: true }),
		],
		submitLabel: t("form.submit"),
		cancelLabel: t("form.cancel"),
	};
};

/** Stored options are untrusted JSON: unknown keys and wrong types fall back to defaults. */
export const readOptions = (stored: JsonValue | null): PlainTextImportOptions => {
	const options = { ...DEFAULT_PLAIN_TEXT_IMPORT_OPTIONS };
	if (stored === null || typeof stored !== "object" || Array.isArray(stored)) return options;
	for (const key of Object.keys(options) as (keyof PlainTextImportOptions)[])
		if (typeof stored[key] === typeof options[key])
			(options as Record<string, unknown>)[key] = stored[key];
	return options;
};

/** Registers the command and File menu entry; disposal is owned by the host scope. */
export const activatePlainTextImport = (host: TrustedJsHostV0): void => {
	// Kept for the session only, like the former host dialog.
	let lastText = "";
	host.commands.register({
		id: PLAIN_TEXT_IMPORT_COMMAND_ID,
		title: strings["command.title"],
		handler: async () => {
			const stored = readOptions(await host.storage.kv.get(OPTIONS_KEY));
			const result = await host.ui.showForm(createImportForm(host.i18n.t, stored, lastText));
			if (!result.submitted) return;
			const { text, ...values } = result.values;
			lastText = String(text ?? "");
			const options = readOptions(values as JsonValue);
			await host.storage.kv.set(OPTIONS_KEY, { ...options });
			const imported = await host.project.importDocument(
				{ lines: parsePlainTextLyrics(lastText, options), metadata: [] },
				"Import plain text lyrics",
			);
			if (!imported.ok && imported.error.code !== "cancelled")
				host.ui.notify({
					level: "error",
					message: host.i18n.t("error.failed"),
					detail: imported.error.message,
				});
		},
	});
	host.menus.register({
		id: `${PLAIN_TEXT_IMPORT_PLUGIN_ID}.menu.file`,
		command: PLAIN_TEXT_IMPORT_COMMAND_ID,
		menu: "menu.file",
		group: "import",
		order: 100,
	});
};

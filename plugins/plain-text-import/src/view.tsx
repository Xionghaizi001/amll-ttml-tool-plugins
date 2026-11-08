import type { TrustedJsHostV0 } from "@amll-ttml-tool/plugin-sdk-js";
import {
	Button,
	Flex,
	Grid,
	Select,
	Switch,
	Text,
	TextArea,
	TextField,
} from "@radix-ui/themes";
import {
	type PropsWithChildren,
	useEffect,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";
import { OPTIONS_KEY, readOptions, runImport } from "./import";
import {
	DEFAULT_PLAIN_TEXT_IMPORT_OPTIONS,
	type PlainTextImportMode,
	type PlainTextImportOptions,
	type PlainTextLineSeparatorMode,
} from "./parse";

const PrefText = (props: PropsWithChildren) => (
	<Text color="gray" size="2">
		{props.children}
	</Text>
);

/**
 * The pre-migration dialog body: tall monospace editor beside a two-column
 * settings grid. Options persist in plugin KV on every change; the pasted
 * text lives only for this session.
 */
export const createImportView = (host: TrustedJsHostV0, viewId: string) => {
	let sessionText = "";
	const subscribeLocale = (listener: () => void) => {
		const subscription = host.i18n.onLocaleChanged(listener);
		return () => subscription.dispose();
	};

	return function PlainTextImportView() {
		const readLocale = () => host.i18n.locale;
		useSyncExternalStore(subscribeLocale, readLocale, readLocale);
		const t = host.i18n.t;
		const [text, setText] = useState(sessionText);
		const [options, setOptions] = useState(DEFAULT_PLAIN_TEXT_IMPORT_OPTIONS);
		const [busy, setBusy] = useState(false);
		const touched = useRef(false);

		useEffect(() => {
			let live = true;
			void host.storage.kv
				.get(OPTIONS_KEY)
				.then((stored) => {
					// Edits made before the read resolves win over the stored copy.
					if (live && !touched.current) setOptions(readOptions(stored));
				})
				.catch(() => undefined);
			return () => {
				live = false;
			};
		}, []);

		const update = <K extends keyof PlainTextImportOptions>(
			key: K,
			value: PlainTextImportOptions[K],
		) => {
			touched.current = true;
			const next = { ...options, [key]: value };
			setOptions(next);
			void host.storage.kv.set(OPTIONS_KEY, { ...next }).catch(() => undefined);
		};

		const lyricOnly = options.mode === "lyric";
		return (
			<Flex direction="column">
				<Flex justify="end" mb="2">
					<Button
						disabled={busy}
						onClick={async () => {
							setBusy(true);
							const done = await runImport(host, text, options);
							setBusy(false);
							if (done) host.ui.closeView(viewId);
						}}
					>
						{t("form.submit")}
					</Button>
				</Flex>
				<Flex gap="4" direction={{ initial: "column", sm: "row" }}>
					<TextArea
						aria-label={t("text")}
						style={{
							height: "calc(80vh - 5em)",
							flex: "1 1 auto",
							fontFamily: "var(--code-font-family)",
						}}
						value={text}
						onChange={(event) => {
							sessionText = event.currentTarget.value;
							setText(sessionText);
						}}
					/>
					<Grid
						columns="2"
						gapY="2"
						gapX="4"
						style={{
							whiteSpace: "nowrap",
							flex: "0 0 auto",
							alignItems: "center",
							alignContent: "start",
							textAlign: "end",
						}}
					>
						<PrefText>{t("mode.caption")}</PrefText>
						<Select.Root
							value={options.mode}
							onValueChange={(value) => update("mode", value as PlainTextImportMode)}
						>
							<Select.Trigger />
							<Select.Content>
								<Select.Item value="lyric">{t("mode.lyric")}</Select.Item>
								<Select.Item value="lyric-trans">{t("mode.withTranslation")}</Select.Item>
								<Select.Item value="lyric-roman">{t("mode.withRoman")}</Select.Item>
								<Select.Item value="lyric-trans-roman">{t("mode.withBoth")}</Select.Item>
							</Select.Content>
						</Select.Root>

						<PrefText>{t("separation.caption")}</PrefText>
						<Select.Root
							disabled={lyricOnly}
							value={options.lineSeparatorMode}
							onValueChange={(value) =>
								update("lineSeparatorMode", value as PlainTextLineSeparatorMode)
							}
						>
							<Select.Trigger />
							<Select.Content>
								<Select.Item value="interleaved-line">{t("separation.multipleLine")}</Select.Item>
								<Select.Item value="same-line-separator">{t("separation.sameLine")}</Select.Item>
							</Select.Content>
						</Select.Root>

						<PrefText>{t("separator")}</PrefText>
						<TextField.Root
							disabled={lyricOnly || options.lineSeparatorMode !== "same-line-separator"}
							value={options.lineSeparator}
							onChange={(event) => update("lineSeparator", event.currentTarget.value)}
						/>

						<PrefText>{t("swapTransAndRoman")}</PrefText>
						<Switch
							checked={options.swapTransAndRoman}
							onCheckedChange={(checked) => update("swapTransAndRoman", checked)}
						/>

						<PrefText>{t("wordSeparator")}</PrefText>
						<TextField.Root
							value={options.wordSeparator}
							onChange={(event) => update("wordSeparator", event.currentTarget.value)}
						/>

						<PrefText>{t("enableSpecialPrefix")}</PrefText>
						<Switch
							checked={options.enableSpecialPrefix}
							onCheckedChange={(checked) => update("enableSpecialPrefix", checked)}
						/>

						<PrefText>{t("bgLyricPrefix")}</PrefText>
						<TextField.Root
							disabled={!options.enableSpecialPrefix}
							value={options.bgLyricPrefix}
							onChange={(event) => update("bgLyricPrefix", event.currentTarget.value)}
						/>

						<PrefText>{t("duetLyricPrefix")}</PrefText>
						<TextField.Root
							disabled={!options.enableSpecialPrefix}
							value={options.duetLyricPrefix}
							onChange={(event) => update("duetLyricPrefix", event.currentTarget.value)}
						/>

						<PrefText>{t("enableEmptyBeat")}</PrefText>
						<Switch
							checked={options.enableEmptyBeat}
							onCheckedChange={(checked) => update("enableEmptyBeat", checked)}
						/>

						<PrefText>{t("emptyBeatSymbol")}</PrefText>
						<TextField.Root
							disabled={!options.enableEmptyBeat}
							value={options.emptyBeatSymbol}
							onChange={(event) => update("emptyBeatSymbol", event.currentTarget.value)}
						/>
					</Grid>
				</Flex>
			</Flex>
		);
	};
};

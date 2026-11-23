import {
	Button,
	Callout,
	Flex,
	Select,
	Text,
	TextArea,
	TextField,
} from "@radix-ui/themes";
import type { TrustedJsHostV0 } from "@amll-ttml-tool/plugin-sdk-js";
import { useEffect, useState } from "react";
import { LanguageControls, kinds } from "./LanguageControls";
import { parseTaggedLyrics, type TrackKind } from "./lyrics";

export function LanguageEditor({ host }: { host: TrustedJsHostV0 }) {
	const [kind, setKind] = useState<TrackKind>("translation");
	const [text, setText] = useState("");
	const [separator, setSeparator] = useState(" ");
	const [error, setError] = useState("");
	const [, setLocale] = useState(host.i18n.locale);
	const t = host.i18n.t;
	useEffect(() => {
		const locale = host.i18n.onLocaleChanged(setLocale);
		return () => locale.dispose();
	}, [host]);

	const importLyrics = () => {
		setError("");
		const snapshot = host.document.readSnapshot();
		const lines = parseTaggedLyrics(text, kind, separator);
		if (!Array.isArray(lines)) {
			setError(
				t(
					lines.error,
					lines.line === undefined ? undefined : { line: lines.line },
				),
			);
			return;
		}
		// Repeatedly insert after the original tail, in reverse order.
		const afterLineId = snapshot.lines.at(-1)?.id ?? null;
		const ops = lines
			.reverse()
			.map((line) => ({ op: "insertLine" as const, afterLineId, line }));
		const result = host.document.applyEdit(ops, t("batch"), {
			expectedRevision: snapshot.revision,
		});
		if (result.ok) setText("");
		else setError(t("failed", { error: result.error.message }));
	};

	return (
		<Flex direction="column" gap="3">
			<Select.Root
				value={kind}
				onValueChange={(value) => {
					setKind(value as TrackKind);
					setError("");
				}}
			>
				<Select.Trigger />
				<Select.Content>
					{kinds.map((item) => (
						<Select.Item key={item} value={item}>
							{t(item)}
						</Select.Item>
					))}
				</Select.Content>
			</Select.Root>
			<LanguageControls host={host} trackKinds={[kind]} />
			<Text as="label" htmlFor="lyric-i18n-text" weight="medium">
				{t("batch")}
			</Text>
			<Text size="2">{t("batchHint")}</Text>
			{kind === "wordRomanization" && (
				<Text as="label" size="2">
					{t("separator")}
					<TextField.Root
						value={separator}
						onChange={(event) => setSeparator(event.target.value)}
					/>
				</Text>
			)}
			<TextArea
				id="lyric-i18n-text"
				rows={5}
				value={text}
				placeholder={t("batchExample")}
				onChange={(event) => setText(event.target.value)}
				onDragOver={(event) => {
					if (event.dataTransfer.types.includes("Files"))
						event.preventDefault();
				}}
				onDrop={(event) => {
					const file = event.dataTransfer.files[0];
					if (!file) return;
					event.preventDefault();
					void file.text().then(setText, () => setError(t("readFailed")));
				}}
			/>
			{error && (
				<Callout.Root color="red" role="alert">
					<Callout.Text>{error}</Callout.Text>
				</Callout.Root>
			)}
			<Flex justify="end">
				<Button disabled={!text.trim()} onClick={importLyrics}>
					{t("import")}
				</Button>
			</Flex>
		</Flex>
	);
}

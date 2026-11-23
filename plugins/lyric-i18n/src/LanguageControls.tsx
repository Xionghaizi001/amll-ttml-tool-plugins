import { Callout, Grid, IconButton, Select, Text } from "@radix-ui/themes";
import type { TrustedJsHostV0 } from "@amll-ttml-tool/plugin-sdk-js";
import { Fragment, useEffect, useState } from "react";
import { canonicalLanguage, switchLanguage, type TrackKind } from "./lyrics";

export const kinds = [
	"translation",
	"romanization",
	"wordRomanization",
] as const;

export function LanguageControls({
	host,
	trackKinds,
}: {
	host: TrustedJsHostV0;
	trackKinds: readonly TrackKind[];
}) {
	const [doc, setDoc] = useState(() => host.document.readSnapshot());
	const [, setLocale] = useState(host.i18n.locale);
	const [error, setError] = useState("");
	const t = host.i18n.t;

	useEffect(() => {
		const refresh = () => setDoc(host.document.readSnapshot());
		const document = host.document.onChanged(refresh);
		const locale = host.i18n.onLocaleChanged(setLocale);
		refresh();
		return () => {
			document.dispose();
			locale.dispose();
		};
	}, [host]);

	const select = (kind: TrackKind, language: string) => {
		setError("");
		const snapshot = host.document.readSnapshot();
		const ops = switchLanguage(snapshot.lines, kind, language);
		if (!ops) return setError(t("unalignedWords"));
		if (!ops.length) return;
		const result = host.document.applyEdit(ops, t("title"), {
			expectedRevision: snapshot.revision,
		});
		if (!result.ok) setError(t("failed", { error: result.error.message }));
	};

	const add = async (kind: TrackKind) => {
		setError("");
		const result = await host.ui.showForm({
			title: t("add") + " · " + t(kind),
			size: "small",
			fields: [
				{
					kind: "text",
					key: "language",
					label: t("addPrompt"),
					required: true,
				},
			],
			submitLabel: t("add"),
		});
		if (!result.submitted) return;
		const input = result.values.language;
		const language =
			typeof input === "string" ? canonicalLanguage(input) : undefined;
		if (language) select(kind, language);
		else setError(t("invalidLanguage"));
	};

	return (
		<Grid
			columns="auto minmax(6rem, 1fr) auto"
			gapX="2"
			gapY="1"
			align="center"
		>
			{trackKinds.map((kind) => {
				const tracks = doc.lines.flatMap(
					(line) => line.localized?.[kind] ?? [],
				);
				const languages = [
					...new Set(
						tracks.flatMap(({ activeLanguage, alternatives }) => [
							...(activeLanguage ? [activeLanguage] : []),
							...alternatives.map(({ language }) => language),
						]),
					),
				].sort();
				const current = tracks[0]?.activeLanguage;
				const selected = tracks.every(
					(track) => track.activeLanguage === current,
				)
					? current
					: undefined;
				const addLabel = t("add") + " · " + t(kind);
				return (
					<Fragment key={kind}>
						<Text size="1" wrap="nowrap">
							{t(kind)}
						</Text>
						<Select.Root
							size="1"
							value={selected ?? ""}
							onValueChange={(language) => select(kind, language)}
							disabled={!languages.length}
						>
							<Select.Trigger aria-label={t(kind)} placeholder={t("choose")} />
							<Select.Content>
								{languages.map((language) => (
									<Select.Item key={language} value={language}>
										{language === "und" ? t("untagged") : language}
									</Select.Item>
								))}
							</Select.Content>
						</Select.Root>
						<IconButton
							size="1"
							variant="soft"
							aria-label={addLabel}
							title={addLabel}
							disabled={!doc.lines.length}
							onClick={() =>
								void add(kind).catch((error) =>
									setError(t("failed", { error: String(error) })),
								)
							}
						>
							+
						</IconButton>
					</Fragment>
				);
			})}
			{error && (
				<Callout.Root color="red" role="alert" style={{ gridColumn: "1 / -1" }}>
					<Callout.Text>{error}</Callout.Text>
				</Callout.Root>
			)}
		</Grid>
	);
}

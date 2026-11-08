import { Dismiss16Regular, Info16Regular } from "@fluentui/react-icons";
import {
	Box,
	Button,
	Callout,
	Checkbox,
	Flex,
	IconButton,
	RadioGroup,
	Text,
	TextField,
} from "@radix-ui/themes";
import type { TrustedJsHostV0 } from "@amll-ttml-tool/plugin-sdk-js";
import { Fragment, useEffect, useState } from "react";
import {
	findWord,
	type LineScope,
	replaceWord,
	resolveScopeLineIds,
	smoothLines,
	splitWord,
	suggestSplitIndices,
} from "./edits";

/** The word a split/replace command targets; set right before its dialog opens. */
export interface WordTarget {
	wordId?: string;
}

interface ViewProps {
	host: TrustedJsHostV0;
	viewId: string;
}

export const css = `.amll-word-tools-splitter{position:relative;display:inline-block;width:25px;margin:0 -7px;z-index:1;align-self:stretch;background:none;border:none;padding:0;font:inherit;color:inherit;cursor:text;appearance:none}
.amll-word-tools-splitter:hover::before,.amll-word-tools-splitter[data-split="true"]::before{content:"";position:absolute;left:50%;top:10%;bottom:10%;width:2px;background-color:var(--accent-6);transform:translateX(-50%);border-radius:1px}
.amll-word-tools-splitter[data-split="true"]::before{background-color:var(--accent-10)}
.amll-word-tools-splitter:hover::after,.amll-word-tools-splitter[data-split="true"]::after{content:"";position:absolute;left:50%;top:100%;margin-top:-4px;transform:translateX(-50%);width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-bottom:5px solid var(--accent-6)}
.amll-word-tools-splitter[data-split="true"]::after{border-bottom-color:var(--accent-10)}
.amll-word-tools-grapheme{display:inline-block;padding:0 1px;font-size:var(--font-size-5);line-height:var(--line-height-5);font-family:var(--code-font-family);user-select:none}`;

const useStoredFlag = (host: TrustedJsHostV0, key: string, fallback: boolean) => {
	const [value, setValue] = useState(fallback);
	useEffect(() => {
		let active = true;
		void host.storage.kv.get(key).then((stored) => {
			if (active && typeof stored === "boolean") setValue(stored);
		});
		return () => {
			active = false;
		};
	}, [host, key]);
	const update = (next: boolean) => {
		setValue(next);
		void host.storage.kv.set(key, next);
	};
	return [value, update] as const;
};

const notifyFailure = (host: TrustedJsHostV0, error: unknown) =>
	host.ui.notify({ level: "error", message: host.i18n.t("failed"), detail: String(error) });

const ApplyToAllOptions = ({
	host,
	label,
	applyToAll,
	setApplyToAll,
	ignoreCase,
	setIgnoreCase,
}: {
	host: TrustedJsHostV0;
	label: string;
	applyToAll: boolean;
	setApplyToAll(value: boolean): void;
	ignoreCase: boolean;
	setIgnoreCase(value: boolean): void;
}) => (
	<Flex direction="column" gap="2">
		<Text as="label" size="2">
			<Flex gap="2" align="center">
				<Checkbox checked={applyToAll} onCheckedChange={(c) => setApplyToAll(c === true)} />
				{label}
			</Flex>
		</Text>
		<Text as="label" size="2">
			<Flex gap="2" align="center" style={{ opacity: applyToAll ? 1 : 0.5 }}>
				<Checkbox
					disabled={!applyToAll}
					checked={ignoreCase}
					onCheckedChange={(c) => setIgnoreCase(c === true)}
				/>
				{host.i18n.t("ignoreCase")}
			</Flex>
		</Text>
	</Flex>
);

export const SplitWordView = ({ host, viewId, target }: ViewProps & { target: WordTarget }) => {
	const word = target.wordId
		? findWord(host.document.readSnapshot(), target.wordId)
		: undefined;
	const text = word?.text ?? "";
	const [splitIndices, setSplitIndices] = useState(new Set<number>());
	const [applyToAll, setApplyToAll] = useStoredFlag(host, "split.applyToAll", false);
	const [ignoreCase, setIgnoreCase] = useStoredFlag(host, "split.ignoreCase", true);
	useEffect(() => {
		let active = true;
		if (word)
			void suggestSplitIndices(host, word)
				.then((indices) => active && setSplitIndices(indices))
				.catch(() => active && setSplitIndices(new Set()));
		return () => {
			active = false;
		};
		// The dialog shows one word per opening.
	}, [host, word?.id]);
	const toggle = (index: number) =>
		setSplitIndices((current) => {
			const next = new Set(current);
			if (!next.delete(index)) next.add(index);
			return next;
		});
	const confirm = () => {
		host.ui.closeView(viewId);
		if (word)
			void splitWord(host, { wordId: word.id, splitIndices, applyToAll, ignoreCase }).catch(
				(error) => notifyFailure(host, error),
			);
	};
	return (
		<>
			<style>{css}</style>
			<Flex direction="column" gap="2">
				<Callout.Root color="blue">
					<Callout.Icon>
						<Info16Regular />
					</Callout.Icon>
					<Callout.Text>{host.i18n.t("splitTip")}</Callout.Text>
				</Callout.Root>
				<Box my="3">
					<Flex
						align="center"
						justify="center"
						style={{
							backgroundColor: "var(--gray-4)",
							borderRadius: "var(--radius-2)",
							padding: "var(--space-4)",
							minHeight: "4em",
							userSelect: "none",
							overflowX: "auto",
							whiteSpace: "nowrap",
						}}
					>
						{Array.from(text).map((grapheme, index) => (
							// biome-ignore lint/suspicious/noArrayIndexKey: graphemes keep their order while the dialog is open
							<Fragment key={`${grapheme}-${index}`}>
								{index > 0 && (
									<button
										type="button"
										className="amll-word-tools-splitter"
										data-split={splitIndices.has(index)}
										onClick={() => toggle(index)}
									/>
								)}
								<span className="amll-word-tools-grapheme">{grapheme}</span>
							</Fragment>
						))}
					</Flex>
				</Box>
				<ApplyToAllOptions
					host={host}
					label={host.i18n.t("splitApplyToAll")}
					applyToAll={applyToAll}
					setApplyToAll={setApplyToAll}
					ignoreCase={ignoreCase}
					setIgnoreCase={setIgnoreCase}
				/>
			</Flex>
			<Flex justify="end" mt="4">
				<Button disabled={!word} onClick={confirm}>
					{host.i18n.t("confirm")}
				</Button>
			</Flex>
		</>
	);
};

export const ReplaceWordView = ({ host, viewId, target }: ViewProps & { target: WordTarget }) => {
	const word = target.wordId
		? findWord(host.document.readSnapshot(), target.wordId)
		: undefined;
	const [text, setText] = useState(word?.text ?? "");
	const [applyToAll, setApplyToAll] = useState(false);
	const [ignoreCase, setIgnoreCase] = useState(true);
	const confirm = () => {
		host.ui.closeView(viewId);
		if (!word) return;
		try {
			replaceWord(host, { wordId: word.id, text, applyToAll, ignoreCase });
		} catch (error) {
			notifyFailure(host, error);
		}
	};
	return (
		<>
			<Text as="p" size="2" mb="4">
				{host.i18n.t("replaceDescription")}
			</Text>
			<Flex direction="column" gap="3">
				<TextField.Root
					value={text}
					onChange={(event) => setText(event.target.value)}
					placeholder={host.i18n.t("replacePlaceholder")}
					onKeyDown={(event) => {
						if (event.key === "Enter") confirm();
					}}
					autoFocus
				/>
				<ApplyToAllOptions
					host={host}
					label={host.i18n.t("replaceApplyToAll")}
					applyToAll={applyToAll}
					setApplyToAll={setApplyToAll}
					ignoreCase={ignoreCase}
					setIgnoreCase={setIgnoreCase}
				/>
			</Flex>
			<Flex gap="3" mt="4" justify="end">
				<Button variant="soft" color="gray" onClick={() => host.ui.closeView(viewId)}>
					{host.i18n.t("cancel")}
				</Button>
				<Button disabled={!word} onClick={confirm}>
					{host.i18n.t("confirm")}
				</Button>
			</Flex>
		</>
	);
};

type ThresholdPreset = "5" | "15" | "30" | "custom";

export const SmoothingView = ({ host, viewId }: ViewProps) => {
	const [selection] = useState(() => host.selection.get());
	const hasSelection = selection.lineIds.length > 0;
	const [scope, setScope] = useState<LineScope>(hasSelection ? "selected" : "all");
	const [customStart, setCustomStart] = useState("1");
	const [customEnd, setCustomEnd] = useState(() =>
		String(host.document.readSnapshot().lines.length),
	);
	const [tipDismissed, setTipDismissed] = useStoredFlag(host, "smoothing.tipDismissed", false);
	const [preset, setPreset] = useState<ThresholdPreset>("15");
	const [customThreshold, setCustomThreshold] = useState("15");
	const [mergeSyllables, setMergeSyllables] = useState(false);
	const parsedCustom = Number.parseFloat(customThreshold);
	const customInvalid =
		preset === "custom" &&
		(Number.isNaN(parsedCustom) || parsedCustom < 0 || parsedCustom > 100);
	const apply = () => {
		if (customInvalid) return;
		const lineIds = resolveScopeLineIds(
			host.document.readSnapshot(),
			selection,
			scope,
			customStart,
			customEnd,
		);
		host.ui.closeView(viewId);
		try {
			smoothLines(host, lineIds, {
				threshold: preset === "custom" ? parsedCustom : Number(preset),
				mergeSyllables,
			});
		} catch (error) {
			notifyFailure(host, error);
		}
	};
	return (
		<>
			<Text as="p" size="2" mb="2" color="gray" style={{ whiteSpace: "pre-line", lineHeight: "2" }}>
				{host.i18n.t("smoothDescription")}
			</Text>
			<Flex direction="column" gap="4">
				{!tipDismissed && (
					<Callout.Root
						color="amber"
						size="1"
						variant="soft"
						style={{ display: "flex", alignItems: "center", paddingRight: "10px" }}
					>
						<Callout.Icon style={{ display: "flex", alignItems: "center" }}>
							<Info16Regular style={{ display: "block" }} />
						</Callout.Icon>
						<Callout.Text size="1" style={{ flex: 1 }}>
							{host.i18n.t("thresholdWarning")}
						</Callout.Text>
						<IconButton
							size="1"
							variant="ghost"
							color="gray"
							onClick={() => setTipDismissed(true)}
							style={{ margin: 0 }}
						>
							<Dismiss16Regular />
						</IconButton>
					</Callout.Root>
				)}
				<Flex direction="column" gap="2">
					<Text size="2" weight="bold">
						{host.i18n.t("thresholdLabel")}
					</Text>
					<RadioGroup.Root value={preset} onValueChange={(v) => setPreset(v as ThresholdPreset)}>
						<Flex direction="column" gap="2">
							<RadioGroup.Item value="5">{host.i18n.t("thresholdLow")}</RadioGroup.Item>
							<RadioGroup.Item value="15">{host.i18n.t("thresholdMedium")}</RadioGroup.Item>
							<RadioGroup.Item value="30">{host.i18n.t("thresholdHigh")}</RadioGroup.Item>
							<RadioGroup.Item value="custom">{host.i18n.t("thresholdCustom")}</RadioGroup.Item>
						</Flex>
					</RadioGroup.Root>
					{preset === "custom" && (
						<Flex align="center" gap="2" ml="4">
							<Text size="2">{host.i18n.t("customThreshold")}</Text>
							<TextField.Root
								style={{ width: "80px" }}
								size="1"
								type="number"
								min="0"
								max="100"
								value={customThreshold}
								onChange={(event) => setCustomThreshold(event.target.value)}
								color={customInvalid ? "red" : undefined}
							>
								<TextField.Slot />
								<TextField.Slot>%</TextField.Slot>
							</TextField.Root>
						</Flex>
					)}
				</Flex>
				<Flex direction="column" gap="1">
					<Text as="label" size="2">
						<Flex gap="2" align="center">
							<Checkbox
								checked={mergeSyllables}
								onCheckedChange={(c) => setMergeSyllables(c === true)}
							/>
							<Text weight="bold">{host.i18n.t("mergeSyllables")}</Text>
						</Flex>
					</Text>
					<Text size="1" color="gray" ml="5">
						{host.i18n.t("mergeSyllablesHint")}
					</Text>
				</Flex>
				<Flex direction="column" gap="2">
					<Text size="2" weight="bold">
						{host.i18n.t("scope")}
					</Text>
					<RadioGroup.Root value={scope} onValueChange={(v) => setScope(v as LineScope)}>
						<RadioGroup.Item value="all">{host.i18n.t("scopeAll")}</RadioGroup.Item>
						<RadioGroup.Item value="selected" disabled={!hasSelection}>
							{host.i18n.t("scopeSelected")}
							{hasSelection && ` (${selection.lineIds.length})`}
						</RadioGroup.Item>
						<RadioGroup.Item value="selected-following" disabled={!hasSelection}>
							{host.i18n.t("scopeSelectedFollowing")}
						</RadioGroup.Item>
						<RadioGroup.Item value="custom">{host.i18n.t("scopeCustom")}</RadioGroup.Item>
					</RadioGroup.Root>
					{scope === "custom" && (
						<Flex align="center" gap="2" ml="4">
							<Text size="2">{host.i18n.t("fromLine")}</Text>
							<TextField.Root
								style={{ width: "60px" }}
								size="1"
								type="number"
								value={customStart}
								onChange={(event) => setCustomStart(event.target.value)}
							/>
							<Text size="2">{host.i18n.t("toLine")}</Text>
							<TextField.Root
								style={{ width: "60px" }}
								size="1"
								type="number"
								value={customEnd}
								onChange={(event) => setCustomEnd(event.target.value)}
							/>
							<Text size="2">{host.i18n.t("line")}</Text>
						</Flex>
					)}
				</Flex>
			</Flex>
			<Flex gap="3" mt="5" justify="end">
				<Button variant="soft" color="gray" onClick={() => host.ui.closeView(viewId)}>
					{host.i18n.t("cancel")}
				</Button>
				<Button disabled={customInvalid} onClick={apply}>
					{host.i18n.t("apply")}
				</Button>
			</Flex>
		</>
	);
};

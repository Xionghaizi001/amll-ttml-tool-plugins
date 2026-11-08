import {
	Add20Regular,
	TranslateRegular,
	Warning48Color,
} from "@fluentui/react-icons";
import {
	Button,
	Dialog,
	Flex,
	IconButton,
	Text,
	TextField,
} from "@radix-ui/themes";
import classNames from "classnames";
import type {
	TrustedJsHostV0,
	TrustedJsWordEditorPropsV0,
} from "@amll-ttml-tool/plugin-sdk-js";
import {
	type ComponentPropsWithoutRef,
	useEffect,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";
import {
	editRuby,
	removeRuby,
	mergeRuby,
	applyRubyToMatching,
	reportErrors,
} from "./edits";
import { styles, css } from "./styles";

const AutoSizeTextField = ({
	value,
	className,
	style,
	placeholder,
	inputRef,
	...rest
}: ComponentPropsWithoutRef<typeof TextField.Root> & {
	inputRef?: React.Ref<HTMLInputElement>;
}) => {
	const valueString =
		value === undefined || value === null ? "" : String(value);
	const mirrorText =
		valueString.length > 0
			? valueString
			: typeof placeholder === "string" && placeholder.length > 0
				? placeholder
				: "    ";
	return (
		<span className={classNames(styles.autoSizeInput, className)} style={style}>
			<span className={styles.autoSizeInputText}>{mirrorText}</span>
			<TextField.Root
				className={styles.autoSizeInputField}
				value={value}
				placeholder={placeholder}
				ref={inputRef}
				{...rest}
			/>
		</span>
	);
};

export const RubyEditor = ({
	word,
	layout,
	host,
	warnedProjects,
}: TrustedJsWordEditorPropsV0 & {
	host: TrustedJsHostV0;
	warnedProjects: Set<string>;
}) => {
	useSyncExternalStore(
		(listener) => {
			const sub = host.i18n.onLocaleChanged(listener);
			return () => sub.dispose();
		},
		() => host.i18n.locale,
		() => host.i18n.locale,
	);
	const rubyWords = word.ruby ?? [];
	const advanced = layout === "advanced";
	const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
	const frame = useRef<number | undefined>(undefined);
	const [warningOpen, setWarningOpen] = useState(false);
	const [busy, setBusy] = useState(false);
	useEffect(
		() => () => {
			if (frame.current !== undefined) cancelAnimationFrame(frame.current);
		},
		[],
	);
	const focus = (index: number, caret?: number) => {
		if (frame.current !== undefined) cancelAnimationFrame(frame.current);
		frame.current = requestAnimationFrame(() => {
			const input = inputRefs.current[index];
			input?.focus();
			if (caret !== undefined) input?.setSelectionRange(caret, caret);
		});
	};
	const addRubyWord = () => {
		const projectId = host.project.getInfo().projectId;
		if (!warnedProjects.has(projectId)) {
			warnedProjects.add(projectId);
			if (
				!host.document
					.readSnapshot()
					.lines.some((line) => line.words.some((w) => w.ruby?.length))
			)
				setWarningOpen(true);
		}
		let nextIndex = 0;
		if (
			editRuby(
				host,
				word.id,
				(w) => {
					nextIndex = w.ruby?.length ?? 0;
					w.ruby ??= [];
					w.ruby.push({
						text: "",
						startTime: w.startTime,
						endTime: w.endTime,
					});
				},
				"Add ruby word",
			)
		)
			focus(nextIndex);
	};
	const updateRubyWord = (index: number, value: string) =>
		editRuby(
			host,
			word.id,
			(w) => {
				if (w.ruby?.[index]) w.ruby[index].text = value;
			},
			"Edit ruby word",
		);
	const removeRubyWord = (index: number) => {
		if (
			editRuby(
				host,
				word.id,
				(w) => removeRuby(w, index),
				"Remove ruby word",
			) &&
			index > 0
		)
			focus(index - 1);
	};
	const mergeRubyWithPrevious = (index: number) => {
		let caret = 0;
		if (
			editRuby(
				host,
				word.id,
				(w) => {
					mergeRuby(w, index);
					caret = w.ruby?.[index - 1]?.text.length ?? 0;
				},
				"Merge ruby words",
			)
		)
			focus(index - 1, caret);
	};
	const applyRubyToAllSameWords = async () => {
		setBusy(true);
		try {
			await reportErrors(host, () => applyRubyToMatching(host, word.id));
		} finally {
			setBusy(false);
		}
	};
	if (!advanced && rubyWords.length === 0) return null;

	return (
		<>
			<style>{css}</style>
			<Dialog.Root open={warningOpen} onOpenChange={setWarningOpen}>
				<Dialog.Content
					style={{
						position: "fixed",
						inset: 0,
						width: "100vw",
						height: "100vh",
						maxWidth: "100vw",
						maxHeight: "100vh",
						borderRadius: 0,
						padding: 0,
						background: "transparent",
					}}
				>
					<Flex
						direction="column"
						align="center"
						justify="center"
						height="100%"
						style={{
							backdropFilter: "blur(10px)",
							background: "rgba(0, 0, 0, 0.35)",
							padding: "var(--space-6)",
						}}
					>
						<Flex
							direction="column"
							align="center"
							justify="center"
							gap="4"
							style={{
								background: "var(--color-panel)",
								borderRadius: "var(--radius-4)",
								padding: "var(--space-6)",
								maxWidth: "720px",
								width: "min(90vw, 720px)",
								boxShadow: "0 24px 48px rgba(0, 0, 0, 0.2)",
							}}
						>
							<Warning48Color />
							<Dialog.Title size="5">
								{host.i18n.t("warningPrefix")}
								<Text as="span" weight="bold">
									{" "}
									{host.i18n.t("ruby")}{" "}
								</Text>
								{host.i18n.t("warningSuffix")}
							</Dialog.Title>
							<Text size="4" align="center">
								{host.i18n.t("warningBody")}
							</Text>
							<Text size="4" align="center">
								{host.i18n.t("warningDetails")}
							</Text>
							<Dialog.Close>
								<Button>{host.i18n.t("understood")}</Button>
							</Dialog.Close>
						</Flex>
					</Flex>
				</Dialog.Content>
			</Dialog.Root>
			<span
				className={classNames(
					styles.rubyEditor,
					advanced && styles.rubyEditorCompact,
				)}
			>
				{advanced && (
					<IconButton
						size="1"
						variant="soft"
						disabled={busy}
						aria-label={host.i18n.t("applyAll")}
						onClick={applyRubyToAllSameWords}
					>
						<TranslateRegular />
					</IconButton>
				)}
				{rubyWords.map((rubyWord, index) => (
					<AutoSizeTextField
						// Ruby entries have no IDs; preserve positional focus while typing.
						key={`${word.id}-ruby-${index}`}
						size="1"
						aria-label={host.i18n.t("rubyInput", { index: index + 1 })}
						inputRef={(el) => {
							inputRefs.current[index] = el;
						}}
						value={rubyWord.text}
						onChange={(evt) => updateRubyWord(index, evt.currentTarget.value)}
						onKeyDown={(evt) => {
							if (evt.key !== "Backspace") return;
							const selectionStart = evt.currentTarget.selectionStart ?? 0;
							const selectionEnd = evt.currentTarget.selectionEnd ?? 0;
							const isAtStart = selectionStart === 0 && selectionEnd === 0;
							if (isAtStart && index > 0) {
								evt.preventDefault();
								mergeRubyWithPrevious(index);
								return;
							}
							if (evt.currentTarget.value !== "") return;
							evt.preventDefault();
							removeRubyWord(index);
						}}
					/>
				))}
				<IconButton
					size="1"
					variant="soft"
					aria-label={host.i18n.t("add")}
					onClick={addRubyWord}
				>
					<Add20Regular />
				</IconButton>
			</span>
		</>
	);
};

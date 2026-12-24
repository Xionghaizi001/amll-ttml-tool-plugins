import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import {
	Badge,
	Box,
	Button,
	Card,
	Flex,
	Heading,
	IconButton,
	Popover,
	Portal,
	Progress,
	Select,
	Switch,
	Text,
	Theme,
} from "@radix-ui/themes";
import type { TrustedJsHostV0 } from "@amll-ttml-tool/plugin-sdk-js";
import {
	canDismiss,
	needsCenter,
	type NotificationEntry,
	type NotificationModel,
	type NotificationMode,
} from "./model";

const Bell = () => (
	<svg
		width="16"
		height="16"
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		strokeWidth="1.6"
		aria-hidden="true"
	>
		<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
	</svg>
);
const colors = {
	info: "blue",
	warning: "amber",
	error: "red",
	success: "green",
} as const;

function labels(host: TrustedJsHostV0) {
	const t = host.i18n.t;
	return {
		title: t("title"),
		sources: t("sources"),
		sourcesDescription: t("sourcesDescription"),
		showSource: t("showSource"),
		applicationDescription: t("applicationDescription"),
		empty: t("empty"),
		clear: t("clear"),
		settings: t("settings"),
		close: t("close"),
		dismiss: t("dismiss"),
		view: t("view"),
		progress: t("progress"),
		actionFailed: t("actionFailed"),
		mode: t("mode"),
		toast: t("toast"),
		center: t("center"),
		saveError: t("saveError"),
		description: t("description"),
	};
}

function NotificationActions({
	item,
	close,
	text,
}: {
	item: NotificationEntry;
	close: () => void;
	text: ReturnType<typeof labels>;
}) {
	const [failed, setFailed] = useState(false);
	return (
		<>
			<Flex gap="2" wrap="wrap" mt="1">
				{item.onClick && (
					<Button size="1" variant="soft" onClick={(event) => {
						close();
						item.onClick?.(event);
					}}>
						{text.view}
					</Button>
				)}
				{item.actions?.slice(0, item.onClick ? 2 : 3).map((action, index) => {
					const run = async () => {
						setFailed(false);
						try {
							await action.run();
						} catch {
							setFailed(true);
						}
					};
					return action.icon ? (
						<IconButton
							key={index}
							size="1"
							variant="soft"
							aria-label={action.label}
							title={action.label}
							onClick={() => void run()}
						>
							<span aria-hidden="true">{action.icon}</span>
						</IconButton>
					) : (
						<Button key={index} size="1" variant="soft" onClick={() => void run()}>
							{action.label}
						</Button>
					);
				})}
			</Flex>
			{failed && <Text size="1" color="red" role="alert">{text.actionFailed}</Text>}
		</>
	);
}

function NotificationPreview({ item, model, source }: {
	item: NotificationEntry;
	model: NotificationModel;
	source: string;
}) {
	const animate = useCallback((node: HTMLDivElement | null) => {
		if (!node) return;
		const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		const hidden = {
			opacity: 0,
			transform: reduced ? "none" : "translateY(calc(-100% - 24px))",
		};
		const visible = { opacity: 1, transform: "none" };
		const animation = node.animate([
			{ ...hidden, easing: "cubic-bezier(.2, .9, .3, 1.14)" },
			{ ...visible, offset: 360 / 4600 },
			{ ...visible, offset: 4360 / 4600, easing: "ease-in" },
			hidden,
		], { duration: 4600, fill: "both" });
		animation.onfinish = () => model.finishPreview(item.id);
		return () => animation.cancel();
	}, [item.id, model]);

	return (
		<Portal>
			<Theme asChild>
				<div ref={animate} role="status" style={{
					position: "fixed", top: 16, right: 16, zIndex: 10000,
					width: "min(360px, calc(100vw - 32px))", pointerEvents: "none",
				}}>
					<Card style={{
						background: "var(--color-panel-translucent)", backdropFilter: "blur(20px)",
						boxShadow: "var(--shadow-4)", overflowWrap: "anywhere",
					}}>
						<Flex gap="2" align="center" mb="1">
							<Badge color={colors[item.level]}><Bell /></Badge>
							<Text size="1" weight="medium" truncate>{source}</Text>
						</Flex>
						<div style={{
							fontSize: "var(--font-size-2)", whiteSpace: "pre-wrap",
							display: "-webkit-box", WebkitBoxOrient: "vertical",
							WebkitLineClamp: 4, overflow: "hidden", maxHeight: "25vh",
						}}>
							{typeof item.content === "function" ? item.content() : item.content}
							{item.detail && <Text as="div" size="1" color="gray">{item.detail}</Text>}
						</div>
						{item.progress !== undefined && (
							<Progress mt="2" value={item.progress * 100} color={colors[item.level]} />
						)}
					</Card>
				</div>
			</Theme>
		</Portal>
	);
}

const prefersReducedMotion = () =>
	typeof window !== "undefined" &&
	window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function EmptyNotificationState({ text }: { text: string }) {
	const animate = useCallback((node: HTMLDivElement | null) => {
		if (!node) return;
		const reduced = prefersReducedMotion();
		const animation = node.animate(
			reduced
				? [{ opacity: 0 }, { opacity: 1 }]
				: [
						{ opacity: 0, transform: "translateY(6px)" },
						{ opacity: 1, transform: "none" },
					],
			{ duration: 220, easing: "ease-out" },
		);
		return () => animation.cancel();
	}, []);
	return (
		<Flex
			direction="column"
			align="center"
			justify="center"
			flexGrow="1"
			py="6"
			style={{ overflow: "hidden" }}
		>
			<Flex ref={animate} direction="column" align="center" gap="2">
				<Bell />
				<Text size="2" color="gray">
					{text}
				</Text>
			</Flex>
		</Flex>
	);
}

function NotificationListItem({
	item,
	source,
	host,
	text,
	close,
	isLast,
	animateEnter,
	exitDelay,
	onDismiss,
	onExitDone,
}: {
	item: NotificationEntry;
	source: string;
	host: TrustedJsHostV0;
	text: ReturnType<typeof labels>;
	close: () => void;
	isLast: boolean;
	animateEnter: boolean;
	exitDelay: number | undefined;
	onDismiss: (id: number) => void;
	onExitDone: (id: number) => void;
}) {
	const wrapperRef = useRef<HTMLDivElement | null>(null);
	const enteredRef = useRef(false);
	const exitingRef = useRef(false);

	useLayoutEffect(() => {
		const node = wrapperRef.current;
		if (!node || !animateEnter || enteredRef.current) return;
		enteredRef.current = true;
		const reduced = prefersReducedMotion();
		const height = node.offsetHeight;
		const marginBottom = isLast ? 0 : 8;
		node.style.overflow = "hidden";
		const animation = node.animate(
			reduced
				? [{ opacity: 0 }, { opacity: 1 }]
				: [
						{
							height: "0px",
							marginBottom: "0px",
							opacity: 0,
							transform: "translateY(-10px) scale(0.97)",
						},
						{
							height: `${height}px`,
							marginBottom: `${marginBottom}px`,
							opacity: 1,
							transform: "none",
						},
					],
			{
				duration: reduced ? 180 : 280,
				easing: reduced ? "ease-out" : "cubic-bezier(0.22, 1, 0.36, 1)",
			},
		);
		animation.onfinish = () => {
			if (!exitingRef.current) node.style.overflow = "";
		};
		return () => {
			animation.cancel();
			if (!exitingRef.current) node.style.overflow = "";
		};
	}, [animateEnter, isLast]);

	useEffect(() => {
		const node = wrapperRef.current;
		if (!node || exitDelay === undefined || exitingRef.current) return;
		exitingRef.current = true;
		const reduced = prefersReducedMotion();
		const height = node.offsetHeight;
		const marginBottom = Number.parseFloat(getComputedStyle(node).marginBottom) || 0;
		node.style.overflow = "hidden";
		node.style.pointerEvents = "none";
		const animation = node.animate(
			reduced
				? [{ opacity: 1 }, { opacity: 0 }]
				: [
						{
							height: `${height}px`,
							marginBottom: `${marginBottom}px`,
							opacity: 1,
							transform: "none",
						},
						{
							height: "0px",
							marginBottom: "0px",
							opacity: 0,
							transform: "translateX(24px) scale(0.96)",
						},
					],
			{
				duration: reduced ? 150 : 220,
				delay: exitDelay,
				easing: reduced ? "ease-in" : "cubic-bezier(0.4, 0, 1, 1)",
				fill: "forwards",
			},
		);
		animation.onfinish = () => onExitDone(item.id);
		return () => animation.cancel();
	}, [exitDelay, item.id, onExitDone]);

	return (
		<div
			ref={wrapperRef}
			style={{
				flexShrink: 0,
				marginBottom: isLast ? 0 : 8,
			}}
		>
			<Card
				style={{
					borderLeft: `3px solid var(--${colors[item.level]}-9)`,
				}}
			>
				<Flex gap="3" justify="between" align="start">
					<Flex
						direction="column"
						gap="1"
						flexGrow="1"
						style={{ minWidth: 0, overflowWrap: "anywhere" }}
					>
						<Flex align="center" gap="2" wrap="wrap">
							<Badge size="1" color={colors[item.level]}>
								{host.i18n.t(`level.${item.level}`)}
							</Badge>
							<Text size="1" color="gray">
								{source}
							</Text>
						</Flex>
						<div
							style={{
								fontSize: "var(--font-size-2)",
								whiteSpace: "pre-wrap",
							}}
						>
							{typeof item.content === "function"
								? item.content()
								: item.content}
						</div>
						{item.detail && (
							<Text
								size="2"
								color="gray"
								style={{ whiteSpace: "pre-wrap" }}
							>
								{item.detail}
							</Text>
						)}
						<Text size="1" color="gray">
							{new Date(item.createdAt).toLocaleString(host.i18n.locale)}
						</Text>
						{item.progress !== undefined && (
							<Flex align="center" gap="2" mt="1">
								<Progress
									value={item.progress * 100}
									color={colors[item.level]}
									aria-label={text.progress}
								/>
								<Text size="1" color="gray">
									{new Intl.NumberFormat(host.i18n.locale, {
										style: "percent",
									}).format(item.progress)}
								</Text>
							</Flex>
						)}
						{(item.onClick || Boolean(item.actions?.length)) && (
							<NotificationActions item={item} close={close} text={text} />
						)}
					</Flex>
					{canDismiss(item) && (
						<IconButton
							size="1"
							variant="ghost"
							color="gray"
							aria-label={text.dismiss}
							disabled={exitDelay !== undefined}
							onClick={() => onDismiss(item.id)}
						>
							×
						</IconButton>
					)}
				</Flex>
			</Card>
		</div>
	);
}

function NotificationList({
	items,
	sourceNames,
	host,
	text,
	close,
	exitingDelays,
	onDismiss,
	onExitDone,
}: {
	items: NotificationEntry[];
	sourceNames: Map<string, string>;
	host: TrustedJsHostV0;
	text: ReturnType<typeof labels>;
	close: () => void;
	exitingDelays: Map<number, number>;
	onDismiss: (id: number) => void;
	onExitDone: (id: number) => void;
}) {
	const initialIdsRef = useRef<Set<number> | null>(null);
	if (initialIdsRef.current === null) {
		initialIdsRef.current = new Set(items.map((item) => item.id));
	}

	return (
		<Flex
			direction="column"
			style={{
				overflowY: items.length ? "auto" : "hidden",
				overflowX: "hidden",
				minHeight: 240,
				maxHeight: "min(420px, 65vh)",
			}}
		>
			{!items.length && <EmptyNotificationState text={text.empty} />}
			{items.map((item, index) => (
				<NotificationListItem
					key={item.id}
					item={item}
					source={sourceNames.get(item.source) ?? item.source}
					host={host}
					text={text}
					close={close}
					isLast={index === items.length - 1}
					animateEnter={!initialIdsRef.current!.has(item.id)}
					exitDelay={exitingDelays.get(item.id)}
					onDismiss={onDismiss}
					onExitDone={onExitDone}
				/>
			))}
		</Flex>
	);
}

export function NotificationCenter({
	model,
	host,
}: {
	model: NotificationModel;
	host: TrustedJsHostV0;
}) {
	const { open, items: history, mode, previewIds } = useSyncExternalStore(
		model.subscribe,
		model.getSnapshot,
	);
	const [exitingDelays, setExitingDelays] = useState<Map<number, number>>(
		() => new Map(),
	);
	const pendingRemovalRef = useRef<Set<number>>(new Set());

	const flushPending = useCallback(() => {
		if (!pendingRemovalRef.current.size) return;
		const ids = Array.from(pendingRemovalRef.current);
		pendingRemovalRef.current.clear();
		setExitingDelays((prev) => (prev.size ? new Map() : prev));
		for (const id of ids) model.remove(id);
	}, [model]);

	useEffect(() => {
		if (!open) flushPending();
	}, [open, flushPending]);

	useEffect(() => flushPending, [flushPending]);

	const handleDismiss = useCallback((id: number) => {
		if (pendingRemovalRef.current.has(id)) return;
		pendingRemovalRef.current.add(id);
		setExitingDelays((prev) => {
			const next = new Map(prev);
			next.set(id, 0);
			return next;
		});
	}, []);

	const handleExitDone = useCallback(
		(id: number) => {
			if (!pendingRemovalRef.current.has(id)) return;
			pendingRemovalRef.current.delete(id);
			setExitingDelays((prev) => {
				if (!prev.has(id)) return prev;
				const next = new Map(prev);
				next.delete(id);
				return next;
			});
			model.remove(id);
		},
		[model],
	);

	const text = labels(host);
	const sourceNames = new Map(
		host.notificationCenter
			.getSources()
			.map((source) => [source.id, source.name]),
	);
	const items = mode === "center" ? history : history.filter(needsCenter);
	const unread = items.filter((item) => !item.read).length;

	const handleClear = useCallback(() => {
		const dismissible = items.filter(
			(item) => canDismiss(item) && !pendingRemovalRef.current.has(item.id),
		);
		if (!dismissible.length) return;
		setExitingDelays((prev) => {
			const next = new Map(prev);
			dismissible.forEach((item, index) => {
				pendingRemovalRef.current.add(item.id);
				next.set(item.id, Math.min(index * 25, 150));
			});
			return next;
		});
	}, [items]);

	const canClear = items.some(
		(item) => canDismiss(item) && !exitingDelays.has(item.id),
	);
	const closePopover = useCallback(() => model.setOpen(false), [model]);

	if (mode === "toast" && !items.length) return null;
	const preview = items.find((item) => item.id === previewIds[0]);
	return (
		<Popover.Root open={open} onOpenChange={model.setOpen}>
			{preview && (
				<NotificationPreview
					key={preview.id}
					item={preview}
					model={model}
					source={sourceNames.get(preview.source) ?? preview.source}
				/>
			)}
			<Popover.Trigger>
				<Button size="1" variant="soft">
					<Bell />
					{text.title}
					{unread > 0 && <Badge size="1">{unread}</Badge>}
				</Button>
			</Popover.Trigger>
			<Popover.Content
				align="end"
				sideOffset={10}
				width="540px"
				style={{ maxWidth: "calc(100vw - 24px)" }}
				aria-label={text.title}
			>
				<Flex direction="column" gap="3">
					<Flex align="center" justify="between" gap="3">
						<Heading size="4">{text.title}</Heading>
						<Flex gap="3" align="center">
							<Button
								size="1"
								variant="ghost"
								color="gray"
								disabled={!canClear}
								onClick={handleClear}
							>
								{text.clear}
							</Button>
							<Button
								size="1"
								variant="ghost"
								onClick={() => {
									model.setOpen(false);
									host.ui.openSettings("builtin.notification-center.settings");
								}}
							>
								{text.settings}
							</Button>
							<Popover.Close>
								<IconButton
									size="1"
									variant="ghost"
									color="gray"
									aria-label={text.close}
								>
									×
								</IconButton>
							</Popover.Close>
						</Flex>
					</Flex>
					<NotificationList
						items={items}
						sourceNames={sourceNames}
						host={host}
						text={text}
						close={closePopover}
						exitingDelays={exitingDelays}
						onDismiss={handleDismiss}
						onExitDone={handleExitDone}
					/>
				</Flex>
			</Popover.Content>
		</Popover.Root>
	);
}

export function NotificationSettings({
	model,
	host,
	signal,
}: {
	model: NotificationModel;
	host: TrustedJsHostV0;
	signal: AbortSignal;
}) {
	const { mode, mutedSources } = useSyncExternalStore(
		model.subscribe,
		model.getSnapshot,
	);
	const [sources, setSources] = useState(() =>
		host.notificationCenter.getSources(),
	);
	useEffect(() => {
		const subscription = host.notificationCenter.onSourcesChanged(() =>
			setSources(host.notificationCenter.getSources()),
		);
		return () => subscription.dispose();
	}, [host]);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const text = labels(host);
	const changeMode = async (value: string) => {
		if (value !== "toast" && value !== "center") return;
		setBusy(true);
		setError("");
		try {
			await host.storage.kv.set("mode", value);
			if (!signal.aborted) model.setMode(value as NotificationMode);
		} catch {
			if (!signal.aborted) setError(text.saveError);
		} finally {
			if (!signal.aborted) setBusy(false);
		}
	};
	const toggleSource = async (id: string, enabled: boolean) => {
		const next = enabled
			? mutedSources.filter((source) => source !== id)
			: [...mutedSources, id];
		setBusy(true);
		setError("");
		try {
			await host.storage.kv.set("mutedSources", next);
			if (!signal.aborted) model.setMutedSources(next);
		} catch {
			if (!signal.aborted) setError(text.saveError);
		} finally {
			if (!signal.aborted) setBusy(false);
		}
	};
	return (
		<Flex direction="column" gap="3">
			<Card size="3">
				<Flex gap="4" align="center" justify="between" wrap="wrap">
					<Flex direction="column" gap="2" style={{ flex: "1 1 240px" }}>
						<Text weight="medium">{text.mode}</Text>
						<Text size="2" color="gray">
							{text.description}
						</Text>
					</Flex>
					<Select.Root
						value={mode}
						disabled={busy}
						onValueChange={(value) => void changeMode(value)}
					>
						<Select.Trigger aria-label={text.mode} />
						<Select.Content>
							<Select.Item value="toast">{text.toast}</Select.Item>
							<Select.Item value="center">{text.center}</Select.Item>
						</Select.Content>
					</Select.Root>
				</Flex>
			</Card>
			<Flex direction="column" gap="3">
				<Heading size="4">{text.sources}</Heading>
				<Text size="2" color="gray">
					{text.sourcesDescription}
				</Text>
				<Box
					style={{
						background: "var(--gray-a3)",
						borderRadius: "var(--radius-3)",
						overflow: "hidden",
					}}
				>
					{sources.map((source, index) => (
						<Flex
							key={source.id}
							align="center"
							style={{
								borderTop: index ? "1px solid var(--gray-a5)" : undefined,
							}}
						>
							<Flex
								direction="column"
								gap="1"
								style={{
									flex: 1,
									minWidth: 0,
									padding: "16px 20px",
									overflowWrap: "anywhere",
								}}
							>
								<Text size="2" weight="medium">
									{source.name}
								</Text>
								{source.id === "$app" && (
									<Text size="2" color="gray">
										{text.applicationDescription}
									</Text>
								)}
							</Flex>
							<Flex
								align="center"
								px="4"
								style={{
									borderLeft: "1px solid var(--gray-a6)",
									flexShrink: 0,
								}}
							>
								<Switch
									aria-label={`${text.showSource} · ${source.name}`}
									checked={!mutedSources.includes(source.id)}
									disabled={busy}
									onCheckedChange={(enabled) =>
										void toggleSource(source.id, enabled)
									}
								/>
							</Flex>
						</Flex>
					))}
				</Box>
			</Flex>
			{error && (
				<Text color="red" role="alert">
					{error}
				</Text>
			)}
		</Flex>
	);
}

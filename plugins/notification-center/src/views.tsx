import { useEffect, useState, useSyncExternalStore } from "react";
import {
	Badge,
	Box,
	Button,
	Card,
	Flex,
	Heading,
	IconButton,
	Popover,
	Select,
	Switch,
	Text,
} from "@radix-ui/themes";
import type { TrustedJsHostV0 } from "@amll-ttml-tool/plugin-sdk-js";
import type { NotificationModel, NotificationMode } from "./model";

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
	warning: "yellow",
	error: "red",
	success: "green",
} as const;

function labels(host: TrustedJsHostV0) {
	const zh = host.i18n.locale.startsWith("zh");
	return zh
		? {
				title: "通知中心",
				sources: "受管来源", sourcesDescription: "关闭来源后，该来源的通知在弹出式和通知中心中均不展示。", showSource: "展示此来源的通知", applicationDescription: "应用本身发送的通知",
				empty: "暂无通知",
				clear: "全部清除",
				settings: "通知设置",
				close: "关闭",
				dismiss: "忽略",
				view: "查看",
				mode: "通知显示方式",
				toast: "弹出式通知（默认）",
				center: "通知中心",
				saveError: "保存通知设置失败，请重试。",
				description:
					"默认使用一次性弹出通知，也可改为仅收纳到通知中心。通知记录在本次会话内保留，最多 100 条。",
		  }
		: {
				title: "Notifications",
				sources: "Managed sources", sourcesDescription: "Disabled sources are hidden from both popups and the notification center.", showSource: "Show notifications from this source", applicationDescription: "Notifications sent by the application",
				empty: "No notifications",
				clear: "Clear all",
				settings: "Notification settings",
				close: "Close",
				dismiss: "Dismiss",
				view: "View",
				mode: "Notification display",
				toast: "Popups (default)",
				center: "Notification center",
				saveError: "Could not save notification settings. Please retry.",
				description:
					"Show one-time popups or collect notifications in the notification center. Keeps up to 100 notifications for this session.",
		  };
}

export function NotificationCenter({
	model,
	host,
}: {
	model: NotificationModel;
	host: TrustedJsHostV0;
}) {
	const { open, items, mode } = useSyncExternalStore(
		model.subscribe,
		model.getSnapshot
	);
	const text = labels(host);
	const unread = items.filter((item) => !item.read).length;
	if (mode === "toast") return null;
	return (
		<Popover.Root open={open} onOpenChange={model.setOpen}>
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
								disabled={!items.length}
								onClick={model.clear}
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
					<Flex
						direction="column"
						gap="2"
						style={{
							overflowY: "auto",
							minHeight: 240,
							maxHeight: "min(420px, 65vh)",
						}}
					>
						{!items.length && (
							<Flex
								direction="column"
								align="center"
								justify="center"
								gap="2"
								flexGrow="1"
								py="6"
							>
								<Bell />
								<Text size="2" color="gray">
									{text.empty}
								</Text>
							</Flex>
						)}
						{items.map((item) => (
							<Card
								key={item.id}
								style={{
									flexShrink: 0,
									borderLeft: `3px solid var(--${colors[item.level]}-9)`,
								}}
							>
								<Flex gap="3" justify="between" align="start">
									<Flex
										direction="column"
										gap="1"
										style={{ minWidth: 0, overflowWrap: "anywhere" }}
									>
										{item.source && (
											<Text size="1" color="gray">
												{item.source}
											</Text>
										)}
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
											{new Date(item.createdAt).toLocaleString(
												host.i18n.locale
											)}
										</Text>
										{item.onClick && (
											<Button
												size="1"
												variant="soft"
												onClick={(event) => {
													model.setOpen(false);
													item.onClick?.(event);
												}}
											>
												{text.view}
											</Button>
										)}
									</Flex>
									<IconButton
										size="1"
										variant="ghost"
										color="gray"
										aria-label={text.dismiss}
										onClick={() => model.remove(item.id)}
									>
										×
									</IconButton>
								</Flex>
							</Card>
						))}
					</Flex>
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
	const { mode, mutedSources } = useSyncExternalStore(model.subscribe, model.getSnapshot);
	const [sources, setSources] = useState(() => host.notificationCenter.getSources());
	useEffect(() => {
		const subscription = host.notificationCenter.onSourcesChanged(() => setSources(host.notificationCenter.getSources()));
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
		const next = enabled ? mutedSources.filter((source) => source !== id) : [...mutedSources, id];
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
				<Text size="2" color="gray">{text.sourcesDescription}</Text>
				<Box style={{ background: "var(--gray-a3)", borderRadius: "var(--radius-3)", overflow: "hidden" }}>
					{sources.map((source, index) => (
						<Flex key={source.id} align="center" style={{ borderTop: index ? "1px solid var(--gray-a5)" : undefined }}>
							<Flex direction="column" gap="1" style={{ flex: 1, minWidth: 0, padding: "16px 20px", overflowWrap: "anywhere" }}>
								<Text size="2" weight="medium">{source.name}</Text>
								<Text size="2" color="gray">{source.id === "$app" ? text.applicationDescription : source.id}</Text>
							</Flex>
							<Flex align="center" px="4" style={{ borderLeft: "1px solid var(--gray-a6)", flexShrink: 0 }}>
								<Switch aria-label={`${text.showSource} · ${source.name}`} checked={!mutedSources.includes(source.id)} disabled={busy} onCheckedChange={(enabled) => void toggleSource(source.id, enabled)} />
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

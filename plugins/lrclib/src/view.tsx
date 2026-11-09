import {
	CheckmarkCircle24Regular,
	Dismiss24Regular,
	DocumentDismiss24Regular,
	ErrorCircle24Regular,
	Eye24Regular,
	QuestionCircle24Regular,
	Search16Regular,
	Search24Regular,
	Timer24Regular,
} from "@fluentui/react-icons";
import {
	Badge,
	Box,
	Button,
	Card,
	Checkbox,
	Dialog,
	Flex,
	IconButton,
	ScrollArea,
	Separator,
	Skeleton,
	Spinner,
	Text,
	TextArea,
	TextField,
} from "@radix-ui/themes";
import { useEffect, useRef, useState } from "react";
import type { TrustedJsHostV0 } from "@amll-ttml-tool/plugin-sdk-js";
import { searchTracks } from "./client";
import { importTrack } from "./import";
import type { LrcLibTrack } from "./types";
import { css, styles } from "./styles";

const formatDuration = (seconds: number) => {
	const m = Math.floor(seconds / 60);
	const s = Math.floor(seconds % 60);
	return `${m}:${s.toString().padStart(2, "0")}`;
};

export const ImportView = ({
	host,
	signal,
}: {
	host: TrustedJsHostV0;
	signal: AbortSignal;
}) => {
	const t = (key: string, _fallback?: string) => host.i18n.t(key);
	const mounted = useRef(false);
	const busy = useRef(false);
	const [importing, setImporting] = useState(false);
	useEffect(() => {
		mounted.current = true;
		return () => {
			mounted.current = false;
		};
	}, []);
	const active = () => mounted.current && !signal.aborted;

	const [query, setQuery] = useState("");
	const [results, setResults] = useState<LrcLibTrack[]>([]);
	const [loading, setLoading] = useState(false);

	const [hasSearched, setHasSearched] = useState(false);

	const [previewTrack, setPreviewTrack] = useState<LrcLibTrack | null>(null);

	const [autoSegment, setAutoSegment] = useState(false);
	const [extractBg, setExtractBg] = useState(false);

	const handleSearch = async () => {
		if (!query.trim() || busy.current) return;
		busy.current = true;
		setLoading(true);
		setHasSearched(true);
		setResults([]);
		try {
			const data = await searchTracks(host, query);
			if (active()) setResults(data);
		} catch {
			if (active())
				host.ui.notify({ level: "error", message: t("lrclib.searchError") });
		} finally {
			busy.current = false;
			if (active()) setLoading(false);
		}
	};
	const onKeyDown = (e: React.KeyboardEvent) => {
		if (e.key === "Enter" && !e.nativeEvent.isComposing) void handleSearch();
	};
	const onTriggerImport = async (track: LrcLibTrack) => {
		if (busy.current) return;
		busy.current = true;
		setImporting(true);
		try {
			if (
				await importTrack(
					host,
					track,
					{ extractBackground: extractBg, autoSegment },
					signal,
				)
			) {
				if (active()) host.ui.closeView("builtin.lrclib.dialog");
			}
		} catch {
			if (active())
				host.ui.notify({ level: "error", message: t("lrclib.importError") });
		} finally {
			busy.current = false;
			if (active()) setImporting(false);
		}
	};

	return (
		<>
			<style>{css}</style>
			<div className={styles.dialogContent}>
				<Flex gap="3" mb="4">
					<TextField.Root
						className={styles.searchBar}
						placeholder={t("lrclib.placeholder", "歌名 歌手...")}
						value={query}
						onChange={(e) => setQuery(e.target.value)}
						onKeyDown={onKeyDown}
					>
						<TextField.Slot>
							<Search16Regular />
						</TextField.Slot>
					</TextField.Root>
					<Button onClick={handleSearch} disabled={loading}>
						{loading ? <Spinner /> : t("common.search", "搜索")}
					</Button>
				</Flex>

				<ScrollArea
					type="auto"
					scrollbars="vertical"
					className={styles.scrollArea}
				>
					<Flex direction="column" gap="2" className={styles.resultList}>
						{loading
							? Array.from({ length: 5 }).map((_, i) => (
									// biome-ignore lint/suspicious/noArrayIndexKey: 不会变
									<Card key={i}>
										<Flex justify="between" align="center" gap="4">
											<Flex direction="column" gap="1" style={{ flex: 1 }}>
												<Box className={styles.skeletonTitleBox}>
													<Skeleton loading={true}>
														<Text size="3" weight="bold">
															Song Title
														</Text>
													</Skeleton>
												</Box>

												<Flex align="center" gap="2">
													<Skeleton loading={true}>
														<Flex align="center" gap="1">
															<Timer24Regular className={styles.smallIcon} />
															<Text size="1">04:00</Text>
														</Flex>
													</Skeleton>

													<Skeleton loading={true}>
														<Badge size="1">Synced Lyric</Badge>
													</Skeleton>
												</Flex>

												<Box className={styles.skeletonArtistBox}>
													<Skeleton loading={true}>
														<Text size="1">Album</Text>
													</Skeleton>
												</Box>
											</Flex>

											<Box pr="2">
												<Skeleton loading={true}>
													<IconButton variant="ghost">
														<Eye24Regular />
													</IconButton>
												</Skeleton>
											</Box>
										</Flex>
									</Card>
								))
							: results.map((track) => (
									<Card
										key={track.id}
										className={styles.resultCard}
										onClick={() => setPreviewTrack(track)}
										role="button"
										tabIndex={0}
										onKeyDown={(e) => {
											if (e.key === "Enter" || e.key === " ") {
												e.preventDefault();
												setPreviewTrack(track);
											}
										}}
									>
										<Flex justify="between" align="center" gap="4">
											<Flex
												direction="column"
												gap="1"
												style={{ flex: 1, minWidth: 0 }}
											>
												<Text size="3" weight="bold" truncate>
													{track.name}
												</Text>

												<Flex align="center" gap="2">
													<Flex align="center" gap="1">
														<Timer24Regular className={styles.smallIcon} />
														<Text size="1" color="gray">
															{formatDuration(track.duration)}
														</Text>
													</Flex>

													{track.syncedLyrics ? (
														<Badge color="green" size="1">
															<CheckmarkCircle24Regular
																className={styles.badgeIcon}
															/>
															{t("lrclib.synced", "有时间轴")}
														</Badge>
													) : (
														<Badge color="gray" size="1">
															<ErrorCircle24Regular
																className={styles.badgeIcon}
															/>
															{t("lrclib.unsynced", "无时间轴")}
														</Badge>
													)}
												</Flex>

												<Text size="1" color="gray" truncate>
													{track.artistName} - {track.albumName}
												</Text>
											</Flex>
										</Flex>
									</Card>
								))}

						{!loading && results.length === 0 && (
							<Flex className={styles.emptyState}>
								{hasSearched ? (
									<>
										<QuestionCircle24Regular
											className={styles.emptyStateIcon}
										/>
										<Text>
											{t("lrclib.notFound", "未找到相关结果，请尝试更换关键词")}
										</Text>
									</>
								) : (
									<>
										<Search24Regular className={styles.emptyStateIcon} />
										<Text>{t("lrclib.noResult", "输入关键词开始搜索")}</Text>
									</>
								)}
							</Flex>
						)}
					</Flex>
				</ScrollArea>

				<Flex justify="end" mt="4">
					
						<Button variant="soft" color="gray" onClick={() => host.ui.closeView("builtin.lrclib.dialog")}>
							{t("common.close", "关闭")}
						</Button>
					
				</Flex>
			</div>

			<Dialog.Root
				open={!!previewTrack}
				onOpenChange={(open) => !open && setPreviewTrack(null)}
			>
				<Dialog.Content
					className={styles.previewDialogContent}
					data-amll-modal-size="large"
				>
					<Flex justify="between" align="center" mb="2">
						<Dialog.Title style={{ marginBottom: 0 }}>
							{previewTrack?.name}
						</Dialog.Title>
						<Dialog.Close>
							<IconButton
								variant="ghost"
								color="gray"
								aria-label={t("common.close")}
							>
								<Dismiss24Regular />
							</IconButton>
						</Dialog.Close>
					</Flex>

					<Dialog.Description size="2" mb="4" color="gray">
						{previewTrack?.artistName} - {previewTrack?.albumName}
					</Dialog.Description>

					<Separator size="4" mb="4" />

					<Box className={styles.previewContainer}>
						{previewTrack?.syncedLyrics || previewTrack?.plainLyrics ? (
							<TextArea
								variant="soft"
								className={styles.previewTextArea}
								value={
									previewTrack.syncedLyrics || previewTrack.plainLyrics || ""
								}
								readOnly
							/>
						) : (
							<Flex className={styles.previewEmptyState}>
								<DocumentDismiss24Regular className={styles.emptyStateIcon} />
								<Text>{t("lrclib.noLyrics", "该歌曲暂无歌词内容")}</Text>
							</Flex>
						)}
					</Box>

					<Flex justify="end" gap="3" mt="4" align="center">
						<Text as="label" size="2">
							<Flex gap="2" align="center">
								<Checkbox
									checked={extractBg}
									onCheckedChange={(c) => setExtractBg(!!c)}
								/>
								{t("lrclib.extractBg", "提取括号内容为背景人声")}
							</Flex>
						</Text>

						<Text as="label" size="2">
							<Flex gap="2" align="center">
								<Checkbox
									checked={autoSegment}
									onCheckedChange={(c) => setAutoSegment(!!c)}
								/>
								{t("lrclib.autoSegment", "自动分词")}
							</Flex>
						</Text>

						<Dialog.Close>
							<Button variant="soft" color="gray">
								{t("common.cancel", "取消")}
							</Button>
						</Dialog.Close>
						<Button
							disabled={
								importing ||
								!(previewTrack?.syncedLyrics || previewTrack?.plainLyrics)
							}
							onClick={() => previewTrack && onTriggerImport(previewTrack)}
						>
							{t("lrclib.import", "导入歌词")}
						</Button>
					</Flex>
				</Dialog.Content>
			</Dialog.Root>
		</>
	);
};

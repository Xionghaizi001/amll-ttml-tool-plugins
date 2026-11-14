import {
	Badge,
	Box,
	Button,
	Card,
	Flex,
	Heading,
	Checkbox,
	Text,
} from "@radix-ui/themes";
import {
	ArrowRight16Regular,
	ArrowLeft16Regular,
	ArrowDownload16Regular,
	BookOpen24Regular,
	GlobeSearch20Regular,
	Info16Regular,
} from "@fluentui/react-icons";
import {
	AppleMusicIcon,
	NeteaseIcon,
	QQMusicIcon,
	SpotifyIcon,
} from "./PlatformIcons";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { TrustedJsHostV0 } from "@amll-ttml-tool/plugin-sdk-js";
import { platforms } from "./api";
import type { MetadataService } from "./providers";
import guide from "../docs/development-guide.html?raw";
import markdown from "../docs/development-guide.md?raw";

export function DevelopmentGuide({
	host,
	onBack,
}: {
	host: TrustedJsHostV0;
	onBack: () => void;
}) {
	return (
		<div className="amll-metadata-settings">
			<Flex align="center" justify="between" gap="3" wrap="wrap">
				<Button variant="ghost" onClick={onBack}>
					<ArrowLeft16Regular />
					{host.i18n.t("providers.back")}
				</Button>
				<Button asChild variant="soft">
					<a
						download="metadata-development-guide.md"
						href={`data:text/markdown;charset=utf-8,${encodeURIComponent(markdown)}`}
					>
						<ArrowDownload16Regular />
						{host.i18n.t("providers.exportMarkdown")}
					</a>
				</Button>
			</Flex>
			{/* Generated from bundled Markdown; the build renderer escapes all source HTML. */}
			<article
				className="amll-metadata-doc"
				dangerouslySetInnerHTML={{ __html: guide }}
			/>
		</div>
	);
}

export function Settings({
	host,
	service,
}: {
	host: TrustedJsHostV0;
	service: MetadataService;
}) {
	useSyncExternalStore(
		service.subscribe,
		service.getVersion,
		service.getVersion,
	);
	useSyncExternalStore(
		(listener) => {
			const subscription = host.i18n.onLocaleChanged(listener);
			return () => subscription.dispose();
		},
		() => host.i18n.locale,
		() => host.i18n.locale,
	);
	const [saving, setSaving] = useState(false);
	const [page, setPage] = useState<"settings" | "docs">("settings");
	const pageRef = useRef<HTMLDivElement>(null);
	const firstRender = useRef(true);
	useEffect(() => {
		if (firstRender.current) {
			firstRender.current = false;
			return;
		}
		pageRef.current?.focus();
		pageRef.current?.scrollIntoView({ block: "start" });
	}, [page]);
	const activeCount = platforms.filter(
		(platform) => service.selected(platform).length > 0,
	).length;
	const availableCount = new Set(
		platforms.flatMap((platform) =>
			service.list(platform).map((provider) => provider.id),
		),
	).size;
	const icons = {
		ncmMusicId: NeteaseIcon,
		qqMusicId: QQMusicIcon,
		spotifyId: SpotifyIcon,
		appleMusicId: AppleMusicIcon,
	};
	return (
		<div
			ref={pageRef}
			tabIndex={-1}
			className="amll-metadata-settings-page"
			aria-label={host.i18n.t(
				page === "docs" ? "providers.docs" : "providers.title",
			)}
		>
			<style>{settingsCss}</style>
			{page === "docs" ? (
				<DevelopmentGuide host={host} onBack={() => setPage("settings")} />
			) : (
				<div className="amll-metadata-settings">
					<header className="amll-metadata-settings-header">
						<div className="amll-metadata-settings-mark" aria-hidden="true">
							<GlobeSearch20Regular />
						</div>
						<Box style={{ flex: 1 }}>
							<Text as="div" size="2" color="gray" mb="2">
								{host.i18n.t("metadataDialog.title")}
							</Text>
							<Heading size="7" mb="3">
								{host.i18n.t("providers.title")}
							</Heading>
							<Text as="p" color="gray" size="2" style={{ lineHeight: 1.8 }}>
								{host.i18n.t("providers.intro")}
							</Text>
						</Box>
					</header>
					<section aria-labelledby="metadata-platforms-title">
						<Flex align="center" justify="between" gap="3" mb="4" wrap="wrap">
							<Heading id="metadata-platforms-title" size="4">
								{host.i18n.t("providers.platforms")}
							</Heading>
							<Badge
								variant="soft"
								color={activeCount ? "green" : "gray"}
								size="2"
							>
								{host.i18n.t("providers.activeCount", { count: activeCount })}
							</Badge>
						</Flex>
						<div className="amll-metadata-platform-grid">
							{platforms.map((platform) => {
								const Icon = icons[platform];
								const providers = service.list(platform);
								const selected = service.selected(platform).length > 0;
								const selectionIds = service.selectionIds(platform);
								const unavailable = selectionIds.length > 0 && !selected;
								return (
									<Card
										key={platform}
										size="3"
										className="amll-metadata-platform-card"
										data-enabled={!!selected}
									>
										<Flex align="center" gap="3" mb="5">
											<div
												className="amll-metadata-platform-icon"
												aria-hidden="true"
											>
												<Icon width="28" height="28" />
											</div>
											<Box style={{ flex: 1, minWidth: 0 }}>
												<Heading as="h3" size="3" id={`metadata-${platform}`}>
													{host.i18n.t(
														`metadataDialog.builtinOptions.${platform}`,
													)}
												</Heading>
												<Text as="div" size="1" color="gray" mt="1">
													{host.i18n.t("providers.sourceCount", {
														count: providers.length,
													})}
												</Text>
											</Box>
											<Badge
												color={
													selected ? "green" : unavailable ? "orange" : "gray"
												}
												variant="soft"
											>
												{host.i18n.t(
													selected
														? "providers.enabled"
														: unavailable
															? "providers.missing"
															: "providers.disabled",
												)}
											</Badge>
										</Flex>
										<Text
											as="div"
											size="2"
											weight="medium"
											mb="2"
											id={`metadata-source-${platform}`}
										>
											{host.i18n.t("providers.sourceLabel")}
										</Text>
										<Flex
											direction="column"
											gap="2"
											role="group"
											aria-labelledby={`metadata-${platform} metadata-source-${platform}`}
										>
											{[
												...providers.map((provider) => ({
													id: provider.id,
													title: provider.title,
													available: true,
												})),
												...selectionIds
													.filter(
														(id) =>
															!providers.some((provider) => provider.id === id),
													)
													.map((id) => ({
														id,
														title: host.i18n.t("providers.unavailable"),
														available: false,
													})),
											].map((provider) => (
												<Text
													as="label"
													size="2"
													key={provider.id}
													className="amll-metadata-source-choice"
													color={provider.available ? undefined : "orange"}
												>
													<Checkbox
														checked={selectionIds.includes(provider.id)}
														disabled={saving}
														onCheckedChange={async (checked) => {
															setSaving(true);
															try {
																await service.select(
																	platform,
																	checked === true
																		? [...selectionIds, provider.id]
																		: selectionIds.filter(
																				(id) => id !== provider.id,
																			),
																);
															} catch (error) {
																if (service.isActive())
																	host.ui.notify({
																		level: "warning",
																		message: host.i18n.t(
																			"providers.saveFailed",
																		),
																		detail: String(error),
																	});
															} finally {
																setSaving(false);
															}
														}}
													/>
													<span>
														{provider.title}
														<Text
															as="span"
															size="1"
															color="gray"
															style={{
																display: "block",
																overflowWrap: "anywhere",
															}}
														>
															{provider.id}
														</Text>
													</span>
												</Text>
											))}
											{!providers.length && !selectionIds.length && (
												<Text size="2" color="gray">
													{host.i18n.t("providers.noSources")}
												</Text>
											)}
										</Flex>
										<Text
											as="p"
											size="1"
											color="gray"
											mt="3"
											style={{ lineHeight: 1.7 }}
										>
											{host.i18n.t(
												selected
													? "providers.enabledHint"
													: unavailable
														? "providers.missingHint"
														: "providers.disabledHint",
											)}
										</Text>
									</Card>
								);
							})}
						</div>
						{availableCount === 0 && (
							<Flex
								gap="2"
								align="start"
								mt="4"
								className="amll-metadata-provider-note"
							>
								<Info16Regular
									aria-hidden="true"
									style={{ flexShrink: 0, marginTop: 3 }}
								/>
								<Text size="2">{host.i18n.t("providers.emptyHint")}</Text>
							</Flex>
						)}
					</section>
					<section
						className="amll-metadata-developer-card"
						aria-labelledby="metadata-developer-title"
					>
						<div className="amll-metadata-developer-icon" aria-hidden="true">
							<BookOpen24Regular />
						</div>
						<Box style={{ flex: 1, minWidth: 180 }}>
							<Heading id="metadata-developer-title" size="4" mb="2">
								{host.i18n.t("providers.developerTitle")}
							</Heading>
							<Text as="p" size="2" color="gray" style={{ lineHeight: 1.8 }}>
								{host.i18n.t("providers.developerDescription")}
							</Text>
						</Box>
						<Button variant="soft" onClick={() => setPage("docs")}>
							{host.i18n.t("providers.docs")}
							<ArrowRight16Regular />
						</Button>
					</section>
					<Text
						as="p"
						size="1"
						color="gray"
						className="amll-metadata-settings-footnote"
					>
						{host.i18n.t("providers.footer")}
					</Text>
				</div>
			)}
		</div>
	);
}

const settingsCss = `
.amll-metadata-settings-page { min-width: 0; outline: none; }
.amll-metadata-doc { min-width: 0; color: var(--gray-12); font-size: 14px; line-height: 1.85; overflow-wrap: anywhere; }
.amll-metadata-doc h1 { font-size: clamp(24px, 3vw, 32px); line-height: 1.35; margin: 0 0 24px; letter-spacing: -.025em; }
.amll-metadata-doc h2 { margin: 40px 0 16px; padding-bottom: 10px; border-bottom: 1px solid var(--gray-a5); font-size: 21px; }
.amll-metadata-doc p { margin: 14px 0; }
.amll-metadata-doc code { font-family: var(--code-font-family, monospace); font-size: .9em; border-radius: 4px; background: var(--gray-a3); padding: 2px 5px; }
.amll-metadata-doc pre { overflow-x: auto; padding: 20px; border: 1px solid var(--gray-a5); border-radius: var(--radius-3); background: var(--gray-a2); line-height: 1.65; }
.amll-metadata-doc pre code { padding: 0; background: none; }
.amll-metadata-doc-table { overflow-x: auto; margin: 20px 0; border: 1px solid var(--gray-a5); border-radius: var(--radius-3); }
.amll-metadata-doc table { width: 100%; border-collapse: collapse; text-align: left; }
.amll-metadata-doc th, .amll-metadata-doc td { padding: 12px 16px; border-bottom: 1px solid var(--gray-a4); vertical-align: top; }
.amll-metadata-doc th { background: var(--gray-a3); font-weight: 600; }
.amll-metadata-doc tbody tr:last-child td { border-bottom: 0; }

.amll-metadata-settings { box-sizing: border-box; max-width: 1000px; margin: 0 auto; padding: clamp(20px, 4vw, 40px); display: flex; flex-direction: column; gap: 32px; }
.amll-metadata-settings-header { display: flex; align-items: flex-start; gap: 20px; padding-bottom: 28px; border-bottom: 1px solid var(--gray-a5); }
.amll-metadata-settings-mark { width: 52px; height: 52px; flex-shrink: 0; display: grid; place-items: center; border-radius: var(--radius-4); color: var(--accent-11); background: var(--accent-a3); border: 1px solid var(--accent-a4); }
.amll-metadata-settings-mark svg { width: 28px; height: 28px; }
.amll-metadata-platform-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr)); gap: 16px; }
.amll-metadata-platform-card { min-width: 0; }
.amll-metadata-platform-card[data-enabled="true"] { box-shadow: inset 0 0 0 1px var(--accent-a7); }
.amll-metadata-platform-icon { width: 48px; height: 48px; display: grid; place-items: center; border-radius: var(--radius-3); background: var(--gray-a3); flex-shrink: 0; }
.amll-metadata-source-choice { display: flex; align-items: center; gap: 12px; padding: 10px 12px; border: 1px solid var(--gray-a5); border-radius: var(--radius-3); cursor: pointer; }
.amll-metadata-source-choice:has([data-state="checked"]) { background: var(--accent-a2); border-color: var(--accent-a6); }
.amll-metadata-source-choice > span { min-width: 0; }
.amll-metadata-provider-note { padding: 14px 16px; background: var(--gray-a2); border-radius: var(--radius-3); color: var(--gray-11); line-height: 1.7; }
.amll-metadata-developer-card { display: flex; align-items: center; flex-wrap: wrap; gap: 20px; padding: 24px; border: 1px solid var(--accent-a5); border-radius: var(--radius-4); background: var(--accent-a2); }
.amll-metadata-developer-icon { color: var(--accent-11); }
.amll-metadata-settings-footnote { text-align: center; line-height: 1.8; }
`;

import {
	ArrowLeft16Regular,
	ArrowResetRegular,
	Dismiss16Regular,
	ErrorCircle16Regular,
	Info16Regular,
	Timer16Regular,
} from "@fluentui/react-icons";
import {
	Box,
	Button,
	Callout,
	Card,
	Checkbox,
	Flex,
	IconButton,
	Text,
	Tooltip,
} from "@radix-ui/themes";
import { type FC, useId, useEffect, useState } from "react";
import { Kbd } from "@radix-ui/themes";
import type { MetronomeModel } from "./model";

function formatCalculationTime(timeMs: number): string {
	if (timeMs < 1000) {
		return `${Math.round(timeMs)} ms`;
	}
	return `${(timeMs / 1000).toFixed(2)} s`;
}

export const BpmPanel: FC<{ model: MetronomeModel }> = ({ model }) => {
	const [, render] = useState(0);
	useEffect(() => model.subscribe(() => render((n) => n + 1)), [model]);
	const t = (key: string, _fallback?: string) => model.host.i18n.t(key);
	const followRateCheckboxId = useId(),
		showBeatLinesCheckboxId = useId();
	const state = model.host.bpm.getState();
	const bpmState =
		state.status === "completed"
			? { ...state, result: state, calculationTime: state.calculationTimeMs }
			: state;
	const audio = model.host.audio.getState();
	const currentBpm =
		state.status === "completed"
			? Math.round(
					state.bpm *
						state.scale *
						(state.followPlaybackRate ? audio.playbackRate : 1),
				)
			: null;
	const followPlaybackRate = state.followPlaybackRate;
	const setFollowPlaybackRate = model.host.bpm.setFollowPlaybackRate;
	const showBeatLines = state.showBeatLines,
		setShowBeatLines = model.host.bpm.setShowBeatLines;
	const halveBpm = () => model.host.bpm.setScale(state.scale / 2);
	const doubleBpm = () => model.host.bpm.setScale(state.scale * 2);
	const isAdjusted = state.scale !== 1;
	const audioLoaded = audio.loaded;
	const isKeyTapMode = model.mode === "key",
		isSpectrogramTapMode = model.mode === "spectrogram";
	const tapTimes = model.taps,
		isHighlighted = model.highlighted;
	const setTapMode = model.setMode,
		triggerTap = model.host.bpm.tap,
		resetTapTimes = model.clearTaps;
	const handleResetBpm = model.reset;
	const hasSeenTapWindowTip = model.tipSeen,
		setHasSeenTapWindowTip = model.setTipSeen;

	let bpmValueText = "--";
	let durationText = "--";

	if (bpmState.status === "completed") {
		bpmValueText = `${currentBpm ?? Math.round(bpmState.result.bpm)}`;
		durationText = formatCalculationTime(bpmState.calculationTime);
	} else if (bpmState.status === "analyzing") {
		bpmValueText = t("sidebar.bpm.analyzing", "正在分析");
	}

	const isAnalyzing = bpmState.status === "analyzing";
	const isCompleted = bpmState.status === "completed";
	const isModified =
		isAdjusted ||
		tapTimes.length > 0 ||
		(isCompleted && bpmState.calculationTime === 0);

	return (
		<Box p="4">
			<Flex direction="column" gap="4">
				<Flex
					direction="column"
					align="center"
					gap="1"
					style={{ position: "relative", width: "100%" }}
				>
					<Text size="1" color="gray" weight="medium">
						BPM
					</Text>

					<Flex
						align="center"
						justify="center"
						gap="5"
						style={{ width: "100%" }}
					>
						<Tooltip content={t("sidebar.bpm.halve", "减半 BPM")}>
							<Button
								size="2"
								variant="soft"
								color="gray"
								disabled={!isCompleted || state.scale >= 64}
								onClick={halveBpm}
								style={{ fontFamily: "var(--default-font-family-mono)" }}
							>
								÷2
							</Button>
						</Tooltip>

						<Text
							size={isAnalyzing ? "6" : "8"}
							weight="bold"
							style={{
								fontFamily: "var(--default-font-family-mono)",
								fontVariantNumeric: "tabular-nums",
							}}
						>
							{bpmValueText}
						</Text>

						<Tooltip content={t("sidebar.bpm.double", "加倍 BPM")}>
							<Button
								size="2"
								variant="soft"
								color="gray"
								disabled={!isCompleted}
								onClick={doubleBpm}
								style={{ fontFamily: "var(--default-font-family-mono)" }}
							>
								×2
							</Button>
						</Tooltip>
					</Flex>

					{isCompleted && isModified && (
						<Tooltip content={t("sidebar.bpm.reset", "重置 BPM")}>
							<IconButton
								size="2"
								variant="ghost"
								color="gray"
								aria-label={t("sidebar.bpm.reset")}
								onClick={handleResetBpm}
								style={{
									position: "absolute",
									right: 0,
									top: "100%",
									transform: "translateY(-50%)",
								}}
							>
								<ArrowResetRegular style={{ fontSize: 18 }} />
							</IconButton>
						</Tooltip>
					)}
				</Flex>

				<Flex align="center" justify="center" gap="2">
					<Timer16Regular style={{ color: "var(--gray-10)" }} />
					<Text
						size="2"
						color="gray"
						style={{ fontFamily: "var(--default-font-family-mono)" }}
					>
						{durationText}
					</Text>
				</Flex>

				{bpmState.status === "error" && (
					<Callout.Root color="red" size="1">
						<Callout.Icon>
							<ErrorCircle16Regular />
						</Callout.Icon>
						<Callout.Text>{bpmState.error}</Callout.Text>
					</Callout.Root>
				)}

				<Flex align="center" gap="2" mt="2">
					<Checkbox
						id={followRateCheckboxId}
						checked={followPlaybackRate}
						onCheckedChange={(checked) =>
							setFollowPlaybackRate(Boolean(checked))
						}
					/>
					<Text size="2" asChild>
						<label
							htmlFor={followRateCheckboxId}
							style={{ userSelect: "none", cursor: "pointer" }}
						>
							{t("sidebar.bpm.followPlaybackRate", "跟随音频播放倍速")}
						</label>
					</Text>
				</Flex>

				<Flex align="center" gap="2">
					<Checkbox
						id={showBeatLinesCheckboxId}
						checked={showBeatLines}
						onCheckedChange={(checked) => setShowBeatLines(Boolean(checked))}
					/>
					<Text size="2" asChild>
						<label
							htmlFor={showBeatLinesCheckboxId}
							style={{ userSelect: "none", cursor: "pointer" }}
						>
							{t("sidebar.bpm.showBeatLines", "在频谱图上显示拍子")}
						</label>
					</Text>
				</Flex>

				{!hasSeenTapWindowTip && (isKeyTapMode || isSpectrogramTapMode) && (
					<Callout.Root
						color="blue"
						size="1"
						variant="soft"
						style={{
							display: "flex",
							alignItems: "center",
							paddingRight: "10px",
						}}
					>
						<Callout.Icon style={{ display: "flex", alignItems: "center" }}>
							<Info16Regular style={{ display: "block" }} />
						</Callout.Icon>

						<Callout.Text size="1" style={{ flex: 1 }}>
							{t(
								"sidebar.bpm.slidingWindowTip",
								"只会使用最近 10 次校准数据计算 BPM",
							)}
						</Callout.Text>

						<IconButton
							size="1"
							variant="ghost"
							color="gray"
							aria-label={t("sidebar.bpm.dismissTip")}
							onClick={() => setHasSeenTapWindowTip(true)}
							style={{
								margin: 0,
								display: "flex",
								alignItems: "center",
								justifyContent: "center",
							}}
						>
							<Dismiss16Regular />
						</IconButton>
					</Callout.Root>
				)}

				{!isKeyTapMode && !isSpectrogramTapMode && (
					<Flex direction="column" gap="2" align="start">
						<Button
							size="2"
							variant="soft"
							disabled={!audioLoaded}
							onClick={() => setTapMode("key")}
							style={{ alignSelf: "flex-start", cursor: "pointer" }}
						>
							{t("sidebar.bpm.manualCalibration", "手动打拍校准")}
						</Button>
						<Button
							size="2"
							variant="soft"
							disabled={!audioLoaded}
							onClick={() => setTapMode("spectrogram")}
							style={{ alignSelf: "flex-start", cursor: "pointer" }}
						>
							{t("sidebar.bpm.spectrogramCalibration", "使用频谱图校准")}
						</Button>
					</Flex>
				)}

				{isKeyTapMode && (
					<Card size="2">
						<Flex direction="column" gap="3" style={{ position: "relative" }}>
							<Flex align="center" justify="start">
								<IconButton
									size="1"
									variant="ghost"
									color="gray"
									aria-label={t("sidebar.bpm.back")}
									onClick={() => {
										setTapMode("off");
										resetTapTimes();
									}}
									style={{
										position: "absolute",
										left: 0,
										top: 0,
										cursor: "pointer",
									}}
								>
									<ArrowLeft16Regular />
								</IconButton>

								<Flex
									align="center"
									justify="center"
									style={{
										width: "100%",
										paddingLeft: "28px",
										paddingRight: "28px",
									}}
								>
									<Text
										size="2"
										weight={isHighlighted ? "bold" : "medium"}
										role="button"
										tabIndex={0}
										onKeyDown={(event) => {
											if (event.key === "Enter") {
												event.preventDefault();
												triggerTap();
											}
										}}
										onClick={() => triggerTap()}
										style={{
											textAlign: "center",
											color: isHighlighted ? "var(--accent-11)" : undefined,
											cursor: "pointer",
											userSelect: "none",
										}}
									>
										{t("sidebar.bpm.tapInstructionPrefix", "根据节拍按下 ")}
										<Kbd>{model.host.bpm.getTapKeyLabel()}</Kbd>
										{t("sidebar.bpm.tapInstructionSuffix", " 或点击此处")}
									</Text>
								</Flex>
							</Flex>

							<Flex gap="1" style={{ width: "100%" }} justify="center">
								{Array.from({ length: 10 }).map((_, index) => (
									<Box
										// biome-ignore lint/suspicious/noArrayIndexKey: fixed 10 indicator bars
										key={index}
										style={{
											flex: 1,
											height: "4px",
											borderRadius: "2px",
											backgroundColor:
												index < Math.min(tapTimes.length, 10)
													? "var(--accent-9)"
													: "var(--gray-5)",
										}}
									/>
								))}
							</Flex>
						</Flex>
					</Card>
				)}

				{isSpectrogramTapMode && (
					<Card size="2">
						<Flex direction="column" gap="3" style={{ position: "relative" }}>
							<Flex align="center" justify="start">
								<IconButton
									size="1"
									variant="ghost"
									color="gray"
									aria-label={t("sidebar.bpm.back")}
									onClick={() => {
										setTapMode("off");
										resetTapTimes();
									}}
									style={{
										position: "absolute",
										left: 0,
										top: 0,
										cursor: "pointer",
									}}
								>
									<ArrowLeft16Regular />
								</IconButton>

								<Flex
									align="center"
									justify="center"
									style={{
										width: "100%",
										paddingLeft: "28px",
										paddingRight: "28px",
									}}
								>
									<Text
										size="2"
										weight={isHighlighted ? "bold" : "medium"}
										style={{
											textAlign: "center",
											color: isHighlighted ? "var(--accent-11)" : undefined,
											userSelect: "none",
										}}
									>
										{t(
											"sidebar.bpm.clickOnSpectrogramToCalibrate",
											"在频谱图上点击以校准",
										)}
									</Text>
								</Flex>
							</Flex>

							<Flex gap="1" style={{ width: "100%" }} justify="center">
								{Array.from({ length: 10 }).map((_, index) => (
									<Box
										// biome-ignore lint/suspicious/noArrayIndexKey: fixed 10 indicator bars
										key={index}
										style={{
											flex: 1,
											height: "4px",
											borderRadius: "2px",
											backgroundColor:
												index < Math.min(tapTimes.length, 10)
													? "var(--accent-9)"
													: "var(--gray-5)",
										}}
									/>
								))}
							</Flex>
						</Flex>
					</Card>
				)}
			</Flex>
		</Box>
	);
};

export default BpmPanel;

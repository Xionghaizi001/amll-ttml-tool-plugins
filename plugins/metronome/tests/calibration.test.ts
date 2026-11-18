import { describe, it, expect, vi } from "vitest";
import { calibrate, computeOptimalAnchorTick } from "../src/calibration";
import { MetronomeModel } from "../src/model";
import { MockTrustedJsHost } from "@amll-ttml-tool/plugin-sdk-js/testing";
describe("metronome", () => {
	it("uses a ten-beat window and resets gaps or backwards taps", () => {
		let taps: number[] = [];
		for (let i = 0; i < 12; i++) taps = calibrate(taps, i / 2).taps;
		expect(taps).toHaveLength(10);
		expect(calibrate(taps, 6).result?.bpm).toBe(120);
		expect(calibrate(taps, 20).taps).toEqual([20]);
		expect(calibrate(taps, 0).taps).toEqual([0]);
		expect(() => calibrate([], NaN)).toThrow();
		expect(computeOptimalAnchorTick([0, 0.51, 1, 1.5], 120)).toBeCloseTo(0);
	});
	it("calibrates, resets analysis, disposes inputs, and restores preferences", async () => {
		vi.useFakeTimers();
		const host = new MockTrustedJsHost({ capabilities: ["ui.notify"], pluginId: "builtin.metronome" });
		host.setBpmAnalysis({
			status: "completed",
			bpm: 100,
			baseBpm: 100,
			anchorTick: 0,
			ticks: [],
			confidence: 1,
			calculationTimeMs: 25,
			scale: 1,
			followPlaybackRate: true,
			showBeatLines: false,
		});
		const model = new MetronomeModel(host);
		model.setMode("spectrogram");
		host.bpm.tap(1);
		host.bpm.tap(1.5);
		expect(host.bpm.getState()).toMatchObject({
			bpm: 120,
			calculationTimeMs: 0,
		});
		model.reset();
		expect(host.bpm.getState()).toMatchObject({
			bpm: 100,
			calculationTimeMs: 25,
		});
		host.bpm.setShowBeatLines(true);
		model.dispose();
		host.bpm.tap(2);
		expect(model.taps).toEqual([]);
		expect(vi.getTimerCount()).toBe(0);
		const next = new MetronomeModel(host);
		expect(host.bpm.getState().showBeatLines).toBe(true);
		next.dispose();
		host.dispose();
		vi.useRealTimers();
	});
});

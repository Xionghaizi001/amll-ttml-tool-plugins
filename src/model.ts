import type {
	TrustedJsHostV0,
	TrustedJsTapModeV0,
	DisposableV0,
} from "@amll-ttml-tool/plugin-sdk-js";
import { calibrate } from "./calibration";
export class MetronomeModel {
	taps: number[] = [];
	mode: TrustedJsTapModeV0 = "off";
	highlighted = false;
	tipSeen = false;
	private listeners = new Set<() => void>();
	private resources: DisposableV0[] = [];
	private timer: ReturnType<typeof setTimeout> | undefined;
	private disposed = false;
	constructor(readonly host: TrustedJsHostV0) {
		this.resources.push(
			host.bpm.connect("builtin.metronome.sidebar", this.tap),
		);
		this.resources.push(
			host.bpm.onChanged(() => {
				const mode = host.bpm.getState().tapMode;
				if (mode !== undefined && mode !== this.mode) {
					this.mode = mode;
					this.taps = [];
				}
				this.emit();
			}),
			host.audio.onChanged(() => this.emit()),
			host.i18n.onLocaleChanged(() => this.emit()),
		);
		void host.storage.kv
			.get("tipSeen")
			.then((value) => {
				if (!this.disposed) {
					this.tipSeen = value === true;
					this.emit();
				}
			})
			.catch(this.report);
	}
	private report = (error: unknown) => {
		if (!this.disposed)
			this.host.ui.notify({ level: "error", message: String(error) });
	};
	private emit = () => {
		for (const listener of this.listeners) listener();
	};
	subscribe = (listener: () => void) => {
		this.listeners.add(listener);
		return () => {
			this.listeners.delete(listener);
		};
	};
	tap = (time: number) => {
		const next = calibrate(this.taps, time);
		this.taps = next.taps;
		if (next.result) this.host.bpm.applyCalibration(next.result);
		this.highlighted = true;
		clearTimeout(this.timer);
		this.timer = setTimeout(() => {
			this.highlighted = false;
			this.emit();
		}, 100);
		this.emit();
	};
	setMode = (mode: TrustedJsTapModeV0) => {
		this.mode = mode;
		this.taps = [];
		this.host.bpm.setTapMode(mode);
		this.emit();
	};
	clearTaps = () => {
		this.taps = [];
		this.emit();
	};
	reset = () => {
		this.clearTaps();
		this.host.bpm.reset();
	};
	setTipSeen = (value: boolean) => {
		void this.host.storage.kv
			.set("tipSeen", value)
			.then(() => {
				if (!this.disposed) {
					this.tipSeen = value;
					this.emit();
				}
			})
			.catch(this.report);
	};
	dispose = () => {
		if (this.disposed) return;
		this.disposed = true;
		clearTimeout(this.timer);
		for (const resource of this.resources) resource.dispose();
		this.listeners.clear();
	};
}

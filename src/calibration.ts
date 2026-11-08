export function computeOptimalAnchorTick(
	tapTimes: number[],
	bpm: number,
): number {
	if (tapTimes.length === 0) return 0;
	if (tapTimes.length === 1) return tapTimes[0];

	const period = 60 / bpm;
	if (period <= 0) return tapTimes[0];

	const t0 = tapTimes[0];
	const stableTaps = tapTimes.length >= 4 ? tapTimes.slice(1) : tapTimes;

	const offsets: number[] = stableTaps.map((t) => {
		const diff = (t - t0) % period;
		let normalizedDiff = diff;
		if (normalizedDiff > period / 2) {
			normalizedDiff -= period;
		} else if (normalizedDiff < -period / 2) {
			normalizedDiff += period;
		}
		return normalizedDiff;
	});

	offsets.sort((a, b) => a - b);
	const mid = Math.floor(offsets.length / 2);
	const medianOffset =
		offsets.length % 2 !== 0
			? offsets[mid]
			: (offsets[mid - 1] + offsets[mid]) / 2;

	let optimalAnchor = t0 + medianOffset;
	while (optimalAnchor < 0) {
		optimalAnchor += period;
	}

	return optimalAnchor;
}

export function calibrate(previous: number[], time: number) {
	if (!Number.isFinite(time) || time < 0) throw new Error("Invalid tap time");
	const last = previous.at(-1);
	const taps =
		last !== undefined && (time <= last || time - last > 2.5)
			? [time]
			: [...previous, time].slice(-10);
	const bpm =
		taps.length < 2
			? 0
			: Math.round(60 / ((taps.at(-1)! - taps[0]) / (taps.length - 1)));
	return {
		taps,
		result:
			bpm >= 20 && bpm <= 400
				? {
						bpm,
						baseBpm: bpm,
						anchorTick: computeOptimalAnchorTick(taps, bpm),
						confidence: 1,
						ticks: [] as number[],
					}
				: null,
	};
}

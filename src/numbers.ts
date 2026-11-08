export function displayNumbers(
	lines: readonly { isBackground: boolean }[],
): number[] {
	let number = 0;
	return lines.map((line, index) => {
		if (!index || !line.isBackground) number++;
		return number;
	});
}

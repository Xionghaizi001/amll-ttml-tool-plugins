import { expect, it } from "vitest";
import { displayNumbers } from "../src/numbers";
it("background lines share the preceding number, including a leading background line", () => {
	expect(displayNumbers([])).toEqual([]);
	expect(
		displayNumbers(
			[true, true, false, true, false].map((isBackground) => ({
				isBackground,
			})),
		),
	).toEqual([1, 1, 2, 2, 3]);
});

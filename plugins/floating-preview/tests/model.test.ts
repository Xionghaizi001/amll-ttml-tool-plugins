import { expect, it } from "vitest";
import { fit } from "../src/model";

it("keeps the whole frame reachable after moving or shrinking the viewport", () => {
  const frame = { left: 800, top: -20, width: 380, height: 320 };
  expect(fit(frame, 900, 600)).toEqual({ ...frame, left: 520, top: 0 });
  expect(fit(frame, 200, 120)).toEqual({ left: 0, top: 0, width: 200, height: 120 });
});

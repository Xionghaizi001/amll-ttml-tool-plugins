import { expect, test } from "vitest";
import { createFollow } from "../src/playback";
import { defaults } from "../src/settings";

test("hold bridges long gaps independently of scrolling and bold", () => {
  const follow = createFollow([line(0, 500), line(2000, 3000)]);
  const settings = { ...defaults, scroll: false, hold: true, highlight: false };
  expect(follow(900, settings)).toEqual({ target: undefined, highlight: 0 });
  expect(follow(900, { ...settings, bold: false }).highlight).toBeUndefined();
  expect(follow(900, { ...defaults, gap: 1499 }).highlight).toBeUndefined();
  expect(follow(900, { ...defaults, gap: 1500 }).highlight).toBe(0);
});

const line = (startTime: number, endTime: number, isBackground = false) =>
  ({ startTime, endTime, isBackground });

test("scroll leads by 250 ms while the highlight bridges up to 280 ms", () => {
  const follow = createFollow([line(0, 1000), line(1280, 2000), line(2281, 3000)]);
  expect(follow(1029)).toEqual({ target: 0, highlight: 0 });
  expect(follow(1030)).toEqual({ target: 1, highlight: 0 });
  expect(follow(1280).highlight).toBe(1);
  expect(follow(2000).highlight).toBeUndefined();
});

test("prefer main vocals, fall back to background and skip incomplete lines", () => {
  const follow = createFollow([line(0, 0), line(0, 900, true), line(100, 600)]);
  expect(follow(200)).toEqual({ target: 2, highlight: 2 });
  expect(follow(600)).toEqual({ target: 2, highlight: 1 });
  expect(createFollow([line(0, 900, true)])(100)).toEqual({ target: 0, highlight: 0 });
});

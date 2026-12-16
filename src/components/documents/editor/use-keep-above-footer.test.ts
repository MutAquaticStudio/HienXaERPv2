import { expect, it } from "vitest";
import { scrollNeeded, visibleBottom } from "./use-keep-above-footer";

it("treats the pinned total and a phone keyboard as covering the screen", () => {
  const footer = { top: 560 } as DOMRect;
  expect(visibleBottom(footer, true, null, 640)).toBe(548);
  expect(visibleBottom(footer, false, null, 640)).toBe(628);
  // Keyboard open: only 300px of the screen is left.
  expect(visibleBottom(footer, true, { offsetTop: 0, height: 300 }, 640)).toBe(288);
});

it("scrolls just enough to lift a box above the total, never past the top", () => {
  expect(scrollNeeded({ top: 520, bottom: 560 }, 70, 548)).toBe(12);
  expect(scrollNeeded({ top: 200, bottom: 240 }, 70, 548)).toBe(0);
  expect(scrollNeeded({ top: 500, bottom: 544 }, 70, 548, 240)).toBe(236);
  expect(scrollNeeded({ top: 120, bottom: 1000 }, 70, 548)).toBe(50);
  expect(scrollNeeded({ top: 20, bottom: 60 }, 70, 548)).toBe(-50);
});

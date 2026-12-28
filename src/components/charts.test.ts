import { describe, expect, it } from "vitest";
import { interpolateGaps } from "./charts";

describe("interpolateGaps (TrendChart bridge between check-ins)", () => {
  it("fills missed days between two check-ins with a straight line", () => {
    // Thu = 13, Sat = 29, Fri missed → 21 on the bridge.
    expect(interpolateGaps([null, null, null, null, 13, null, 29])).toEqual([null, null, null, null, 13, 21, 29]);
  });

  it("keeps days before the first and after the last check-in empty", () => {
    expect(interpolateGaps([null, 40, null, null, 70, null])).toEqual([null, 40, 50, 60, 70, null]);
  });

  it("leaves a series without gaps unchanged", () => {
    expect(interpolateGaps([10, 20, 30])).toEqual([10, 20, 30]);
    expect(interpolateGaps([null, 55, null])).toEqual([null, 55, null]);
  });
});

import { describe, expect, it } from "vitest";

import { pointsForRun, pointsForWeightEntry } from "./points";

describe("points rules", () => {
  it("awards 10 points for each weight entry", () => {
    expect(pointsForWeightEntry()).toBe(10);
  });

  it("awards 20 points per km run, rounded down", () => {
    expect(pointsForRun(5)).toBe(100);
    expect(pointsForRun(2.49)).toBe(49);
    expect(pointsForRun(0)).toBe(0);
  });
});

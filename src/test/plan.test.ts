import { describe, expect, it } from "vitest";

import { brokeragePreview, milestoneProgress, monthlyRoi, topupError } from "@/lib/plan";

const LEVELS = [10, 5, 4, 3, 2, 1, 1, 1, 1, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5].map((percent, i) => ({ level: i + 1, percent }));

describe("business plan rules", () => {
  it("accepts top-ups of $10, $20, $100 and $1,000", () => {
    for (const amount of [10, 20, 100, 1000]) expect(topupError(amount, 10, 10)).toBeNull();
  });
  it("rejects top-ups under $10 or not in multiples of $10", () => {
    for (const amount of [0, 5, 15, 25.5, 1005, Number.NaN]) expect(topupError(amount, 10, 10)).not.toBeNull();
  });
  it("works out 3% monthly ROI: $1,000 gives $30", () => {
    expect(monthlyRoi(1000, 3)).toBe(30);
  });
  it("pays the 15 brokerage levels on monthly ROI, 31% in total", () => {
    // $10,000 at 1% a month is $100 of ROI on every level.
    const team = LEVELS.map((l) => ({ level: l.level, members: 1, active: 1, short_principal: 10000, volume: 10000 }));
    const preview = brokeragePreview(LEVELS, team, 1);
    expect(preview.rows.map((r) => r.brokerage)).toEqual([10, 5, 4, 3, 2, 1, 1, 1, 1, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]);
    expect(preview.total).toBe(31);
    expect(preview.totalPercent).toBe(31);
  });
  it("pays nothing for levels with no members", () => {
    const preview = brokeragePreview(LEVELS, [{ level: 2, members: 1, active: 1, short_principal: 1000, volume: 1000 }], 3);
    expect(preview.total).toBe(1.5);
  });
  it("finds the current and next milestone from the client count", () => {
    const ladder = [{ clients: 10 }, { clients: 100 }, { clients: 200 }];
    expect(milestoneProgress(0, ladder)).toMatchObject({ current: null, next: { clients: 10 }, percent: 0 });
    expect(milestoneProgress(55, ladder)).toMatchObject({ current: { clients: 10 }, next: { clients: 100 }, percent: 50 });
    expect(milestoneProgress(250, ladder)).toMatchObject({ current: { clients: 200 }, next: null, percent: 100 });
  });
});

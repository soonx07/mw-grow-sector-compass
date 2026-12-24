import { describe, expect, it } from "vitest";

import { cashbackPreview } from "@/lib/plan";

const now = new Date(2026, 11, 24);

describe("60-month cashback", () => {
  it("pays Rs 500 a month on Rs 1,00,000 invested", () => {
    expect(cashbackPreview(1000, 100, null, now)).toMatchObject({ slab: 100_000, monthly: 500, next: 200_000 });
  });
  it("pays Rs 250 a month on Rs 50,000 and Rs 50,000 a month on Rs 1,00,00,000", () => {
    expect(cashbackPreview(500, 100, null, now).monthly).toBe(250);
    expect(cashbackPreview(100_000, 100, null, now).monthly).toBe(50_000);
  });
  it("pays nothing below Rs 50,000 and uses the lower slab between two slabs", () => {
    expect(cashbackPreview(499.99, 100, null, now)).toMatchObject({ slab: null, monthly: 0, next: 50_000 });
    expect(cashbackPreview(750, 100, null, now).monthly).toBe(250);
  });
  it("stops counting at 60 months", () => {
    expect(cashbackPreview(500, 100, new Date(2026, 8, 24), now).monthsDone).toBe(3);
    expect(cashbackPreview(500, 100, new Date(2015, 0, 1), now).monthsDone).toBe(60);
  });
});

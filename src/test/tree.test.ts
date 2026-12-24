import { describe, expect, it } from "vitest";
import { nextTreePage } from "@/lib/tree.queries";
describe("tree pagination", () => {
  it("continues from the actual number received when a branch has more members", () => {
    const nodes = Array(12).fill({});
    expect(nextTreePage({ nodes, total: 60 }, [{ nodes }])).toBe(12);
  });
  it("stops when all direct members have been loaded", () => {
    expect(nextTreePage({ nodes: [], total: 0 }, [])).toBeUndefined();
  });
});
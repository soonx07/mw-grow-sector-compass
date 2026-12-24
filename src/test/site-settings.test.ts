import { describe, expect, it } from "vitest";

import { POPUP_MAX_WORDS, themeCss, wordCount } from "@/lib/site-settings";

describe("site settings", () => {
  it("counts popup note words against the 100-word limit", () => {
    expect(POPUP_MAX_WORDS).toBe(100);
    expect(wordCount("  one two\nthree  ")).toBe(3);
    expect(wordCount("")).toBe(0);
    expect(wordCount(Array(101).fill("w").join(" "))).toBeGreaterThan(POPUP_MAX_WORDS);
  });
  it("only puts real colour codes into the page", () => {
    expect(themeCss({ colorMain: null, colorHighlight: null, colorAccent: null })).toBe("");
    expect(themeCss({ colorMain: "#0b5d3b", colorHighlight: null, colorAccent: null })).toContain("--navy:#0b5d3b");
    expect(themeCss({ colorMain: "red;}body{display:none", colorHighlight: null, colorAccent: null })).toBe("");
  });
});

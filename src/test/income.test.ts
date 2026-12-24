import { describe, expect, it } from "vitest";

import { claimStatusLabel, istInputToIso, istInputValue, ledgerFilters, ledgerSearch, paymentStatusLabel, releaseBreakdown, toCsv } from "@/lib/income";

describe("releasing an income claim", () => {
  it("pays the full amount when there is no deduction", () => {
    expect(releaseBreakdown(12.5, 0)).toEqual({ deduction: 0, net: 12.5 });
  });
  it("takes the deduction percentage off and credits the rest", () => {
    expect(releaseBreakdown(200, 5)).toEqual({ deduction: 10, net: 190 });
    expect(releaseBreakdown(0.9, 10)).toEqual({ deduction: 0.09, net: 0.81 });
  });
});

describe("claim and payment status", () => {
  it("shows a sent claim as Submitted to the member and Pending to the admin", () => {
    expect(claimStatusLabel("submitted", false)).toBe("Submitted");
    expect(claimStatusLabel("submitted", true)).toBe("Pending");
  });
  it("is Pending until it is paid or rejected", () => {
    expect(["available", "submitted", "paid", "rejected"].map(paymentStatusLabel)).toEqual(["Pending", "Pending", "Paid", "Rejected"]);
  });
});

describe("closing times are Indian Standard Time", () => {
  it("turns a form value into the right moment and back", () => {
    expect(istInputToIso("2027-01-12T10:00")).toBe("2027-01-12T04:30:00.000Z");
    expect(istInputValue("2027-01-12T04:30:00.000Z")).toBe("2027-01-12T10:00");
    expect(istInputToIso("")).toBeNull();
  });
});

describe("ledger filters", () => {
  it("keeps only filled filters and never lets a member search other members", () => {
    const search = ledgerSearch({ member: " MW1 ", type: "brokerage", txn: "", page: "3" });
    expect(search).toEqual({ member: "MW1", type: "brokerage", page: 3 });
    expect(ledgerFilters(search, "mine")).toEqual({ type: "brokerage" });
    expect(ledgerFilters(search, "all")).toEqual({ scope: "all", member: "MW1", type: "brokerage" });
  });
});

describe("spreadsheet export", () => {
  it("quotes commas and keeps formulas as plain text", () => {
    expect(toCsv(["A", "B"], [["x, y", 1.5], ["=SUM(A1)", null]])).toBe('A,B\r\n"x, y",1.5\r\n\'=SUM(A1),');
  });
});

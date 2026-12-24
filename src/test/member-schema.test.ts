import { describe, expect, it } from "vitest";

import { registerSchema } from "@/lib/member.schema";

const valid = {
  fullName: "Asha Verma",
  email: "asha@example.com",
  mobile: "+91 98765 43210",
  password: "secret-pass1",
  confirmPassword: "secret-pass1",
  sponsorId: "mw100000",
};

describe("registration rules", () => {
  it("accepts name, email, mobile, matching passwords and a Sponsor ID", () => {
    const parsed = registerSchema.parse(valid);
    expect(parsed.mobile).toBe("+919876543210");
    expect(parsed.sponsorId).toBe("MW100000");
  });
  it("rejects a confirm password that does not match", () => {
    const res = registerSchema.safeParse({ ...valid, confirmPassword: "something-else" });
    expect(res.success).toBe(false);
    expect(res.error?.issues[0]?.path).toEqual(["confirmPassword"]);
  });
  it("requires a Sponsor ID", () => {
    expect(registerSchema.safeParse({ ...valid, sponsorId: "  " }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, sponsorId: "ABC" }).success).toBe(false);
  });
  it("rejects a missing name, a bad email and a bad mobile number", () => {
    expect(registerSchema.safeParse({ ...valid, fullName: " " }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, email: "nope" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, mobile: "call me" }).success).toBe(false);
  });
});

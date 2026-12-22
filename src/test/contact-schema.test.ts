import { describe, expect, it } from "vitest";

import { contactSchema, newsletterSchema } from "@/lib/contact.schema";

const valid = { name: "Asha", email: "asha@example.com", phone: "", company: "", sector: "", message: "Hello" };

describe("consultation form rules", () => {
  it("accepts a request with name, email and message only", () => {
    expect(contactSchema.safeParse(valid).success).toBe(true);
  });
  it("rejects a missing name, a bad email and an empty message", () => {
    expect(contactSchema.safeParse({ ...valid, name: "  " }).success).toBe(false);
    expect(contactSchema.safeParse({ ...valid, email: "not-an-email" }).success).toBe(false);
    expect(contactSchema.safeParse({ ...valid, message: "" }).success).toBe(false);
  });
  it("rejects letters in the phone number", () => {
    expect(contactSchema.safeParse({ ...valid, phone: "call me" }).success).toBe(false);
  });
  it("stores newsletter emails trimmed and lower-cased", () => {
    expect(newsletterSchema.parse({ email: "  Asha@Example.COM " }).email).toBe("asha@example.com");
  });
});

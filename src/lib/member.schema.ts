import { z } from "zod";

/** The company's own Sponsor ID; mirrors public.company_sponsor_code() in the database. */
export const COMPANY_SPONSOR_ID = "MW100000";

const mobile = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s()-]/g, ""))
  .pipe(z.string().regex(/^\+?[0-9]{7,15}$/, "Enter a valid mobile number"));

const sponsorId = z
  .string()
  .trim()
  .toUpperCase()
  .min(1, "Please enter your Sponsor ID")
  .regex(/^[A-Z]{2,5}[0-9]{6,10}$/, "A Sponsor ID looks like MW100001");

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(1, "Please enter your name").max(100, "Name is too long"),
    email: z.string().trim().toLowerCase().email("Please enter a valid email address").max(255),
    mobile,
    password: z.string().min(8, "Use at least 8 characters").max(72, "Password is too long"),
    confirmPassword: z.string(),
    sponsorId,
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

export type RegisterFields = z.input<typeof registerSchema>;

export const registrationCheckSchema = z.object({ mobile, sponsorId });

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Please enter a valid email address").max(255),
  password: z.string().min(1, "Please enter your password").max(72),
});

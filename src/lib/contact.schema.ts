import { z } from "zod";

export const contactSchema = z.object({
  name: z.string().trim().min(1, "Please enter your name").max(100, "Name is too long"),
  email: z.string().trim().email("Please enter a valid email address").max(255),
  phone: z
    .string()
    .trim()
    .max(30, "Phone number is too long")
    .regex(/^[0-9+()\-\s]*$/, "Use digits, spaces and + ( ) - only"),
  company: z.string().trim().max(120, "Company name is too long"),
  sector: z.string().trim().max(60),
  message: z.string().trim().min(1, "Please tell us how we can help").max(2000, "Message is too long"),
});

export type ContactInput = z.infer<typeof contactSchema>;

export const newsletterSchema = z.object({
  email: z.string().trim().toLowerCase().email("Please enter a valid email address").max(255),
});

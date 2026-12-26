import { z } from "zod";

// New registration restrictions must not lock out existing accounts.
const legacyUsernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Username must be at least 3 characters.")
  .max(20, "Username cannot exceed 20 characters.")
  .regex(/^[a-z0-9_]+$/, "Username can only contain letters, numbers and underscores.");

const registrationUsernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(4, "Username must be at least 4 characters.")
  .max(16, "Username cannot exceed 16 characters.")
  .regex(/^[a-z][a-z0-9_]*$/, "Username must start with a letter and contain only letters, numbers and underscores.");

function isPlaceholderDomain(email: string): boolean {
  const domain = email.split("@").pop() ?? "";
  const reserved = ["example.com", "example.net", "example.org"];
  return reserved.some(name => domain === name || domain.endsWith("." + name)) ||
    /(?:^|\.)(?:example|invalid|localhost|test)$/.test(domain);
}

export const registrationSchema = z
  .object({
    username: registrationUsernameSchema,
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(254, "Email address is too long.")
      .email("Enter a valid email address.")
      .refine(email => email.split("@")[0].length <= 64, "Email address is too long.")
      .refine(email => !isPlaceholderDomain(email), "Use an email address from a real mail provider."),
    password: z
      .string()
      .min(12, "Password must be at least 12 characters.")
      .max(128, "Password cannot exceed 128 characters."),
    confirmPassword: z.string().max(128),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const loginSchema = z.object({
  username: legacyUsernameSchema,
  password: z.string().min(1).max(128),
});

export type RegistrationInput = z.infer<typeof registrationSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

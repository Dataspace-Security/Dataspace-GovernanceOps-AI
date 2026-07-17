import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

const passwordRule = z
  .string()
  .min(8, "Password must be at least 8 characters");

// Signup is organisation-only: every workspace feature is org-scoped, so a
// user without an org would land in a dead end. (Individual accounts were a
// leftover from the removed Academy product.)
export const signupSchema = z.object({
  name: z.string().min(1, "Your name is required"),
  email: z.string().email(),
  password: passwordRule,
  orgName: z.string().min(1, "Organisation name is required"),
  consent: z.literal(true, {
    message: "You must accept the privacy notice to continue",
  }),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type SignupInput = z.infer<typeof signupSchema>;

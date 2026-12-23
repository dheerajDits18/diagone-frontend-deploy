import { z } from "zod";
import { PASSWORD_MESSAGE, PASSWORD_RULE } from "@/types/auth";

/** Field name -> message. Only the first problem of each field is kept. */
export type FieldErrors<K extends string = string> = Partial<Record<K, string>>;

/** Runs a schema and returns either the parsed values or one message per field, keyed by field name. */
export function validate<S extends z.ZodType>(schema: S, values: unknown): { ok: true; data: z.output<S> } | { ok: false; errors: FieldErrors<string> } {
  const result = schema.safeParse(values);
  if (result.success) return { ok: true, data: result.data };
  const errors: FieldErrors = {};
  for (const issue of result.error.issues) {
    const key = issue.path.map(String).join(".") || "form";
    if (!(key in errors)) errors[key] = issue.message;
  }
  return { ok: false, errors };
}

/** Errors only, or an empty object when the values are valid. For screens that render errors as they type. */
export function fieldErrors<S extends z.ZodType>(schema: S, values: unknown): FieldErrors {
  const result = validate(schema, values);
  return result.ok ? {} : result.errors;
}

/* Reusable pieces */

export const emailField = (label = "email address") =>
  z.string().trim().min(1, `Enter your ${label}.`).max(254, "That email is too long.").pipe(z.email("Enter a valid email address, like name@example.com."));

export const requiredText = (message: string, max = 120) => z.string().trim().min(1, message).max(max, `Keep this under ${max} characters.`);

export const newPasswordField = z
  .string()
  .min(1, "Choose a new password.")
  .refine((value) => PASSWORD_RULE.test(value), PASSWORD_MESSAGE);

/* Auth forms */

export const signInSchema = z.object({
  email: emailField(),
  password: z.string().min(1, "Enter your password."),
});

export const forgotPasswordSchema = z.object({ email: emailField("account email") });

export const resetPasswordSchema = z
  .object({ newPassword: newPasswordField, confirmPassword: z.string().min(1, "Type the new password again.") })
  .refine((v) => v.newPassword === v.confirmPassword, { path: ["confirmPassword"], message: "The passwords do not match." });

export const changePasswordSchema = z
  .object({ currentPassword: z.string().min(1, "Enter your current password."), newPassword: newPasswordField, confirmPassword: z.string().min(1, "Type the new password again.") })
  .refine((v) => !v.newPassword || v.newPassword !== v.currentPassword, { path: ["newPassword"], message: "Choose a password you have not used just now." })
  .refine((v) => v.newPassword === v.confirmPassword, { path: ["confirmPassword"], message: "The passwords do not match." });

export const impersonateSchema = z.object({ userId: z.string().trim().min(1, "Enter the user ID.").max(64, "That ID is too long.") });

/* Other forms */

export const createCompanySchema = z.object({
  name: z.string().trim().min(2, "Enter the company name (at least 2 characters).").max(160, "Keep the name under 160 characters."),
  firstName: requiredText("Enter the owner's first name.", 80),
  lastName: requiredText("Enter the owner's last name.", 80),
  email: emailField("owner's email"),
});

const isoDate = /^\d{4}-\d{2}-\d{2}$/;
export const patientSchema = (today: string) =>
  z.object({
    firstName: requiredText("First name is required.", 80),
    lastName: requiredText("Last name is required.", 80),
    dob: z
      .string()
      .min(1, "Date of birth is required.")
      .regex(isoDate, "Enter a valid date.")
      .refine((v) => v <= today, "Date of birth can't be in the future."),
    phone: z.string().refine((v) => v.replace(/\D/g, "").length === 10, "Enter a 10-digit phone number."),
    email: z.string().trim().refine((v) => !v || z.email().safeParse(v).success, "Enter a valid email address."),
  });

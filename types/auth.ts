/**
 * Sign-in contract shared with the API (`src/contracts/auth.ts`).
 *
 * PROVISIONAL: API-4 has not landed in the API repo yet. When it does, replace this file with
 * a copy of the API's `src/contracts/auth.ts`, unchanged (AGENTS.md: contracts are copied, not edited).
 * Until then the password rule mirrors `PASSWORD_RULE` in the API's `auth.dto.ts`.
 */

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;
export const PASSWORD_RULE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{10,128}$/;
export const PASSWORD_MESSAGE = "Password must be 10-128 characters with upper-case, lower-case and a number.";

/** The parts of the password rule, so a screen can show which ones are still missing. */
export const PASSWORD_PARTS = [
  { id: "length", label: `${PASSWORD_MIN_LENGTH} to ${PASSWORD_MAX_LENGTH} characters`, test: (v: string) => v.length >= PASSWORD_MIN_LENGTH && v.length <= PASSWORD_MAX_LENGTH },
  { id: "lower", label: "A lower-case letter", test: (v: string) => /[a-z]/.test(v) },
  { id: "upper", label: "An upper-case letter", test: (v: string) => /[A-Z]/.test(v) },
  { id: "digit", label: "A number", test: (v: string) => /\d/.test(v) },
] as const;

/** Error codes the sign-in routes can answer with. */
export type AuthErrorCode =
  | "VALIDATION_FAILED"
  | "UNAUTHENTICATED"
  | "INVALID_CREDENTIALS"
  | "ACCOUNT_LOCKED"
  | "TOKEN_REUSED"
  | "REFRESH_RACE"
  | "LINK_INVALID"
  | "RATE_LIMITED";

/** Reply of `resend-invitation`. `delivered` is false while no email gateway exists. */
export interface InvitationReply {
  sent: true;
  expiresAt: string;
  delivered: boolean;
}

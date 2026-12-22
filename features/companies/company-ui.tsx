import { Pill } from "@/components/shared/StatusPill";
import { ApiError, describeApiError } from "@/lib/api";
import type { Company, CompanyStatus, InvitationState } from "@/types/domain";

export function CompanyStatusPill({ status }: { status: CompanyStatus }) {
  return <Pill tone={status === "active" ? "emerald" : "rose"}>{status === "active" ? "Active" : "Suspended"}</Pill>;
}

const INVITE: Record<InvitationState, { label: string; tone: "amber" | "emerald" | "neutral" }> = {
  pending: { label: "Pending", tone: "amber" },
  accepted: { label: "Accepted", tone: "emerald" },
  expired: { label: "Expired", tone: "neutral" },
};

export function InvitationPill({ state }: { state: InvitationState }) {
  return <Pill tone={INVITE[state].tone}>{INVITE[state].label}</Pill>;
}

export const ownerName = (c: Company) => (c.owner ? `${c.owner.firstName} ${c.owner.lastName}`.trim() : "—");

/** A plain message for the company routes' error codes. Falls back to the shared messages. */
export function describeCompanyError(reason: unknown): string {
  if (reason instanceof ApiError) {
    if (reason.code === "VERSION_CONFLICT") return "Someone else changed this company. It has been reloaded; check it and try again.";
    if (reason.code === "CONFLICT_UNIQUE") return reason.message || "That name or email is already taken.";
    if (reason.code === "IN_USE") return "The owner has already set a password. They can use Forgot password to get a new one.";
    if (reason.code === "NOT_FOUND") return "That company was not found.";
  }
  return describeApiError(reason);
}

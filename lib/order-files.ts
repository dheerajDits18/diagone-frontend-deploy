import type { DocumentKind, OrderSummary } from "@/types/domain";

/** Where an order document is downloaded from. The browser sends its cookie; no token is in the address. */
export const documentUrl = (orderId: string, docId: string) =>
  `/api/data/orders/${orderId}/documents/${docId}/download`;

/** Kinds a person can attach. The other kinds are made by the system and have no file to open yet. */
export const UPLOAD_KINDS: { kind: DocumentKind; label: string }[] = [
  { kind: "demographics", label: "Demographics" },
  { kind: "insurance_card", label: "Insurance card" },
  { kind: "hearing_test", label: "Hearing test" },
  { kind: "office_notes", label: "Office notes" },
  { kind: "referral", label: "Referral" },
];
export const isUploadedKind = (kind: DocumentKind) =>
  UPLOAD_KINDS.some((k) => k.kind === kind);
/** Documents with a stored file that opens: what people attach, and the signed report PDF. */
export const isOpenableKind = (kind: DocumentKind) =>
  isUploadedKind(kind) || kind === "final_report";

export interface OrderFile {
  id: string;
  label: string;
  /** The same address the order page uses, so the API makes the same access check. */
  url: string;
}

/**
 * The files of a listed order that open, by the order page's own rule. A list has no file names, so
 * files of one kind are numbered.
 */
export function openableFiles(
  order: Pick<OrderSummary, "id" | "documents">,
  labels: Record<DocumentKind, string>,
): OrderFile[] {
  const docs = order.documents.filter((d) => isOpenableKind(d.kind));
  return docs.map((d) => {
    const same = docs.filter((x) => x.kind === d.kind);
    const number = same.length > 1 ? ` ${same.indexOf(d) + 1}` : "";
    return {
      id: d.id,
      label: `${labels[d.kind]}${number}`,
      url: documentUrl(order.id, d.id),
    };
  });
}

/** Where the signed report's PDF is downloaded from, or null when there is none to open. */
export function signedReportUrl(
  order: Pick<OrderSummary, "id" | "documents" | "report">,
): string | null {
  const pdf = order.documents.find((d) => d.kind === "final_report");
  return order.report?.finalizedAt && pdf
    ? documentUrl(order.id, pdf.id)
    : null;
}

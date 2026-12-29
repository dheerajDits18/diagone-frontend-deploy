import assert from "node:assert/strict";
import { test } from "node:test";
import { documentUrl, openableFiles, signedReportUrl } from "@/lib/order-files";
import type { DocumentKind, OrderSummary } from "@/types/domain";

const LABELS: Record<DocumentKind, string> = {
  demographics: "Demographics",
  insurance_card: "Insurance card",
  hearing_test: "Hearing test",
  office_notes: "Office notes",
  referral: "Referral",
  testing_information: "Medical history",
  declination_report: "Declination report",
  superbill: "Superbill",
  final_report: "Final report",
};
const order = (
  kinds: DocumentKind[],
  finalizedAt?: string,
): Pick<OrderSummary, "id" | "documents" | "report"> => ({
  id: "order-1",
  documents: kinds.map((kind, i) => ({ id: `doc-${i + 1}`, kind })),
  report: {
    attested: !!finalizedAt,
    finalizedAt,
    signerKind: "referring_doctor",
    deliveries: [],
  },
});

test("a file in the list opens from the order page's own address", () => {
  const [file] = openableFiles(order(["referral"]), LABELS);
  assert.deepEqual(file, {
    id: "doc-1",
    label: "Referral",
    url: documentUrl("order-1", "doc-1"),
  });
});

test("documents the order page cannot open are not offered in the list", () => {
  const files = openableFiles(
    order(["testing_information", "declination_report", "superbill"]),
    LABELS,
  );
  assert.deepEqual(files, []);
});

test("several files of one kind can be told apart", () => {
  const files = openableFiles(
    order(["referral", "insurance_card", "referral"]),
    LABELS,
  );
  assert.deepEqual(
    files.map((f) => f.label),
    ["Referral 1", "Insurance card", "Referral 2"],
  );
});

test("the report downloads only once it is signed and has a PDF", () => {
  const signed = "2026-12-20T10:00:00.000Z";
  assert.equal(
    signedReportUrl(order(["referral", "final_report"], signed)),
    documentUrl("order-1", "doc-2"),
  );
  assert.equal(signedReportUrl(order(["final_report"])), null);
  assert.equal(signedReportUrl(order(["referral"], signed)), null);
});

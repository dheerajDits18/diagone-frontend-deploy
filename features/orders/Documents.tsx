import type { OrderDocument } from "@/types/domain";

/** The name shown for each kind of order document. */
export const DOC_LABEL: Record<OrderDocument["kind"], string> = {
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

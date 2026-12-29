import type { DiagnosisReport, SignerLicence } from "@/types/domain";
import { fmtUS } from "@/lib/dates";

export function emptyReport(version = 1): DiagnosisReport {
  return {
    version,
    medicalHistory: "",
    cstOption: "",
    cstImpression: "",
    cstResult: "",
    ctsibInterpretation: false,
    ctsibResult: "",
    tympInterpretation: false,
    tympResult: "",
    oaeInterpretation: false,
    abrInterpretation: false,
    abrResult: "",
    ovempResult: "",
    rightAmplitude: "",
    leftAmplitude: "",
    ecochgImpression: "",
    answer: "",
    recommendation: "",
    attested: false,
    signerKind: "referring_doctor",
    clinicianDiagnoses: [],
    deliveries: [],
  };
}

const PROFESSION_LABEL: Record<SignerLicence["profession"], string> = {
  audiologist: "Audiologist",
  physician: "Physician",
};

/** The licence line shown with a lab specialist's signature (L3), as on the PDF. */
export function licenceLine(l: SignerLicence): string {
  return `${PROFESSION_LABEL[l.profession]}, licence ${l.state} ${l.number}, valid to ${fmtUS(l.expiresOn)}.`;
}

import type { DiagnosisReport } from "@/types/domain";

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
    recommendation: "",
    attested: false,
    deliveries: [],
  };
}

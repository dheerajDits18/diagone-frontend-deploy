import type { DiagoneLocation, Icd10Code, ISODate, Order, QuestionSet, Technician, TestType, TimeWindow } from "@/types/domain";

/** An order as the API returns it: the domain order plus its optimistic-lock version. */
export type ApiOrder = Order & { version: number };

/** GET /reference: the catalogs the order screens need. */
export interface Reference {
  testCatalog: (TestType & { isActive: boolean })[];
  diagoneLocations: DiagoneLocation[];
  technicians: Technician[];
  medicalHistorySet: QuestionSet | null;
  declineReasons: string[];
  cstOptions: string[];
  questionSets: QuestionSet[];
  icd10Library: Icd10Code[];
  customIcd: Icd10Code[];
  timeWindows: TimeWindow[];
  holdRules: { portalMinLeadBusinessDays: number; verifyWithinBusinessDays: number; decisionDeadlineBusinessDaysBefore: number; releaseBusinessDaysBefore: number; reportDueBusinessDays: number };
  holidays: ISODate[];
}

/** GET /scheduling/availability: one entry per business day. */
export interface DayAvailability {
  date: ISODate;
  tooSoon: boolean;
  windows: { windowId: string; start: string; end: string; capacity: number; available: boolean }[];
}

/** GET /scheduling/suggestions */
export interface LocationSuggestions {
  practiceLocationId: string;
  practiceId: string;
  items: { location: DiagoneLocation; miles: number; sameState: boolean }[];
}

import {
  Code2,
  Heading,
  Image,
  Minus,
  MoveVertical,
  Type,
  type LucideIcon,
} from "lucide-react";
import type { BuiltInPartKind, OwnPartKind } from "@/lib/report-parts";

/** Who fills in a part, in the words shown on the page. */
export const FILLED_BY = {
  you: "Written by you",
  technician: "Filled in by the technician",
  doctor: "Filled in by the doctor or lab specialist",
} as const;

export const BUILT_IN_INFO: Record<
  BuiltInPartKind,
  { by: keyof typeof FILLED_BY; about: string }
> = {
  about: {
    by: "you",
    about: "A short note about the test. The same in every report.",
  },
  values: {
    by: "technician",
    about: "The numbers the technician measures, beside the normal limits.",
  },
  answers: {
    by: "technician",
    about: "The technician's answers to the questions of this test.",
  },
  notes: {
    by: "technician",
    about: "What the technician writes down during the test.",
  },
  files: {
    by: "technician",
    about: "The names of the result files the technician uploads.",
  },
  result: {
    by: "doctor",
    about:
      "Normal or abnormal. Only the person who signs chooses it, so it is always in the report.",
  },
  impression: {
    by: "doctor",
    about: "The conclusion of the person who signs, in words.",
  },
};

export const OWN_INFO: Record<
  OwnPartKind,
  { icon: LucideIcon; about: string }
> = {
  text: { icon: Type, about: "The same text in every report." },
  heading: { icon: Heading, about: "A title above other parts." },
  image: { icon: Image, about: "A photo or diagram. PNG or JPEG." },
  divider: { icon: Minus, about: "A line between two parts." },
  spacer: { icon: MoveVertical, about: "Empty space between two parts." },
  html: {
    icon: Code2,
    about: "Your own code, for tables and other layouts.",
  },
};

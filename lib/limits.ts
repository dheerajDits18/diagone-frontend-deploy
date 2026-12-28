import type { AgeLimit } from "@/types/domain";

/** "0.8 to 1.2 ms". It words the limits only; nothing here compares them with a value (TB6). */
export function limitText(l: AgeLimit, unit: string): string {
  const u = unit ? ` ${unit}` : "";
  if (l.low !== null && l.high !== null) return `${l.low} to ${l.high}${u}`;
  if (l.low !== null) return `${l.low}${u} or more`;
  if (l.high !== null) return `${l.high}${u} or less`;
  return "Not set";
}

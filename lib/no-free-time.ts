import type { NoFreeTime } from "@/types/domain";

const list = (names: string[]) =>
  names.length < 2
    ? names.join("")
    : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

/**
 * Why no time is free at a location, in words for clinic staff (O3), or null when a time is free after
 * all. Names tests and locations only, never a technician.
 */
export function noFreeTimeMessage(
  why: NoFreeTime,
  locationName: string,
): string | null {
  const other = why.suggestion?.name;
  switch (why.reason) {
    case "no_trained_technician":
      return `${list(why.tests)} ${why.tests.length > 1 ? "have" : "has"} no trained technician at ${locationName}. ${
        other
          ? `Try ${other}.`
          : "No other location has a free time for all of these tests."
      }`;
    case "no_technician_for_all":
      return `No single technician at ${locationName} is trained in all of these tests. ${
        other
          ? `Try ${other}, or split the tests into two orders.`
          : "Split the tests into two orders."
      }`;
    case "fully_booked":
      return `Every trained technician at ${locationName} is booked or away for the next 12 weeks. ${
        other
          ? `Try ${other}.`
          : "No other location has a free time for all of these tests."
      }`;
    case null:
      return null;
  }
}

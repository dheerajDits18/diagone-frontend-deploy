/** Elapsed minutes in words: "45 min", "5 h 20 min", "3 days 4 h". */
export function fmtElapsed(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return join(`${hours} h`, minutes % 60, "min");
  const days = Math.floor(hours / 24);
  return join(`${days} ${days === 1 ? "day" : "days"}`, hours % 24, "h");
}

const join = (first: string, rest: number, unit: string) =>
  rest ? `${first} ${rest} ${unit}` : first;

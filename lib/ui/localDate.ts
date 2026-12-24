/** yyyy-mm-dd in the phone's own time zone. Server "today" is UTC, still yesterday in India until 5:30 am. */
export function toDateValue(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** A yyyy-mm-dd value as that calendar day here; never shifted by the time zone. */
export function parseDateValue(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return new Date(Number.NaN);
  return new Date(year, month - 1, day);
}

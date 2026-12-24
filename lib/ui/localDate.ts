/** yyyy-mm-dd in the phone's own time zone. Server "today" is UTC, still yesterday in India until 5:30 am. */
export function toDateValue(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** "22 December", with the year when it is not `year`. */
function longDay(value: string, year: string): string {
  return parseDateValue(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    ...(value.startsWith(year) ? {} : { year: "numeric" }),
  });
}

/** "Today", "Yesterday", "22 December", or with the year when it is not this one. */
export function dayName(value: string, today: string | null): string {
  if (Number.isNaN(parseDateValue(value).getTime())) return "No date";
  if (!today) return longDay(value, value.slice(0, 4));
  if (value === today) return "Today";
  const now = parseDateValue(today);
  if (value === toDateValue(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))) return "Yesterday";
  return longDay(value, today.slice(0, 4));
}

/** A yyyy-mm-dd value as that calendar day here; never shifted by the time zone. */
export function parseDateValue(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return new Date(Number.NaN);
  return new Date(year, month - 1, day);
}

/** "18 to 24 December", "28 November to 3 December", "From 18 December", "All dates". */
export function rangeName(from: string, to: string, today: string | null): string {
  const year = today?.slice(0, 4) ?? "";
  if (!from && !to) return "All dates";
  if (!to) return `From ${longDay(from, year)}`;
  if (!from) return `Up to ${longDay(to, year)}`;
  if (from === to) return dayName(from, today);
  const start = from.slice(0, 7) === to.slice(0, 7) ? String(Number(from.slice(8))) : longDay(from, to.slice(0, 4));
  return `${start} to ${longDay(to, year)}`;
}

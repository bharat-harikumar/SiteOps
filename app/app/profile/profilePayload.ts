const FIELDS = ["fullName", "phone", "assignedRegion", "designation"] as const;

/** What a save sends: each field trimmed, blanks left out so they change nothing. */
export function profilePayload(form: FormData): Record<string, string> {
  const payload: Record<string, string> = {};
  for (const field of FIELDS) {
    const value = String(form.get(field) ?? "").trim();
    if (value) payload[field] = value;
  }
  return payload;
}

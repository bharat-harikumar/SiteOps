export type EntryType =
  | "labour"
  | "material"
  | "machinery"
  | "expense"
  | "incident";

export function isEntryType(value: unknown): value is EntryType {
  return (
    value === "labour" ||
    value === "material" ||
    value === "machinery" ||
    value === "expense" ||
    value === "incident"
  );
}

/** The entry type a category stands for, by its name ("Machinery/Equipment"), or null for a custom one. */
export function entryTypeFromName(name: string): EntryType | null {
  const n = name.toLowerCase();
  if (n.includes("labour") || n.includes("labor")) return "labour";
  if (n.includes("machinery") || n.includes("equipment")) return "machinery";
  if (n.includes("material")) return "material";
  if (n.includes("expense")) return "expense";
  if (n.includes("incident")) return "incident";
  return null;
}

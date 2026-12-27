import { StatusTag } from "./StatusTag";

const LOOK = {
  "In Progress": { tone: "active", label: "In progress" },
  Blocked: { tone: "blocked", label: "Blocked" },
  Completed: { tone: "done", label: "Completed" },
} as const;

export type SiteStatusValue = keyof typeof LOOK;

export const siteStatusLabel = (status: SiteStatusValue) => (LOOK[status] ?? LOOK["In Progress"]).label;

export function SiteStatus({ status }: { status: SiteStatusValue }) {
  const { tone, label } = LOOK[status] ?? LOOK["In Progress"];
  return <StatusTag tone={tone}>{label}</StatusTag>;
}

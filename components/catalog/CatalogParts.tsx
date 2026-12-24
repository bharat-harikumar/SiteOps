"use client";

import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { RowActionsMenu, type RowAction } from "@/components/catalog/RowActionsMenu";
import { ListRow } from "@/components/ui/ListRow";
import { StatusTag } from "@/components/ui/StatusTag";
import { Card, IconTile } from "@/components/ui/Surface";
import { Toggle } from "@/components/ui/Toggle";
import { ErrorNotice, SectionHeading, Skeleton } from "@/components/ui/page-primitives";

export const usedText = (count: number) => (count === 0 ? "Not used yet" : count === 1 ? "Used 1 time" : `Used ${count} times`);

export type CatalogRow = { id: string; name: string; isActive: boolean; usageCount: number; actions: RowAction[] };

export function CatalogSection({
  title,
  add,
  icon,
  rows,
}: {
  title: string;
  add: ReactNode;
  icon: LucideIcon;
  rows: CatalogRow[];
}) {
  return (
    <section className="grid gap-row">
      <SectionHeading aside={add}>{title}</SectionHeading>
      {rows.length === 0 ? (
        <p className="raised-sm rounded-row px-4 py-6 text-center text-sm text-ink-muted">Nothing here yet</p>
      ) : (
        <ul className="grid grid-cols-1 gap-row">
          {rows.map((row) => (
            <li key={row.id}>
              <ListRow
                title={row.name}
                subtitle={usedText(row.usageCount)}
                leading={<IconTile icon={icon} />}
                status={
                  <StatusTag tone={row.isActive ? "active" : "done"}>{row.isActive ? "Active" : "Inactive"}</StatusTag>
                }
                actions={<RowActionsMenu actions={row.actions} label={`Actions for ${row.name}`} />}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function InactiveCard({ checked, onChange }: { checked: boolean; onChange: (next: boolean) => void }) {
  return (
    <Card className="grid gap-card">
      <Toggle checked={checked} onChange={onChange} label="Show inactive items" />
      <p className="text-sm text-ink-muted">
        A change here shows in every form straight away. Inactive items leave the lists, but old entries keep them.
      </p>
    </Card>
  );
}

/** First load: a placeholder in the shape of the page, or why it did not arrive. */
export function CatalogPending({ failed, what, onRetry }: { failed: boolean; what: string; onRetry: () => void }) {
  if (failed) return <ErrorNotice message={`Could not load ${what}.`} onRetry={onRetry} />;
  return (
    <div role="status" aria-busy="true" aria-label={`Loading ${what}`} className="grid gap-row">
      <Skeleton className="h-11" />
      {[0, 1, 2, 3].map((row) => (
        <Skeleton key={row} className="h-17" />
      ))}
    </div>
  );
}

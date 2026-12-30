"use client";

import { Loader2, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";

import { Amount } from "@/components/ui/Amount";
import { Button, IconButton } from "@/components/ui/Button";
import { ButtonLink, IconLink } from "@/components/ui/ButtonLink";
import { ListRow } from "@/components/ui/ListRow";
import { Sheet } from "@/components/ui/Sheet";
import { TypeIcon } from "@/components/ui/TypeIcon";
import { SectionHeading } from "@/components/ui/page-primitives";
import type { EntryType } from "@/lib/types/entry";
import { dayName } from "@/lib/ui/localDate";
import { formatRupees } from "@/lib/ui/money";
import { useLocalToday } from "@/lib/ui/useLocalToday";

import { EntryDetails } from "./EntryDetails";
import { entryLine, type Entry } from "./entryFormat";
import { useHighlight } from "./useHighlight";

export type DayRow = { id: string; type: EntryType; entry: Entry; spend: number; soFar?: number };
const editHref = (row: DayRow) => `/app/logs/${row.id}?type=${row.type}`;

export type Day = { date: string; total: number; rows: DayRow[] };

/** Entries by day. A tap on one shows all of it, with Edit and Delete; they sit beside it too. */
export function EntryDays({
  days,
  showType = false,
  highlightId,
  deletingId,
  onDelete,
}: {
  days: Day[];
  /** An icon per row, for a list with more than one kind. */
  showType?: boolean;
  highlightId: string | null;
  deletingId: string | null;
  onDelete: (row: DayRow) => void;
}) {
  const today = useLocalToday();
  const highlighting = useHighlight(highlightId);
  const [openRow, setOpenRow] = useState<{ row: DayRow; date: string } | null>(null);

  return (
    <>
      {days.map(({ date, total, rows }) => (
        <section key={date} className="day-group">
          <div className="mb-row">
            <SectionHeading
              aside={
                rows[0]?.type !== "incident" && (
                  <span className="num text-lg font-medium tracking-tight">
                    <span className="mr-1.5 text-sm font-normal tracking-normal text-ink-muted">Day total </span>
                    <Amount>{formatRupees(total)}</Amount>
                  </span>
                )
              }
            >
              {dayName(date, today)}
            </SectionHeading>
          </div>
          <ul className="grid gap-row">
            {rows.map((row) => {
              const { title, subtitle } = entryLine(row.entry, row.type);
              const target = highlightId === row.id;
              return (
                <li key={`${row.type}-${row.id}`} data-entry-id={row.id} data-highlight-target={target ? "" : undefined}>
                  <ListRow
                    onClick={() => setOpenRow({ row, date })}
                    leading={showType && <TypeIcon type={row.type} />}
                    title={<span className="line-clamp-2">{title}</span>}
                    subtitle={<span className="line-clamp-2">{subtitle.replace(/(\d) /g, "$1\u00a0")}</span>}
                    value={row.type !== "incident" && <Amount>{formatRupees(row.spend)}</Amount>}
                    highlighted={target && highlighting}
                    actions={
                      <div className="-ml-2 flex">
                        <IconLink bare label={`Edit ${title}`} icon={Pencil} href={editHref(row)} />
                        <IconButton
                          bare
                          tone="danger"
                          label={`Delete ${title}`}
                          icon={deletingId === row.id ? Loader2 : Trash2}
                          className={`w-9.5! ${deletingId === row.id ? "[&_svg]:animate-spin" : ""}`}
                          disabled={deletingId === row.id}
                          onClick={() => onDelete(row)}
                        />
                      </div>
                    }
                  />
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <Sheet
        open={openRow !== null}
        onClose={() => setOpenRow(null)}
        title={openRow ? entryLine(openRow.row.entry, openRow.row.type).title : ""}
        footer={
          openRow && (
            <>
              <Button
                variant="raised"
                icon={Trash2}
                className="text-danger"
                onClick={() => {
                  setOpenRow(null);
                  onDelete(openRow.row);
                }}
              >
                Delete
              </Button>
              {/* In place of the sheet's own history entry, so Back leads to the list. */}
              <ButtonLink replace href={editHref(openRow.row)} icon={Pencil}>
                Edit
              </ButtonLink>
            </>
          )
        }
      >
        {openRow && (
          <EntryDetails entry={openRow.row.entry} type={openRow.row.type} date={dayName(openRow.date, today)} soFar={openRow.row.soFar} />
        )}
      </Sheet>
    </>
  );
}

import type { ReactNode } from "react";

import { Amount } from "@/components/ui/Amount";
import type { EntryType } from "@/lib/types/entry";
import { formatRupees } from "@/lib/ui/money";

import { entryLine, entrySpend, type Entry } from "./entryFormat";

type Line = { label: string; note?: ReactNode; amount?: number; text?: string };

const money = (value: unknown) => <Amount>{formatRupees(Number(value ?? 0))}</Amount>;

/** Each part of the cost, with the sum behind it spelled out: a wage alone reads like a total. */
function costLines(entry: Entry, type: EntryType): Line[] {
  if (type !== "labour") return [];
  const crew = (label: string, count: unknown, wage: unknown): Line => ({
    label,
    note: (
      <>
        {Number(count ?? 0)} × {money(wage)}
      </>
    ),
    amount: Number(count ?? 0) * Number(wage ?? 0),
  });
  const split = Number(entry.masonCount ?? 0) > 0 || Number(entry.helperCount ?? 0) > 0;
  const lines = split
    ? [
        ...(Number(entry.masonCount) > 0 ? [crew("Masons", entry.masonCount, entry.masonSalaryAmount)] : []),
        ...(Number(entry.helperCount) > 0 ? [crew("Helpers", entry.helperCount, entry.helperSalaryAmount)] : []),
      ]
    : [crew("People", entry.peopleCount, entry.wagePerHead)];
  const overtime = Number(entry.otTotalAmount ?? 0);
  // One sum for the whole crew.
  return overtime > 0 ? [...lines, { label: "Overtime", note: "for everyone together", amount: overtime }] : lines;
}

/** Everything known about one entry. */
export function EntryDetails({ entry, type, date, soFar }: { entry: Entry; type: EntryType; date: string; soFar?: number }) {
  const costs = costLines(entry, type);
  const facts: [string, ReactNode][] = [
    ["Date", date],
    ...(costs.length ? [] : ([[type === "expense" ? "Category" : "How much", entryLine(entry, type).subtitle]] as [string, ReactNode][])),
    ["Work stage", entry.workStage],
    [type === "incident" ? "What happened" : "Remarks", type === "incident" ? entry.description : entry.remarks],
  ];
  return (
    <div className="grid gap-4 [overflow-wrap:anywhere]">
      {type !== "incident" && (
        <div>
          {costs.map((line) => (
            <p key={line.label} className="flex items-baseline justify-between gap-3 py-1.25">
              <span>
                {line.label} <span className="text-sm text-ink-muted">{line.note}</span>
              </span>
              <span className="num font-medium">{money(line.amount)}</span>
            </p>
          ))}
          <p className={`flex items-baseline justify-between gap-3 ${costs.length ? "mt-1.5 border-t border-line pt-3" : ""}`}>
            <span className="font-semibold">Total</span>
            <span className="num text-xl font-medium tracking-tight">{money(entrySpend(entry, type))}</span>
          </p>
        </div>
      )}
      <dl className="grid gap-3.5">
        {facts.map(
          ([term, value]) =>
            value && (
              <div key={term}>
                <dt className="text-sm text-ink-muted">{term}</dt>
                <dd className="mt-0.5">{value}</dd>
              </div>
            ),
        )}
        {soFar !== undefined && (
          <div>
            <dt className="text-sm text-ink-muted">{entryLine(entry, type).title} up to this entry</dt>
            <dd className="num mt-0.5">{money(soFar)}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}

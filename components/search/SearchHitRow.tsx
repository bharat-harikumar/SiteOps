'use client';

import { Amount } from "@/components/ui/Amount";
import { TypeIcon } from '@/components/ui/TypeIcon';
import { splitHighlight } from '@/lib/search/highlight';
import { formatRupees } from '@/lib/ui/money';
import type { SearchHit, SearchSource } from '@/lib/db/queries/search';

const SOURCE_LABEL: Record<SearchSource, string> = {
  labour: 'Labour',
  material: 'Material',
  machinery: 'Machinery',
  expense: 'Expense',
};

function formatShortDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

type Props = {
  hit: SearchHit;
  query: string;
  active?: boolean;
  optionId?: string;
  onSelect: (hit: SearchHit) => void;
};

export function SearchHitRow({ hit, query, active = false, optionId, onSelect }: Props) {
  const parts = splitHighlight(hit.snippet, query);

  return (
    <button
      type="button"
      id={optionId}
      // An option only inside the suggestion listbox; a plain button in the results.
      role={optionId ? 'option' : undefined}
      aria-selected={optionId ? active : undefined}
      onClick={() => onSelect(hit)}
      className={`raised-sm pressable flex min-h-16.5 w-full items-center gap-3.25 rounded-row px-3.5 py-2.75 text-left ${active ? 'outline-2 outline-viz' : ''}`}
    >
      <TypeIcon type={hit.source} />
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <span className="line-clamp-2 font-semibold leading-[1.25] text-ink">
          {parts.map((part, i) =>
            part.match ? (
              <mark key={i} className="rounded-xs bg-accent-soft text-accent-text">
                {part.text}
              </mark>
            ) : (
              <span key={i}>{part.text}</span>
            ),
          )}
        </span>
        <span className="mt-0.5 block text-sm text-ink-muted">
          {hit.siteName}, {SOURCE_LABEL[hit.source]}, {formatShortDate(hit.date)}
        </span>
      </span>
      {hit.amount != null && (
        <span className="num shrink-0 text-lg font-medium leading-none text-ink">
          <Amount>{formatRupees(Number(hit.amount))}</Amount>
        </span>
      )}
    </button>
  );
}

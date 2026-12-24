"use client";

import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorNotice } from "@/components/ui/page-primitives";

const FIRST = 5; // So a long list never buries what is below it.

/** What waits for an answer, and on request what already got one. */
export function ReviewQueue<T>({
  queue,
  idOf,
  emptyHint,
  children,
}: {
  queue: { pending: T[]; decided: T[]; failed: boolean; reload: () => void };
  idOf: (item: T) => string;
  emptyHint: string;
  children: (item: T) => ReactNode;
}) {
  const [showAll, setShowAll] = useState(false);
  const [showDecided, setShowDecided] = useState(false);
  const { pending, decided, failed, reload } = queue;
  const shown = showAll ? pending : pending.slice(0, FIRST);
  return (
    <div className="grid gap-card">
      {failed && <ErrorNotice message="This list may be out of date." onRetry={reload} />}
      {pending.length === 0 && <EmptyState title="All caught up 🎉" hint={emptyHint} />}
      {shown.map((item) => (
        <div key={idOf(item)}>{children(item)}</div>
      ))}
      {pending.length > FIRST && (
        <Button variant="link" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>
          {showAll ? "Show less" : `Show all ${pending.length}`}
        </Button>
      )}
      {showDecided && decided.map((item) => <div key={idOf(item)}>{children(item)}</div>)}
      {decided.length > 0 && (
        <Button variant="link" aria-expanded={showDecided} onClick={() => setShowDecided(!showDecided)}>
          {showDecided ? "Hide decided" : `Show decided (${decided.length})`}
        </Button>
      )}
    </div>
  );
}

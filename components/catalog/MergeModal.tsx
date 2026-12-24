"use client";

import { useEffect, useState } from "react";
import { TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";

import { usedText } from "./CatalogParts";

export type MergeCandidate = { id: string; name: string; usageCount: number };

type Props = {
  open: boolean;
  sourceName: string;
  /** Rows the source can merge into (same list, self excluded). */
  candidates: MergeCandidate[];
  onClose: () => void;
  /** Return true on success (modal closes). */
  onMerge: (targetId: string) => Promise<boolean>;
};

// Explicit merge dialog. The old flow set a hidden "merge mode" and required a
// second overflow-menu tap on the target row — it looked like nothing happened.
// Here the source is fixed, the target is picked from a visible list, and one
// confirm runs the merge.
export function MergeModal({ open, sourceName, candidates, onClose, onMerge }: Props) {
  const [targetId, setTargetId] = useState<string | null>(null);
  const [merging, setMerging] = useState(false);

  useEffect(() => {
    if (open) {
      setTargetId(null);
      setMerging(false);
    }
  }, [open]);

  const target = candidates.find((c) => c.id === targetId) ?? null;

  async function handleMerge() {
    if (!target || merging) return;
    setMerging(true);
    const ok = await onMerge(target.id);
    setMerging(false);
    if (ok) onClose();
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Merge "${sourceName}"`}
      description="Choose the name to keep"
      footer={
        <>
          <Button variant="raised" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={merging} disabled={!target} onClick={() => void handleMerge()}>
            Merge
          </Button>
        </>
      }
    >
      <div className="grid gap-card">
        {candidates.length === 0 ? (
          <p className="py-6 text-center text-sm text-ink-muted">There is nothing else to merge into</p>
        ) : (
          <div role="group" aria-label="Merge into" className="grid gap-row px-1">
            {candidates.map((c) => {
              const chosen = c.id === targetId;
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={chosen}
                  onClick={() => setTargetId(c.id)}
                  className={`pressable flex min-h-12.5 w-full items-center justify-between gap-3 rounded-row px-4 py-2 text-left ${chosen ? "solid" : "raised-sm text-ink"}`}
                >
                  <span className="min-w-0 font-semibold [overflow-wrap:anywhere]">{c.name}</span>
                  <span className={`shrink-0 text-sm ${chosen ? "" : "text-ink-muted"}`}>{usedText(c.usageCount)}</span>
                </button>
              );
            })}
          </div>
        )}

        <p className="flex items-start gap-2.5 rounded-row bg-warning-soft px-4 py-3 text-sm text-warning">
          <TriangleAlert className="mt-0.5 size-5 shrink-0" strokeWidth={1.7} aria-hidden />
          <span className="min-w-0 [overflow-wrap:anywhere]">
            Entries logged as &quot;{sourceName}&quot; move to the name you choose, and &quot;{sourceName}&quot; is turned off.
          </span>
        </p>
      </div>
    </Sheet>
  );
}

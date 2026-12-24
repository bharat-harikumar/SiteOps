"use client";

import { useState, type ReactNode } from "react";

import { SavedOnPhone } from "@/components/pwa/SavedOnPhone";
import { Button } from "@/components/ui/Button";
import { useDraft, type Draft } from "@/lib/ui/draft";

type Session<T> = {
  draft: Draft<T>;
  /** The save is waiting on this phone for a signal. */
  onKept: (siteId?: string) => void;
};
type Props<T> = { draftKey: string | null; children: (session: Session<T>) => ReactNode };

/**
 * Around a form that logs something: brings back what was left unfinished, and
 * takes the form's place once a save is kept on the phone.
 */
export function FormSession<T>({ draftKey, children }: Props<T>) {
  const [round, setRound] = useState(0);
  const [kept, setKept] = useState<{ siteId?: string } | null>(null);
  if (kept) return <SavedOnPhone siteId={kept.siteId} onAnother={() => setKept(null)} />;
  return (
    <Round<T> key={round} draftKey={draftKey} onKept={(siteId) => setKept({ siteId })} onStartAgain={() => setRound(round + 1)}>
      {children}
    </Round>
  );
}

function Round<T>({ draftKey, children, onKept, onStartAgain }: Props<T> & Pick<Session<T>, "onKept"> & { onStartAgain: () => void }) {
  const draft = useDraft<T>(draftKey);
  return (
    <>
      {draft.value !== null && (
        <div className="mb-row flex items-center justify-between gap-3">
          <p role="status" className="text-sm text-ink-muted">
            Picked up where you left off
          </p>
          <Button
            variant="link"
            onClick={() => {
              draft.clear();
              onStartAgain();
            }}
          >
            Start again
          </Button>
        </div>
      )}
      {children({ draft, onKept })}
    </>
  );
}

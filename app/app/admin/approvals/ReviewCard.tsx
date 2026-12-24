import type { ReactNode } from "react";

import { Button } from "@/components/ui/Button";
import { StatusTag } from "@/components/ui/StatusTag";
import { Card } from "@/components/ui/Surface";
import { EmptyState } from "@/components/ui/page-primitives";

const TONES = { Pending: "pending", Approved: "done", Declined: "blocked" } as const;

/** A titled queue. `empty` names what there is none of; it shows when nothing is listed. */
export function Queue({ title, empty, children }: { title: string; empty: string | null; children: ReactNode }) {
  return (
    <section className="grid gap-2.5">
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      {children}
      {empty && <EmptyState title="All caught up 🎉" hint={empty} />}
    </section>
  );
}

/** One request waiting for a decision, or showing the one it got. */
export function ReviewCard({
  title,
  subtitle,
  status,
  children,
}: {
  title: ReactNode;
  subtitle: ReactNode;
  status: keyof typeof TONES;
  children?: ReactNode;
}) {
  return (
    <Card as="article" className="grid gap-3 [overflow-wrap:anywhere]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold">{title}</h3>
          <p className="text-sm text-ink-muted">{subtitle}</p>
        </div>
        <StatusTag tone={TONES[status]}>{status}</StatusTag>
      </div>
      {children}
    </Card>
  );
}

export function ReviewButtons({
  saving,
  onApprove,
  onDecline,
  declineLabel = "Decline",
}: {
  saving: boolean;
  onApprove: () => void;
  onDecline: () => void;
  declineLabel?: string;
}) {
  return (
    <div className="flex flex-wrap gap-3">
      <Button size="sm" disabled={saving} onClick={onApprove}>
        Approve
      </Button>
      <Button size="sm" variant="raised" disabled={saving} onClick={onDecline}>
        {declineLabel}
      </Button>
    </div>
  );
}

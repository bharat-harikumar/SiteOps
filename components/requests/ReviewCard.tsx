import { Check } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/Button";
import { StatusTag } from "@/components/ui/StatusTag";
import { Card } from "@/components/ui/Surface";
import { ago } from "@/lib/ui/ago";

import type { RequestStatus } from "./useReviewQueue";

const TONES = { Pending: "pending", Approved: "active", Declined: "blocked" } as const;

export function RequestStatusTag({ status }: { status: RequestStatus }) {
  return <StatusTag tone={TONES[status]}>{status}</StatusTag>;
}

/** One request, with its two answers while it waits for one. */
export function ReviewCard({
  kind,
  title,
  place,
  createdAt,
  status,
  saving,
  onApprove,
  onDecline,
  declineLabel = "Decline",
  children,
}: {
  kind: string;
  title: string;
  place: string;
  createdAt: string | Date;
  status: RequestStatus;
  saving: boolean;
  onApprove: () => void;
  onDecline: () => void;
  declineLabel?: string;
  children?: ReactNode;
}) {
  return (
    <Card as="article" className="[overflow-wrap:anywhere]">
      <p className="flex items-center justify-between gap-3 text-sm text-ink-muted">
        {kind}
        <RequestStatusTag status={status} />
      </p>
      <h2 className={`mt-1.25 font-medium leading-tight tracking-tight ${title.length > 40 ? "text-lg" : "text-[1.375rem]"}`}>{title}</h2>
      <p className="mt-0.5 text-sm text-ink-muted" suppressHydrationWarning>
        {place}, {ago(createdAt)}
      </p>
      {children && <div className="mt-3 grid gap-3">{children}</div>}
      {status === "Pending" && (
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Button icon={Check} disabled={saving} aria-label={`Approve ${title}`} onClick={onApprove}>
            Approve
          </Button>
          <Button variant="raised" disabled={saving} aria-label={`${declineLabel} ${title}`} onClick={onDecline}>
            {declineLabel}
          </Button>
        </div>
      )}
    </Card>
  );
}

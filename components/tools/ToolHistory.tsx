"use client";

import Link from "next/link";

import { Button } from "@/components/ui/Button";
import { ErrorNotice } from "@/components/ui/page-primitives";
import type { SiteToolMovement } from "@/lib/tools/contracts";

export const MOVEMENT_LABELS: Record<string, string> = {
  opening: "Initial stock",
  procure: "Stock added",
  retire: "Stock removed",
  assign: "Sent to site",
  return: "Returned to godown",
  transfer: "Transferred between sites",
  adjust: "Stock adjusted",
};

const PAGE = 50; // What the server sends at once.

export function ToolHistory({
  movements,
  loading,
  error,
  onRetry,
  offset = 0,
  onPage,
}: {
  movements: SiteToolMovement[];
  loading: boolean;
  error?: boolean;
  onRetry?: () => void;
  offset?: number;
  onPage?: (offset: number) => void;
}) {
  if (loading)
    return (
      <p role="status" className="py-8 text-sm text-ink-muted">
        Loading movement history…
      </p>
    );
  if (error) return <ErrorNotice message="Couldn't load movement history" onRetry={onRetry} />;
  if (movements.length === 0 && offset === 0) return <p className="py-8 text-center text-ink-muted">No movements recorded yet</p>;
  return (
    <div className="grid gap-4">
      <ol className="divide-y divide-line">
        {movements.map((m) => (
          <li key={m.movementId} className="py-3.5 [overflow-wrap:anywhere] first:pt-0">
            <div className="flex items-baseline justify-between gap-3">
              <p className="min-w-0 font-semibold leading-tight">{m.toolName}</p>
              <span className="num shrink-0 text-lg font-medium">×{m.quantity}</span>
            </div>
            <p className="mt-0.5">{MOVEMENT_LABELS[m.kind] ?? "Tool movement"}</p>
            <p className="text-sm text-ink-muted">
              <Place {...m.from} /> to <Place {...m.to} />
            </p>
            {m.note && <p className="mt-1 whitespace-pre-wrap text-sm">{m.note}</p>}
            <p className="mt-1 text-xs text-ink-muted">
              {m.actorName},{" "}
              <time dateTime={m.createdAt}>
                {new Date(m.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })}
              </time>
            </p>
          </li>
        ))}
      </ol>
      {onPage && (offset > 0 || movements.length === PAGE) && (
        <nav aria-label="History pages" className="flex justify-between gap-3">
          <Button variant="link" disabled={offset === 0} onClick={() => onPage(Math.max(0, offset - PAGE))}>
            Newer
          </Button>
          <Button variant="link" disabled={movements.length < PAGE} onClick={() => onPage(offset + PAGE)}>
            Older
          </Button>
        </nav>
      )}
    </div>
  );
}

function Place({ label, href }: { label: string; href: string | null }) {
  return href ? (
    <Link className="text-accent-text underline underline-offset-4" href={href}>
      {label}
    </Link>
  ) : (
    label
  );
}

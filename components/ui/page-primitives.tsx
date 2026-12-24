import { RotateCw, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "./Button";

// The canonical banner lives in ApiUnavailableBanner.tsx; re-exported for the
// historical import path.
export { ApiUnavailableBanner } from "@/components/ui/ApiUnavailableBanner";

export function PageStack({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`flex flex-col gap-card ${className}`}>{children}</div>;
}

/** The one h1 of a page. */
export function PageHeading({
  title,
  subtitle,
  actions,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[1.6875rem] font-semibold leading-tight tracking-tight text-ink [overflow-wrap:anywhere]">
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ title, hint, action }: { title: ReactNode; hint?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-card border border-dashed border-field-line px-6 py-12 text-center">
      <p className="font-semibold text-ink">{title}</p>
      {hint && <p className="mx-auto mt-1 max-w-sm text-sm text-ink-muted">{hint}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function ErrorNotice({ message, onRetry }: { message: ReactNode; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-card bg-danger-soft px-4 py-3 text-danger">
      <TriangleAlert className="size-5 shrink-0" strokeWidth={1.7} aria-hidden />
      <p className="min-w-0 flex-1 text-sm font-medium">{message}</p>
      {onRetry && (
        <Button variant="raised" size="sm" icon={RotateCw} onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

/** A placeholder block. Give it the size of what will replace it. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`rounded-card bg-well motion-safe:animate-pulse ${className}`} aria-hidden="true" />;
}

// Used by the new-site page until it moves to PageHeading.
export function PageHero({ eyebrow, title, description }: { eyebrow?: string; title: string; description?: string }) {
  return <PageHeading title={title} subtitle={description ?? eyebrow} />;
}

import { RotateCw, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "./Button";

// The canonical banner lives in ApiUnavailableBanner.tsx; re-exported for the
// historical import path.
export { ApiUnavailableBanner } from "@/components/ui/ApiUnavailableBanner";

export function PageStack({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`flex flex-col gap-card ${className}`}>{children}</div>;
}

/** The one h1 of a page. It shows in the header bar, beside the back button. */
export function PageHeading({ title, subtitle }: { title: string; subtitle?: ReactNode }) {
  return (
    <div className="page-title">
      <div className="shell-row">
        <div>
          {/* A long name steps down in size on a phone instead of being cut. */}
          <h1
            className={`-mb-1.5 truncate pb-1.5 font-medium leading-[1.12] tracking-tight text-ink ${title.length > 12 ? "text-xl lg:text-title" : "text-title"}`}
            title={title}
          >
            {title}
          </h1>
          {subtitle && <p className="mt-0.5 truncate text-sm leading-[1.35] text-ink-muted">{subtitle}</p>}
        </div>
      </div>
    </div>
  );
}

/** A heading above a group of cards or rows. */
export function SectionHeading({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-lg font-medium leading-tight tracking-tight">{children}</h2>
      {aside}
    </div>
  );
}

export function EmptyState({ title, hint, action }: { title: ReactNode; hint?: ReactNode; action?: ReactNode }) {
  return (
    <div className="raised rounded-card px-5 py-10 text-center">
      <p className="text-lg font-medium text-ink">{title}</p>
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

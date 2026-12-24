"use client";

import { Button } from "./Button";
import { ButtonLink } from "./ButtonLink";

/** What an error.tsx shows: what failed, and two ways on. */
export function RouteError({
  title,
  message,
  reset,
  backLabel,
}: {
  title: string;
  message: string;
  reset: () => void;
  backLabel: string;
}) {
  return (
    <div role="alert" className="raised mx-auto mt-6 max-w-lg rounded-card p-6">
      <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 text-ink-muted">{message}</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Button onClick={reset}>Try again</Button>
        <ButtonLink href="/app/dashboard" variant="raised">
          {backLabel}
        </ButtonLink>
      </div>
    </div>
  );
}

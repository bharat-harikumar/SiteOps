"use client";

import { RouteError } from "@/components/ui/RouteError";

export default function SiteToolsError({ reset }: { reset: () => void }) {
  return (
    <RouteError
      title="Couldn't open tools"
      message="Check your connection and try again."
      reset={reset}
      backLabel="Go to Home"
    />
  );
}

import type { CSSProperties } from "react";

import { clampPercent } from "@/lib/ui/scale";

/** A measuring tape from 0 to 100%, filled up to the value. */
export function TapeScale({ percent, label, fine = false }: { percent: number | null | undefined; label: string; fine?: boolean }) {
  return <div role="img" aria-label={label} className={`tape ${fine ? "tape-fine" : ""}`} style={{ "--at": `${clampPercent(percent)}%` } as CSSProperties} />;
}

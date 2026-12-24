import type { CSSProperties } from "react";

import { clampPercent } from "@/lib/ui/scale";

/** A measuring tape from 0 to 100%, filled up to the value. */
export function TapeScale({ percent, label }: { percent: number | null | undefined; label: string }) {
  return <div role="img" aria-label={label} className="tape" style={{ "--at": `${clampPercent(percent)}%` } as CSSProperties} />;
}

import type { ReactNode } from "react";

// Remounts on every in-app navigation, so the new page fades in. Opacity only
// and 120ms: it runs tens of times a day and must never delay the tap.
export default function AppTemplate({ children }: { children: ReactNode }) {
  return <div className="page-enter">{children}</div>;
}

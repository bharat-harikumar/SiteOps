import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type SurfaceProps = { children: ReactNode; className?: string; as?: "section" | "div" | "article" };

export function Card({ children, className = "", as: Tag = "section" }: SurfaceProps) {
  return <Tag className={`raised rounded-card p-card ${className}`}>{children}</Tag>;
}

/** The dark tile that leads a screen. One per screen. */
export function Tile({ children, className = "", as: Tag = "section" }: SurfaceProps) {
  return <Tag className={`solid-tile rounded-card p-card ${className}`}>{children}</Tag>;
}

/** A tinted icon. Decorative: the words beside it carry the meaning. */
export function IconTile({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="grid size-11 shrink-0 place-items-center rounded-tile bg-accent-soft text-accent-text" aria-hidden="true">
      <Icon className="size-5" strokeWidth={1.7} />
    </span>
  );
}

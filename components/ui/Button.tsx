import { Loader2, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ComponentProps } from "react";

type Variant = "solid" | "raised" | "danger";
type Size = "md" | "sm";

const VARIANTS: Record<Variant, string> = {
  solid: "solid",
  raised: "raised-sm text-ink",
  danger: "raised-sm text-danger",
};
const SIZES: Record<Size, string> = {
  md: "min-h-12 px-5 text-base",
  sm: "min-h-11 px-4 text-sm",
};

const look = (variant: Variant, size: Size, className = "") =>
  `pressable inline-flex items-center justify-center gap-2 rounded-control text-center font-semibold disabled:opacity-55 ${VARIANTS[variant]} ${SIZES[size]} ${className}`;

export function Button({
  variant = "solid",
  size = "md",
  loading = false,
  icon: Icon,
  type = "button",
  disabled,
  className,
  children,
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size; loading?: boolean; icon?: LucideIcon }) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={look(variant, size, className)}
      {...props}
    >
      {loading ? (
        <Loader2 className="size-5 shrink-0 animate-spin" aria-hidden />
      ) : (
        Icon && <Icon className="size-5 shrink-0" strokeWidth={1.7} aria-hidden />
      )}
      {children}
    </button>
  );
}

export function ButtonLink({
  variant = "solid",
  size = "md",
  icon: Icon,
  className,
  children,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size; icon?: LucideIcon }) {
  return (
    <Link className={look(variant, size, className)} {...props}>
      {Icon && <Icon className="size-5 shrink-0" strokeWidth={1.7} aria-hidden />}
      {children}
    </Link>
  );
}

/** A button that is only an icon. `badge` adds a dot; say what it means in `label`. */
export function IconButton({
  label,
  icon: Icon,
  tone = "default",
  badge = false,
  type = "button",
  className = "",
  ...props
}: Omit<ComponentProps<"button">, "children"> & {
  label: string;
  icon: LucideIcon;
  tone?: "default" | "danger";
  badge?: boolean;
}) {
  return (
    <button
      type={type}
      aria-label={label}
      className={`pressable raised-sm relative grid size-11 shrink-0 place-items-center rounded-tile disabled:opacity-55 ${tone === "danger" ? "text-danger" : "text-ink"} ${className}`}
      {...props}
    >
      <Icon className="size-5" strokeWidth={1.7} aria-hidden />
      {badge && <span className="absolute right-2.5 top-2.5 size-2 rounded-full bg-danger" aria-hidden />}
    </button>
  );
}

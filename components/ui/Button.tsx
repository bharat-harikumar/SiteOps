import { Loader2, type LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";

export type ButtonVariant = "solid" | "raised" | "danger";
export type ButtonSize = "md" | "sm";

const VARIANTS: Record<ButtonVariant, string> = {
  solid: "solid",
  raised: "raised-sm text-ink",
  danger: "raised-sm text-danger",
};
const SIZES: Record<ButtonSize, string> = {
  md: "min-h-12 px-5 text-base",
  sm: "min-h-11 px-4 text-sm",
};

export const buttonLook = (variant: ButtonVariant, size: ButtonSize, className = "") =>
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
}: ComponentProps<"button"> & { variant?: ButtonVariant; size?: ButtonSize; loading?: boolean; icon?: LucideIcon }) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonLook(variant, size, className)}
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

/** A button that is only an icon. `badge` is a count on its corner; say it in `label` too. */
export function IconButton({
  label,
  icon: Icon,
  tone = "default",
  badge = 0,
  type = "button",
  className = "",
  ...props
}: Omit<ComponentProps<"button">, "children"> & {
  label: string;
  icon: LucideIcon;
  tone?: "default" | "danger";
  badge?: number;
}) {
  return (
    <button
      type={type}
      aria-label={label}
      className={`pressable raised-sm relative grid size-11 shrink-0 place-items-center rounded-tile disabled:opacity-55 ${tone === "danger" ? "text-danger" : "text-ink"} ${className}`}
      {...props}
    >
      <Icon className="size-5" strokeWidth={1.7} aria-hidden />
      {badge > 0 && (
        <span
          className="solid num absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full px-1 text-xs font-semibold leading-none"
          aria-hidden
        >
          {badge > 99 ? "99+" : badge}
        </span>
      )}
    </button>
  );
}

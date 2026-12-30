import { Loader2, type LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";

export type ButtonVariant = "solid" | "raised" | "danger" | "link";
export type ButtonSize = "md" | "sm";

const VARIANTS: Record<ButtonVariant, string> = {
  solid: "solid",
  raised: "raised-sm text-ink",
  danger: "raised-sm text-danger",
  link: "text-accent-text",
};
const SIZES: Record<ButtonSize, string> = {
  md: "min-h-12.5 rounded-control px-4.5 text-base [&>svg]:size-5",
  sm: "min-h-11 rounded-field px-3.5 text-[0.90625rem] [&>svg]:size-4.25",
};
const LINK = "min-h-11 text-[0.9375rem] [&>svg]:size-5";

export const buttonLook = (variant: ButtonVariant, size: ButtonSize, className = "") =>
  `pressable inline-flex items-center justify-center gap-2 text-center font-semibold disabled:opacity-55 ${VARIANTS[variant]} ${variant === "link" ? LINK : SIZES[size]} ${className}`;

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
        <Loader2 className="shrink-0 animate-spin" aria-hidden />
      ) : (
        Icon && <Icon className="shrink-0" strokeWidth={1.7} aria-hidden />
      )}
      {children}
    </button>
  );
}

/** The look of a round icon control, for a button or a link. */
export const iconLook = (bare: boolean, tone: "default" | "danger" = "default", className = "") =>
  `pressable relative grid shrink-0 place-items-center rounded-full disabled:opacity-55 ${bare ? "size-11" : "raised-sm size-11.5"} ${tone === "danger" ? "text-danger" : "text-ink"} ${className}`;

export const CountBadge = ({ count }: { count: number }) =>
  count > 0 && (
    <span
      className="num absolute -right-1 -top-1 grid h-5.5 min-w-5.5 place-items-center rounded-full bg-accent px-1.5 text-xs font-semibold leading-none text-on-accent"
      aria-hidden
    >
      {count > 99 ? "99+" : count}
    </span>
  );

/** A round button that is only an icon. `badge` puts a dot or a count on it; say what it means in `label`.
 *  `bare` drops the surface, for buttons inside a row that is already raised. */
export function IconButton({
  label,
  icon: Icon,
  tone = "default",
  badge = false,
  bare = false,
  type = "button",
  className = "",
  ...props
}: Omit<ComponentProps<"button">, "children"> & {
  label: string;
  icon: LucideIcon;
  tone?: "default" | "danger";
  badge?: boolean | number;
  bare?: boolean;
}) {
  return (
    <button
      type={type}
      aria-label={label}
      className={iconLook(bare, tone, className)}
      {...props}
    >
      <Icon className="size-5" strokeWidth={1.7} aria-hidden />
      {badge === true && <span className="absolute right-2.75 top-2.5 size-2 rounded-full bg-danger" aria-hidden />}
      {typeof badge === "number" && <CountBadge count={badge} />}
    </button>
  );
}

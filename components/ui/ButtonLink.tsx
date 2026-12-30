import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ComponentProps } from "react";

import { buttonLook, CountBadge, iconLook, type ButtonSize, type ButtonVariant } from "./Button";

// Apart from Button.tsx so pages without links, like sign-in, do not load the router's link code.
export function ButtonLink({
  variant = "solid",
  size = "md",
  icon: Icon,
  className,
  children,
  ...props
}: ComponentProps<typeof Link> & { variant?: ButtonVariant; size?: ButtonSize; icon?: LucideIcon }) {
  return (
    <Link className={buttonLook(variant, size, className)} {...props}>
      {Icon && <Icon className="shrink-0" strokeWidth={1.7} aria-hidden />}
      {children}
    </Link>
  );
}

/** An icon that opens a page. `bare` is for inside a row that is already raised. */
export function IconLink({
  label,
  icon: Icon,
  bare = false,
  badge = 0,
  className = "",
  ...props
}: Omit<ComponentProps<typeof Link>, "children"> & { label: string; icon: LucideIcon; bare?: boolean; badge?: number }) {
  return (
    <Link
      aria-label={label}
      className={bare ? `pressable grid h-11 w-9.5 shrink-0 place-items-center rounded-full text-ink ${className}` : iconLook(false, "default", className)}
      {...props}
    >
      <Icon className="size-5" strokeWidth={1.7} aria-hidden />
      <CountBadge count={badge} />
    </Link>
  );
}

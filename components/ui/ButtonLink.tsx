import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ComponentProps } from "react";

import { buttonLook, type ButtonSize, type ButtonVariant } from "./Button";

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
      {Icon && <Icon className="size-5 shrink-0" strokeWidth={1.7} aria-hidden />}
      {children}
    </Link>
  );
}

/** An icon that opens a page, inside a row that is already raised. */
export function IconLink({ label, icon: Icon, ...props }: Omit<ComponentProps<typeof Link>, "children"> & { label: string; icon: LucideIcon }) {
  return (
    <Link aria-label={label} className="pressable grid h-11 w-9.5 shrink-0 place-items-center rounded-full text-ink" {...props}>
      <Icon className="size-5" strokeWidth={1.7} aria-hidden />
    </Link>
  );
}

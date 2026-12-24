import Link from "next/link";
import type { ReactNode } from "react";

/**
 * One raised row of a list. With `href` or `onClick` the row itself is the
 * control; `actions` sit beside it, never inside, so a button is never nested
 * in a link. Uses raised-sm: the one raised surface meant for long lists.
 */
export function ListRow({
  title,
  subtitle,
  leading,
  value,
  status,
  href,
  onClick,
  actions,
  highlighted = false,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  leading?: ReactNode;
  value?: ReactNode;
  status?: ReactNode;
  href?: string;
  onClick?: () => void;
  actions?: ReactNode;
  highlighted?: boolean;
}) {
  const body = (
    <>
      {leading}
      <span className="min-w-0 flex-1">
        <span className="block font-semibold leading-tight text-ink [overflow-wrap:anywhere]">{title}</span>
        {subtitle && <span className="mt-1 block text-sm text-ink-muted [overflow-wrap:anywhere]">{subtitle}</span>}
      </span>
      {(value || status) && (
        <span className="grid shrink-0 justify-items-end gap-1 text-right">
          {value && <span className="num text-lg font-semibold leading-none text-ink">{value}</span>}
          {status}
        </span>
      )}
    </>
  );
  const main = "flex min-h-16 min-w-0 flex-1 items-center gap-3 px-3.5 py-2.5 text-left";
  const surface = `raised-sm flex items-center rounded-card ${highlighted ? "outline-2 outline-viz" : ""}`;
  return (
    <div className={`${surface} ${href || onClick ? "has-[>:first-child:active]:scale-[0.985] transition-transform duration-[120ms] ease-out" : ""}`}>
      {href ? (
        <Link href={href} className={`${main} rounded-card`}>
          {body}
        </Link>
      ) : onClick ? (
        <button type="button" onClick={onClick} className={`${main} rounded-card`}>
          {body}
        </button>
      ) : (
        <div className={main}>{body}</div>
      )}
      {actions && <div className="flex shrink-0 items-center gap-2 pr-3">{actions}</div>}
    </div>
  );
}

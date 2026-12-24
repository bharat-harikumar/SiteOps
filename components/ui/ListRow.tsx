import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

/**
 * One raised row of a list. With `href` or `onClick` the row itself is the
 * control; `actions` sit beside it, never inside, so a button is never nested
 * in a link. A row that opens something and shows no figure gets an arrow. Uses raised-sm: the one raised surface meant for long lists.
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
  const opens = Boolean(href || onClick);
  const body = (
    <>
      {leading}
      <span className="min-w-0 flex-1">
        <span className="block font-semibold leading-[1.25] text-ink [overflow-wrap:anywhere]">{title}</span>
        {subtitle && <span className="mt-0.5 block text-sm text-ink-muted [overflow-wrap:anywhere]">{subtitle}</span>}
      </span>
      {(value || status) && (
        <span className="grid shrink-0 justify-items-end gap-1.25 text-right">
          {value && <span className="num text-lg font-medium tracking-tight leading-none text-ink">{value}</span>}
          {status}
        </span>
      )}
      {opens && !value && !status && !actions && <ChevronRight className="size-5 shrink-0" strokeWidth={1.7} aria-hidden />}
    </>
  );
  const main = "flex min-h-16.5 min-w-0 flex-1 items-center gap-3.25 px-3.5 py-2.75 text-left";
  const surface = `raised-sm flex items-center rounded-row ${highlighted ? "outline-2 outline-viz" : ""}`;
  return (
    <div className={`${surface} ${opens ? "has-[>:first-child:active]:scale-[0.985] transition-transform duration-[120ms] ease-out" : ""}`}>
      {href ? (
        <Link href={href} className={`${main} rounded-row`}>
          {body}
        </Link>
      ) : onClick ? (
        <button type="button" onClick={onClick} className={`${main} rounded-row`}>
          {body}
        </button>
      ) : (
        <div className={main}>{body}</div>
      )}
      {actions && <div className="flex shrink-0 items-center pr-1.5">{actions}</div>}
    </div>
  );
}

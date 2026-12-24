import { PageHeading, Skeleton } from "./page-primitives";

type Props = {
  /** What a screen reader hears, such as "Loading users". */
  label: string;
  title?: string;
  subtitle?: string;
  className?: string;
  /** Tailwind sizes of the placeholder blocks. Match the real ones, so nothing jumps. */
  main: string[];
  aside?: string[];
};

const blocks = (sizes: string[]) => sizes.map((size, index) => <Skeleton key={index} className={size} />);

/** A page's shape while its data is on the way. With `aside` it has two columns, like the page. */
export function PageLoading({ label, title, subtitle = "\u00a0", className, main, aside }: Props) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className={className ?? (aside ? "cols" : "grid gap-row")}>
      {title && <PageHeading title={title} subtitle={subtitle} />}
      {aside ? (
        <>
          <div>{blocks(main)}</div>
          <div>{blocks(aside)}</div>
        </>
      ) : (
        blocks(main)
      )}
    </div>
  );
}

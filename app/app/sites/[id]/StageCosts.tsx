import { Amount } from "@/components/ui/Amount";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Card } from "@/components/ui/Surface";
import { ProgressBar } from "@/components/ui/marks/ProgressBar";
import { SectionHeading } from "@/components/ui/page-primitives";
import { shortRupees } from "@/lib/ui/money";

import { loadStages } from "./stages/loadStages";

const SHOWN = 4;

/** The costliest work stages, on the site page. Opens the full split. */
export async function StageCosts({ siteId }: { siteId: string }) {
  // An extra on this page: if it fails, the link to the full page still shows.
  const rows = await loadStages(siteId).catch(() => []);
  const top = [...rows].sort((a, b) => b.total - a.total).slice(0, SHOWN).filter((row) => row.total > 0);

  return (
    <Card className="grid gap-3.25">
      <SectionHeading
        aside={
          <ButtonLink variant="link" href={`/app/sites/${siteId}/stages`} aria-label="Open work stages">
            Open
          </ButtonLink>
        }
      >
        Cost by work stage
      </SectionHeading>
      {top.length === 0 && <p className="text-sm text-ink-muted">Nothing spent on this site yet</p>}
      {top.map((row) => (
        <div key={row.key}>
          <p className="mb-1.75 flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate">{row.label}</span>
            <span className="num font-medium">
              <Amount>{shortRupees(row.total)}</Amount>
            </span>
          </p>
          <div data-amount-chart="">
            <ProgressBar percent={(row.total / top[0].total) * 100} label={`${row.label}, next to the costliest stage`} />
          </div>
        </div>
      ))}
    </Card>
  );
}

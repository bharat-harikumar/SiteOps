import { ArrowRightLeft, ChevronRight, ListTree, Plus } from 'lucide-react';
import Link from 'next/link';

import { Amount } from '@/components/ui/Amount';
import { Button } from '@/components/ui/Button';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { SiteStatus, siteStatusLabel } from '@/components/ui/SiteStatus';
import { Card } from '@/components/ui/Surface';
import { Dial } from '@/components/ui/marks/Dial';
import { ProgressBar } from '@/components/ui/marks/ProgressBar';
import { newLogHref } from '@/lib/nav/siteFromPath';
import { countStages, currentStage, progressOf, type SiteStages } from '@/lib/stages/progress';
import { formatRupees } from '@/lib/ui/money';

import type { Site } from './SiteDetailPageClient';

export function SiteProgressCard({
  site,
  trackedSpend,
  stages,
  onChooseStages,
  onEdit,
}: {
  site: Site;
  trackedSpend: string;
  stages: SiteStages;
  /** Given while nobody has settled which stages the job has. */
  onChooseStages?: () => void;
  /** Left out when the person may not do it. */
  onEdit?: () => void;
}) {
  const count = countStages(stages.listed);
  const progress = progressOf(site.status, count);
  const now = site.status === 'Completed' ? null : currentStage(stages.listed);
  const spent = Number(trackedSpend) || 0;
  const budget = Number(site.budget) || 0;
  const used = budget > 0 ? Math.round((spent / budget) * 100) : null;
  const id = encodeURIComponent(site.siteId);

  return (
    <Card className="grid gap-card">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <SiteStatus status={site.status} />
        {onEdit && (
          <Button variant="link" aria-label="Edit site" onClick={onEdit}>
            Edit
          </Button>
        )}
      </div>

      {progress === null ? (
        <div className="mx-auto -mt-1.5 grid w-full max-w-65.5 gap-3">
          <Dial
            percent={0}
            title="Progress"
            value={<span className="text-2xl">{siteStatusLabel(site.status)}</span>}
            label={`Progress: ${siteStatusLabel(site.status)}`}
          />
          {onChooseStages && (
            <Button variant="raised" onClick={onChooseStages}>
              Choose the stages
            </Button>
          )}
        </div>
      ) : (
        <Link href={`/app/sites/${id}/stages`} className="pressable mx-auto -mt-1.5 grid w-full max-w-65.5 gap-1 rounded-card">
          <Dial
            percent={progress}
            title="Progress"
            value={`${progress}%`}
            caption={now && `Now: ${now}`}
            label={`${progress}% finished${now ? `, now at ${now}` : ''}`}
          />
          <span className="flex min-h-11 items-center justify-center gap-1 text-sm text-ink-muted">
            {count.total > 0 ? `${count.finished} of ${count.total} stages finished` : 'Work stages'}
            <ChevronRight className="size-4 shrink-0" strokeWidth={1.7} aria-hidden />
          </span>
        </Link>
      )}

      <ButtonLink href={newLogHref(`/app/sites/${id}`)} icon={Plus}>
        New log entry
      </ButtonLink>
      <div className="flex flex-wrap gap-3 [&>*]:flex-auto">
        <ButtonLink href={`/app/sites/${id}/operations/all`} variant="raised" icon={ListTree} className="px-3!">
          All operations
        </ButtonLink>
        <ButtonLink href={`/app/transfers/new?fromSite=${id}`} variant="raised" icon={ArrowRightLeft} className="px-3!">
          Transfer
        </ButtonLink>
      </div>

      <div className="grid gap-2.25">
        <p className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm text-ink-muted">
          <span>
            <b className="num text-2xl font-medium leading-none tracking-tight text-ink">
              <Amount>{formatRupees(spent)}</Amount>
            </b>{' '}
            spent
          </span>
          {budget > 0 ? (
            <span className="num">
              of <Amount>{formatRupees(budget)}</Amount>
            </span>
          ) : (
            <span>No budget set</span>
          )}
        </p>
        {used !== null && (
          // Drawn and worded from the budget, so hidden with it.
          <div data-amount-chart="">
            <ProgressBar percent={used} label={`${used}% of the budget spent`} />
          </div>
        )}
        {used !== null && used > 100 && (
          <p className="text-sm font-semibold text-danger">
            <Amount mask="**% used">{`${used}% used, over budget`}</Amount>
          </p>
        )}
      </div>
    </Card>
  );
}

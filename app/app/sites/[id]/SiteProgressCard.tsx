import { Archive, Pencil, Plus, Repeat } from 'lucide-react';

import { Amount } from '@/components/ui/Amount';
import { IconButton } from '@/components/ui/Button';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { StatusTag } from '@/components/ui/StatusTag';
import { Card } from '@/components/ui/Surface';
import { Dial } from '@/components/ui/marks/Dial';
import { ProgressBar } from '@/components/ui/marks/ProgressBar';
import { formatRupees } from '@/lib/ui/money';

import type { Site } from './SiteDetailPageClient';

const TONES = { 'In Progress': 'active', Blocked: 'blocked', Completed: 'done' } as const;

export function SiteProgressCard({
  site,
  trackedSpend,
  archiving,
  onEdit,
  onArchive,
}: {
  site: Site;
  trackedSpend: string;
  archiving: boolean;
  /** Left out when the person may not do it. */
  onEdit?: () => void;
  onArchive?: () => void;
}) {
  const progress = Math.round(site.currentProgress ?? 0);
  const spent = Number(trackedSpend) || 0;
  const budget = Number(site.budget) || 0;
  const used = budget > 0 ? Math.round((spent / budget) * 100) : null;

  return (
    <Card className="grid gap-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[1.6875rem] font-semibold leading-tight tracking-tight [overflow-wrap:anywhere]">
            {site.name}
          </h1>
          <p className="mb-2 mt-1 text-sm text-ink-muted [overflow-wrap:anywhere]">
            {site.location} · #{site.siteId.slice(0, 8)}
          </p>
          <StatusTag tone={TONES[site.status] ?? 'active'}>{site.status}</StatusTag>
        </div>
        {(onEdit || onArchive) && (
          <div className="flex shrink-0 gap-2">
            {onEdit && <IconButton label="Edit site" icon={Pencil} onClick={onEdit} />}
            {onArchive && (
              <IconButton label="Archive site" icon={Archive} tone="danger" disabled={archiving} onClick={onArchive} />
            )}
          </div>
        )}
      </div>

      <div className="mx-auto w-full max-w-60">
        <Dial
          percent={progress}
          value={`${progress}%`}
          caption={site.currentPhase ?? 'built'}
          label={`${progress}% built${site.currentPhase ? `, now at ${site.currentPhase}` : ''}`}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <ButtonLink href={`/app/logs/new?siteId=${encodeURIComponent(site.siteId)}`} icon={Plus}>
          New Log Entry
        </ButtonLink>
        <ButtonLink
          href={`/app/transfers/new?fromSite=${encodeURIComponent(site.siteId)}`}
          variant="raised"
          icon={Repeat}
        >
          Transfer Resources
        </ButtonLink>
      </div>

      <div className="grid gap-2.5 border-t border-line pt-4">
        <p className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <span>
            <b className="num text-lg font-semibold">
              <Amount>{formatRupees(spent)}</Amount>
            </b>{' '}
            <span className="text-sm text-ink-muted">spent</span>
          </span>
          <span className="text-sm text-ink-muted">
            {budget > 0 ? (
              <>
                of <Amount>{formatRupees(budget)}</Amount>
              </>
            ) : (
              'No budget set'
            )}
          </span>
        </p>
        {used !== null && (
          <>
            {/* Drawn and worded from the budget, so hidden with it. */}
            <div data-amount-chart="">
              <ProgressBar percent={used} label="Share of the budget spent" />
            </div>
            <p className={`text-sm ${used > 100 ? 'font-semibold text-danger' : 'text-ink-muted'}`}>
              <Amount mask="**% used">{`${used}% used${used > 100 ? ', over budget' : ''}`}</Amount>
            </p>
          </>
        )}
      </div>
    </Card>
  );
}

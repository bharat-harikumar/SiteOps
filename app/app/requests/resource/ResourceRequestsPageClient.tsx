'use client';

import { useEffect, useState, type FormEvent } from 'react';

import { RequestStatusTag } from '@/components/requests/ReviewCard';
import type { RequestStatus } from '@/components/requests/useReviewQueue';
import { Button } from '@/components/ui/Button';
import { FilterBar } from '@/components/ui/FilterBar';
import { Field, TextArea } from '@/components/ui/Field';
import { ListRow } from '@/components/ui/ListRow';
import { EmptyState, ErrorNotice, PageHeading, SectionHeading } from '@/components/ui/page-primitives';
import { Segmented } from '@/components/ui/Segmented';
import { Select } from '@/components/ui/Select';
import { Sheet } from '@/components/ui/Sheet';
import { Card } from '@/components/ui/Surface';
import { TypeIcon } from '@/components/ui/TypeIcon';
import { useSites, type SiteOption } from '@/lib/client/sites';
import { requestJson } from '@/lib/http/client';
import { IDEMPOTENCY_HEADER } from '@/lib/http/idempotencyKey';
import { useApiQuery } from '@/lib/http/useApiQuery';
import { ago } from '@/lib/ui/ago';
import { useDraft } from '@/lib/ui/draft';
import { startValues, type FilterField } from '@/lib/ui/filters';
import { toastClientError, toastSuccess } from '@/lib/ui/toast';

type RequestType = 'Labour' | 'Materials' | 'Money' | 'Machinery';

type ResourceRequest = {
  // Every /api/requests/resource/{id} route matches on this uuid, not the numeric id.
  requestId: string;
  siteId: string;
  requestType: RequestType;
  details: string;
  reason: string;
  status: RequestStatus;
  createdAt: string | Date;
};

const TYPES = [
  { value: 'Labour', label: 'Labour' },
  { value: 'Materials', label: 'Materials' },
  { value: 'Money', label: 'Money' },
  { value: 'Machinery', label: 'Machine' },
] as const;

const ICONS = { Labour: 'labour', Materials: 'material', Money: 'expense', Machinery: 'machinery' };
const FILTERS: FilterField[] = [
  {
    kind: 'one',
    key: 'status',
    label: 'Answer',
    start: '',
    options: [{ value: '', label: 'All' }, ...['Pending', 'Approved', 'Declined'].map((value) => ({ value, label: value }))],
  },
];
const FIRST = 5; // So the form below stays within reach.
const MIN_TEXT = 10; // The server refuses anything shorter.

export function ResourceRequestsPageClient({
  initialRequests,
  sites: initialSites,
}: {
  initialRequests: ResourceRequest[];
  sites: SiteOption[];
}) {
  const { sites } = useSites(initialSites);
  // Seeded from the server render; SWR refreshes it once on mount (audit F16).
  const { data = initialRequests, error, mutate } = useApiQuery<ResourceRequest[]>('/api/requests/resource', {
    fallbackData: initialRequests,
  });
  const [filters, setFilters] = useState(() => startValues(FILTERS));
  const shown = data.filter((request) => !filters.status || request.status === filters.status);
  const [showAll, setShowAll] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const open = data.find((request) => request.requestId === openId);
  const siteName = (id: string) => sites.find((site) => site.siteId === id)?.name ?? 'Archived site';

  return (
    <>
      <PageHeading title="Requests" subtitle="Ask the office for resources" />
      <div className="cols">
        <div>
          {error && <ErrorNotice message="This list may be out of date." onRetry={() => void mutate()} />}
          {data.length > 0 && <FilterBar fields={FILTERS} values={filters} onApply={setFilters} noun="requests" />}
          {data.length === 0 ? (
            <EmptyState title="No requests yet" hint="Ask for people, materials, money or a machine, and follow the answer here" />
          ) : shown.length === 0 ? (
            <EmptyState title={`No ${filters.status.toLowerCase()} requests`} hint="Remove the filter to see the rest" />
          ) : (
            <ul className="grid gap-row">
              {(showAll ? shown : shown.slice(0, FIRST)).map((request) => (
                <li key={request.requestId}>
                  <ListRow
                    onClick={() => setOpenId(request.requestId)}
                    leading={<TypeIcon type={ICONS[request.requestType]} />}
                    title={<span className="line-clamp-2">{request.details}</span>}
                    subtitle={siteName(request.siteId)}
                    status={<RequestStatusTag status={request.status} />}
                  />
                </li>
              ))}
            </ul>
          )}
          {shown.length > FIRST && (
            <Button variant="link" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>
              {showAll ? 'Show less' : `Show all ${shown.length}`}
            </Button>
          )}
        </div>
        <div>
          <NewRequest sites={sites} onSent={() => void mutate()} />
        </div>
      </div>

      <Sheet open={Boolean(open)} onClose={() => setOpenId(null)} title={open ? `${open.requestType} request` : ''}>
        {open && (
          <dl className="grid gap-3.5 [overflow-wrap:anywhere]">
            {[
              ['Answer', <RequestStatusTag key="status" status={open.status} />],
              ['Site', siteName(open.siteId)],
              ['Details', open.details],
              ['Reason', open.reason],
              ['Sent', ago(open.createdAt)],
            ].map(([term, value]) => (
              <div key={term as string}>
                <dt className="text-sm text-ink-muted">{term}</dt>
                <dd className="mt-0.5">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </Sheet>
    </>
  );
}

function NewRequest({ sites, onSent }: { sites: { siteId: string; name: string }[]; onSent: () => void }) {
  const draft = useDraft<{ siteId: string; type: RequestType; details: string; reason: string }>('request');
  const [siteId, setSiteId] = useState(draft.value?.siteId ?? (sites.length === 1 ? sites[0].siteId : ''));
  const [type, setType] = useState<RequestType>(draft.value?.type ?? 'Materials');
  const [details, setDetails] = useState(draft.value?.details ?? '');
  const [reason, setReason] = useState(draft.value?.reason ?? '');
  useEffect(() => {
    if (details || reason) draft.save({ siteId, type, details, reason });
    else draft.clear();
  }, [draft, siteId, type, details, reason]);
  const [tried, setTried] = useState(false);
  const [sending, setSending] = useState(false);

  const short = (text: string) => (text.trim().length < MIN_TEXT ? `Write at least ${MIN_TEXT} letters` : null);
  const errors = { site: siteId ? null : 'Choose a site', details: short(details), reason: short(reason) };

  async function submit(event: FormEvent) {
    event.preventDefault();
    setTried(true);
    const first = Object.entries(errors).find(([, message]) => message)?.[0];
    if (first) {
      document.getElementById(`request-${first}`)?.focus();
      return;
    }
    const body = JSON.stringify({ siteId, type, details: details.trim(), reason: reason.trim() });
    setSending(true);
    const result = await requestJson<ResourceRequest>('/api/requests/resource', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', [IDEMPOTENCY_HEADER]: draft.idemKeys.keyFor(body) },
      body,
    });
    setSending(false);
    if (!result.ok) {
      toastClientError(result); // What was typed stays for another try.
      return;
    }
    draft.clear();
    toastSuccess('Request sent');
    setDetails('');
    setReason('');
    setTried(false);
    onSent();
  }

  return (
    <Card>
      <form onSubmit={submit} noValidate className="grid gap-card">
        <SectionHeading>New request</SectionHeading>
        <Segmented label="What you need" value={type} onChange={setType} options={TYPES} />
        <Field id="request-site" label="Site" error={tried ? errors.site : null}>
          <Select
            id="request-site"
            value={siteId}
            onChange={setSiteId}
            options={[
              { value: '', label: sites.length ? 'Choose a site' : 'You have no sites yet' },
              ...sites.map((site) => ({ value: site.siteId, label: site.name })),
            ]}
          />
        </Field>
        <Field id="request-details" label="Details" error={tried ? errors.details : null}>
          <TextArea
            id="request-details"
            value={details}
            onChange={(event) => setDetails(event.target.value)}
            maxLength={1000}
            placeholder="How much, and by when"
          />
        </Field>
        <Field id="request-reason" label="Reason" error={tried ? errors.reason : null}>
          <TextArea
            id="request-reason"
            rows={2}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={500}
            placeholder="What it is for"
          />
        </Field>
        <Button type="submit" loading={sending}>
          Send request
        </Button>
      </form>
    </Card>
  );
}

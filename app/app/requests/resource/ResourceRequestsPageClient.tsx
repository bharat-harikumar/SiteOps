'use client';

import { Check, Factory, HardHat, Package, Send, Wallet, X, type LucideIcon } from 'lucide-react';
import { useState } from 'react';

import { ApiUnavailableBanner } from '@/components/ui/ApiUnavailableBanner';
import { requestJson, type ClientResult } from '@/lib/http/client';
import { createIdempotencyKeys, IDEMPOTENCY_HEADER } from '@/lib/http/idempotencyKey';
import { useApiResult } from '@/lib/http/useApiQuery';
import { toastClientError, toastSuccess } from '@/lib/ui/toast';
import { friendlyErrorMessage } from '@/lib/ui/toastMessages';
import { Button } from '@/components/ui/Button';
import { Field, TextArea, TextInput } from '@/components/ui/Field';
import { EmptyState, ErrorNotice, PageHeading, PageStack } from '@/components/ui/page-primitives';
import { Select } from '@/components/ui/Select';
import { StatusTag } from '@/components/ui/StatusTag';
import { IconTile } from '@/components/ui/Surface';

type ResourceRequest = {
  // `id` is the numeric identity column; `requestId` is the uuid every
  // /api/requests/resource/{id} route matches on. This page used to send `id`,
  // which always 404'd — fixed while converting the page to SSR.
  id: number;
  requestId: string;
  siteId: string;
  requestType: 'Labour' | 'Materials' | 'Money' | 'Machinery';
  details: string;
  reason: string;
  status: 'Pending' | 'Approved' | 'Declined';
  requestedBy: string;
};

const TYPE_ICONS: Record<ResourceRequest['requestType'], LucideIcon> = {
  Labour: HardHat,
  Materials: Package,
  Money: Wallet,
  Machinery: Factory,
};

const TONES = { Pending: 'pending', Approved: 'done', Declined: 'blocked' } as const;

export function ResourceRequestsPageClient({
  initialRequests,
}: {
  initialRequests: ResourceRequest[];
}) {
  // Seeded from the server render so the first paint shows real rows instead
  // of "Loading…"; SWR still revalidates once on mount (audit F16).
  const { data: result, mutate } = useApiResult<ResourceRequest[]>('/api/requests/resource', {
    fallbackData: { ok: true, data: initialRequests, status: 200 } as ClientResult<ResourceRequest[]>,
  });
  // One Idempotency-Key per submission: a retry of the same data cannot save twice.
  const [idemKeys] = useState(createIdempotencyKeys);
  const [pendingId, setPendingId] = useState<string | null>(null);

  async function load() {
    await mutate();
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const body = JSON.stringify({
      siteId: String(fd.get('siteId') ?? ''),
      type: String(fd.get('type') ?? ''),
      details: String(fd.get('details') ?? ''),
      reason: String(fd.get('reason') ?? ''),
    });
    const next = await requestJson<ResourceRequest>('/api/requests/resource', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', [IDEMPOTENCY_HEADER]: idemKeys.keyFor(body) },
      body,
    });

    if (next.ok) {
      idemKeys.clear();
      toastSuccess('Request submitted');
      form.reset();
      await load();
      return;
    }
    toastClientError(next);
    await mutate(next, { revalidate: false });
  }

  async function review(id: string, nextStatus: 'Approved' | 'Declined') {
    setPendingId(id);
    const next = await requestJson<ResourceRequest>(`/api/requests/resource/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (next.ok) {
      toastSuccess(`Request ${nextStatus.toLowerCase()}`);
      await load();
    } else {
      toastClientError(next);
      await mutate(next, { revalidate: false });
    }
    setPendingId(null);
  }

  const items = result?.ok ? result.data : [];

  return (
    <PageStack>
      <PageHeading title="Resource Requests" subtitle="Request labour, materials, machinery, or funds" />

      {result && !result.ok && result.kind === 'endpoint_unavailable' ? (
        <ApiUnavailableBanner endpoint={result.endpoint} method={result.method} />
      ) : null}
      {result && !result.ok && result.kind !== 'endpoint_unavailable' ? (
        <ErrorNotice message={friendlyErrorMessage(result.code)} />
      ) : null}

      <div className="grid gap-card lg:grid-cols-2 lg:items-start">
        <form onSubmit={submit} className="raised grid gap-4 rounded-card p-card">
          <h2 className="text-lg font-semibold tracking-tight">New Request</h2>
          <Field id="siteId" label="Site ID">
            <TextInput id="siteId" name="siteId" required />
          </Field>
          <Field id="type" label="Resource Type">
            <Select
              id="type"
              name="type"
              defaultValue="Materials"
              options={["Labour", "Materials", "Money", "Machinery"].map((v) => ({ value: v, label: v }))}
            />
          </Field>
          <Field id="details" label="Details">
            <TextArea id="details" name="details" required minLength={10} />
          </Field>
          <Field id="reason" label="Reason">
            <TextArea id="reason" name="reason" required minLength={10} />
          </Field>
          <Button type="submit" icon={Send}>
            Submit Request
          </Button>
        </form>

        <section className="grid gap-2.5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold tracking-tight">Request Queue</h2>
            <span className="num text-sm font-semibold text-ink-muted">{items.length}</span>
          </div>

          {items.length === 0 ? (
            result?.ok ? (
              <EmptyState title="No resource requests found." />
            ) : (
              <p className="text-sm text-ink-muted">Loading…</p>
            )
          ) : (
            <ul className="grid gap-2.5">
              {items.map((request) => (
                <li key={request.requestId} className="raised-sm grid gap-3 rounded-card p-card [overflow-wrap:anywhere]">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <IconTile icon={TYPE_ICONS[request.requestType]} />
                      <div className="min-w-0">
                        <p className="font-semibold">{request.requestType}</p>
                        <p className="text-sm text-ink-muted">Site {request.siteId}</p>
                      </div>
                    </div>
                    <StatusTag tone={TONES[request.status]}>{request.status}</StatusTag>
                  </div>
                  <p>{request.details}</p>
                  <p className="text-sm text-ink-muted">
                    <span className="font-medium">Reason:</span> {request.reason}
                  </p>
                  {request.status === 'Pending' ? (
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" icon={Check} disabled={pendingId === request.requestId} onClick={() => review(request.requestId, 'Approved')}>
                        Approve
                      </Button>
                      <Button size="sm" variant="raised" icon={X} disabled={pendingId === request.requestId} onClick={() => review(request.requestId, 'Declined')}>
                        Decline
                      </Button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </PageStack>
  );
}

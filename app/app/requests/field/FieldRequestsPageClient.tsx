'use client';

import { Check, Send, Undo2, X } from 'lucide-react';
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

type FieldRequest = {
  // `id` is the numeric identity column; `fieldRequestId` is the uuid every
  // /api/requests/field/{id} route matches on. This page used to send `id`,
  // which always 404'd — fixed while converting the page to SSR.
  id: number;
  fieldRequestId: string;
  siteId: string;
  proposedName: string;
  categoryId: string;
  subcategoryId: string | null;
  fieldType: 'Number' | 'Text' | 'Dropdown';
  status: 'Pending' | 'Approved' | 'Declined';
  requestedBy: string;
};

const TONES = { Pending: 'pending', Approved: 'done', Declined: 'blocked' } as const;

export function FieldRequestsPageClient({
  initialRequests,
}: {
  initialRequests: FieldRequest[];
}) {
  // Seeded from the server render (audit F16); SWR revalidates on mount.
  const { data: result, mutate } = useApiResult<FieldRequest[]>('/api/requests/field', {
    fallbackData: { ok: true, data: initialRequests, status: 200 } as ClientResult<FieldRequest[]>,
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
    const payload: Record<string, string> = {
      siteId: String(fd.get('siteId') ?? ''),
      proposedName: String(fd.get('proposedName') ?? ''),
      categoryId: String(fd.get('categoryId') ?? ''),
      fieldType: String(fd.get('fieldType') ?? ''),
    };
    const subcategoryId = String(fd.get('subcategoryId') ?? '').trim();
    if (subcategoryId) payload.subcategoryId = subcategoryId;

    const body = JSON.stringify(payload);
    const next = await requestJson<FieldRequest>('/api/requests/field', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', [IDEMPOTENCY_HEADER]: idemKeys.keyFor(body) },
      body,
    });

    if (next.ok) {
      idemKeys.clear();
      toastSuccess('Field request submitted');
      form.reset();
      await load();
      return;
    }
    toastClientError(next);
    await mutate(next, { revalidate: false });
  }

  async function review(id: string, nextStatus: 'Approved' | 'Declined') {
    setPendingId(id);
    const next = await requestJson<FieldRequest>(`/api/requests/field/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (next.ok) {
      toastSuccess(`Field request ${nextStatus.toLowerCase()}`);
      await load();
    } else {
      toastClientError(next);
      await mutate(next, { revalidate: false });
    }
    setPendingId(null);
  }

  async function withdraw(id: string) {
    setPendingId(id);
    const next = await requestJson(`/api/requests/field/${id}`, { method: 'DELETE' });
    if (next.ok) {
      toastSuccess('Field request withdrawn');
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
      <PageHeading title="Field Requests" subtitle="Propose new fields and review pending requests" />

      {result && !result.ok && result.kind === 'endpoint_unavailable' ? (
        <ApiUnavailableBanner endpoint={result.endpoint} method={result.method} />
      ) : null}
      {result && !result.ok && result.kind !== 'endpoint_unavailable' ? (
        <ErrorNotice message={friendlyErrorMessage(result.code)} />
      ) : null}

      <div className="grid gap-card lg:grid-cols-2 lg:items-start">
        <form onSubmit={submit} className="raised grid gap-4 rounded-card p-card">
          <h2 className="text-lg font-semibold tracking-tight">Propose a Field</h2>
          <Field id="siteId" label="Site ID">
            <TextInput id="siteId" name="siteId" required />
          </Field>
          <Field id="proposedName" label="Proposed Name">
            <TextInput id="proposedName" name="proposedName" required />
          </Field>
          <Field id="categoryId" label="Category ID">
            <TextInput id="categoryId" name="categoryId" required />
          </Field>
          <Field id="subcategoryId" label="Subcategory ID (optional)">
            <TextInput id="subcategoryId" name="subcategoryId" />
          </Field>
          <Field id="fieldType" label="Field Type">
            <Select
              id="fieldType"
              name="fieldType"
              defaultValue="Text"
              options={["Text", "Number", "Dropdown"].map((v) => ({ value: v, label: v }))}
            />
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
              <EmptyState title="No field requests found." />
            ) : (
              <p className="text-sm text-ink-muted">Loading…</p>
            )
          ) : (
            <ul className="grid gap-2.5">
              {items.map((request) => (
                <li key={request.fieldRequestId} className="raised-sm grid gap-3 rounded-card p-card [overflow-wrap:anywhere]">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold">{request.proposedName}</p>
                      <p className="text-sm text-ink-muted">Site {request.siteId}</p>
                    </div>
                    <StatusTag tone={TONES[request.status]}>{request.status}</StatusTag>
                  </div>
                  <dl className="grid gap-2 rounded-control bg-well p-3 text-sm sm:grid-cols-3">
                    {[
                      ['Type', request.fieldType],
                      ['Category', request.categoryId],
                      ['Subcat', request.subcategoryId ?? '—'],
                    ].map(([term, value]) => (
                      <div key={term} className="min-w-0">
                        <dt className="text-xs text-ink-muted">{term}</dt>
                        <dd className="font-medium">{value}</dd>
                      </div>
                    ))}
                  </dl>
                  {request.status === 'Pending' ? (
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" icon={Check} disabled={pendingId === request.fieldRequestId} onClick={() => review(request.fieldRequestId, 'Approved')}>
                        Approve
                      </Button>
                      <Button size="sm" variant="raised" icon={X} disabled={pendingId === request.fieldRequestId} onClick={() => review(request.fieldRequestId, 'Declined')}>
                        Decline
                      </Button>
                      <Button size="sm" variant="raised" icon={Undo2} disabled={pendingId === request.fieldRequestId} onClick={() => withdraw(request.fieldRequestId)}>
                        Withdraw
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

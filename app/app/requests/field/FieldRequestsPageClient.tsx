'use client';

import { useState, type FormEvent } from 'react';

import { FieldReviewCard, type FieldRequest } from '@/components/requests/FieldReviewCard';
import { ReviewQueue } from '@/components/requests/ReviewQueue';
import { useReviewQueue } from '@/components/requests/useReviewQueue';
import { Button } from '@/components/ui/Button';
import { Field, TextInput } from '@/components/ui/Field';
import { PageHeading, SectionHeading } from '@/components/ui/page-primitives';
import { Segmented } from '@/components/ui/Segmented';
import { Select } from '@/components/ui/Select';
import { Card } from '@/components/ui/Surface';
import { requestJson } from '@/lib/http/client';
import { createIdempotencyKeys, IDEMPOTENCY_HEADER } from '@/lib/http/idempotencyKey';
import { useApiResult } from '@/lib/http/useApiQuery';
import { toastClientError, toastSuccess } from '@/lib/ui/toast';

type SiteOption = { siteId: string; name: string };
type CategoryOption = { categoryId: string; name: string };

// Every /api/requests/field/{id} route matches on this uuid, not the numeric id.
const idOf = (request: FieldRequest) => request.fieldRequestId;

export function FieldRequestsPageClient({
  initialRequests,
  sites,
  categories,
}: {
  initialRequests: FieldRequest[];
  sites: SiteOption[];
  categories: CategoryOption[];
}) {
  const queue = useReviewQueue('/api/requests/field', initialRequests, idOf);
  const [withdrawing, setWithdrawing] = useState<string | null>(null);
  const siteName = (id: string) => sites.find((site) => site.siteId === id)?.name ?? 'Archived site';

  async function withdraw(id: string) {
    setWithdrawing(id);
    const result = await requestJson(`/api/requests/field/${id}`, { method: 'DELETE' });
    setWithdrawing(null);
    if (!result.ok) {
      toastClientError(result);
      return;
    }
    toastSuccess('Field request withdrawn');
    queue.reload();
  }

  return (
    <>
      <PageHeading title="Field requests" subtitle="New fields for the forms" />
      <div className="cols">
        <div>
          <ReviewQueue queue={queue} idOf={idOf} emptyHint="New field requests show here">
            {(request) => (
              <FieldReviewCard
                request={request}
                place={siteName(request.siteId)}
                saving={queue.savingId === idOf(request) || withdrawing === idOf(request)}
                onReview={(status, merge) => void queue.review(idOf(request), status, merge)}
                onWithdraw={() => void withdraw(idOf(request))}
              />
            )}
          </ReviewQueue>
        </div>
        <div>
          <ProposeField sites={sites} categories={categories} onSent={queue.reload} />
        </div>
      </div>
    </>
  );
}

function ProposeField({ sites, categories, onSent }: { sites: SiteOption[]; categories: CategoryOption[]; onSent: () => void }) {
  // One Idempotency-Key per submission: a retry of the same data cannot save twice.
  const [idemKeys] = useState(createIdempotencyKeys);
  const [siteId, setSiteId] = useState('');
  const [proposedName, setProposedName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subcategoryId, setSubcategoryId] = useState('');
  const [fieldType, setFieldType] = useState<FieldRequest['fieldType']>('Text');
  const [tried, setTried] = useState(false);
  const [sending, setSending] = useState(false);
  const { data: treeRes } = useApiResult<{ subcategories: { subcategoryId: string; name: string }[] }>(
    categoryId ? `/api/forms/categories/${categoryId}` : null,
  );
  const tree = treeRes?.ok ? treeRes.data : undefined;

  const errors = {
    site: siteId ? null : 'Choose a site',
    name: proposedName.trim() ? null : 'Give the field a name',
    category: categoryId ? null : 'Choose a category',
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    setTried(true);
    const first = Object.entries(errors).find(([, message]) => message)?.[0];
    if (first) {
      document.getElementById(`field-${first}`)?.focus();
      return;
    }
    const body = JSON.stringify({
      siteId,
      proposedName: proposedName.trim(),
      categoryId,
      fieldType,
      subcategoryId: subcategoryId || undefined,
    });
    setSending(true);
    const result = await requestJson<FieldRequest>('/api/requests/field', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', [IDEMPOTENCY_HEADER]: idemKeys.keyFor(body) },
      body,
    });
    setSending(false);
    if (!result.ok) {
      toastClientError(result); // What was typed stays for another try.
      return;
    }
    idemKeys.clear();
    toastSuccess('Field request sent');
    setProposedName('');
    setTried(false);
    onSent();
  }

  return (
    <Card>
      <form onSubmit={submit} noValidate className="grid gap-card">
        <SectionHeading>Propose a field</SectionHeading>
        <Field id="field-name" label="Name" error={tried ? errors.name : null}>
          <TextInput id="field-name" value={proposedName} onChange={(event) => setProposedName(event.target.value)} maxLength={100} />
        </Field>
        <Segmented
          label="Kind of answer"
          value={fieldType}
          onChange={setFieldType}
          options={[
            { value: 'Text', label: 'Text' },
            { value: 'Number', label: 'Number' },
            { value: 'Dropdown', label: 'List' },
          ]}
        />
        <Field id="field-site" label="Site" error={tried ? errors.site : null}>
          <Select
            id="field-site"
            value={siteId}
            onChange={setSiteId}
            options={[{ value: '', label: 'Choose a site' }, ...sites.map((site) => ({ value: site.siteId, label: site.name }))]}
          />
        </Field>
        <Field id="field-category" label="Category" error={tried ? errors.category : null}>
          <Select
            id="field-category"
            value={categoryId}
            onChange={(value) => {
              setCategoryId(value);
              setSubcategoryId('');
            }}
            options={[
              { value: '', label: 'Choose a category' },
              ...categories.map((category) => ({ value: category.categoryId, label: category.name })),
            ]}
          />
        </Field>
        {tree && tree.subcategories.length > 0 && (
          <Field id="field-subcategory" label="Only for one type (optional)">
            <Select
              id="field-subcategory"
              value={subcategoryId}
              onChange={setSubcategoryId}
              options={[
                { value: '', label: 'Every type' },
                ...tree.subcategories.map((sub) => ({ value: sub.subcategoryId, label: sub.name })),
              ]}
            />
          </Field>
        )}
        <Button type="submit" loading={sending}>
          Send request
        </Button>
      </form>
    </Card>
  );
}

'use client';

import { useEffect, useMemo, useOptimistic, useState } from 'react';

import { ApiUnavailableBanner } from '@/components/ui/ApiUnavailableBanner';
import { requestJson, type ClientResult } from '@/lib/http/client';
import { toastClientError, toastSuccess } from '@/lib/ui/toast';
import { Field } from '@/components/ui/Field';
import { Select } from "@/components/ui/Select";

import { Queue, ReviewButtons, ReviewCard } from './ReviewCard';

export type FieldRequest = {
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

type Category = { categoryId: string; name: string };
type Subcategory = { subcategoryId: string; name: string; categoryId: string };

const REVIEW_PREFIXES = ['[Category Review]', '[Subcategory Review]'] as const;

function isDuplicateReview(request: FieldRequest) {
  return REVIEW_PREFIXES.some((prefix) => request.proposedName.startsWith(prefix));
}

// Extracted from the approvals page (audit F12). Owns BOTH field-request
// surfaces because they read the same list: the duplicate-review queue (which
// also needs the category tree for merge targets) and the ordinary field
// requests. Endpoints, methods, bodies and toast copy are the originals.
export function FieldRequests({ initialRequests }: { initialRequests: FieldRequest[] }) {
  // Seeded from the server render so the queue is in the first paint (audit
  // F16); the mount-time load() below still revalidates.
  const [result, setResult] = useState<ClientResult<FieldRequest[]> | null>(
    { ok: true, data: initialRequests, status: 200 } as ClientResult<FieldRequest[]>,
  );
  const [categoriesResult, setCategoriesResult] = useState<ClientResult<Category[]> | null>(null);
  const [subcategoryMap, setSubcategoryMap] = useState<Record<string, Subcategory[]>>({});
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [mergeCategory, setMergeCategory] = useState<Record<string, string>>({});
  const [mergeSubcategory, setMergeSubcategory] = useState<Record<string, string>>({});

  const [optimistic, applyOptimistic] = useOptimistic(
    result?.ok ? result.data : ([] as FieldRequest[]),
    (current, action: { fieldRequestId: string; status: 'Approved' | 'Declined' }) =>
      current.map((item) =>
        item.fieldRequestId === action.fieldRequestId ? { ...item, status: action.status } : item,
      ),
  );

  async function load() {
    const [field, categories] = await Promise.all([
      requestJson<FieldRequest[]>('/api/requests/field'),
      requestJson<Category[]>('/api/forms/categories'),
    ]);
    setResult(field);
    setCategoriesResult(categories);

    if (categories.ok) {
      const rows = await Promise.all(
        categories.data.map(async (category) => {
          const tree = await requestJson<{ subcategories: Subcategory[] }>(
            `/api/forms/categories/${category.categoryId}`,
          );
          return { id: category.categoryId, subs: tree.ok ? tree.data.subcategories : [] };
        }),
      );
      const nextMap: Record<string, Subcategory[]> = {};
      for (const row of rows) nextMap[row.id] = row.subs;
      setSubcategoryMap(nextMap);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function review(
    fieldRequestId: string,
    status: 'Approved' | 'Declined',
    options?: { mergeTargetCategoryId?: string; mergeTargetSubcategoryId?: string },
  ) {
    applyOptimistic({ fieldRequestId, status });
    setPendingId(fieldRequestId);
    const next = await requestJson(`/api/requests/field/${fieldRequestId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status,
        mergeTargetCategoryId: options?.mergeTargetCategoryId,
        mergeTargetSubcategoryId: options?.mergeTargetSubcategoryId,
      }),
    });
    if (next.ok) {
      toastSuccess(`Field request ${status.toLowerCase()}`);
      await load();
    } else {
      toastClientError(next);
      setResult(next as ClientResult<FieldRequest[]>);
    }
    setPendingId(null);
  }

  // The duplicate-review queue reads the server list (not the optimistic one),
  // matching the original page.
  const reviewRequests = useMemo(
    () => (result?.ok ? result.data.filter(isDuplicateReview) : []),
    [result],
  );

  const normalRequests = useMemo(
    () => (result?.ok ? optimistic.filter((item) => !isDuplicateReview(item)) : []),
    [result, optimistic],
  );

  return (
    <>
      {result && !result.ok && result.kind === 'endpoint_unavailable' ? (
        <div className="lg:col-span-2">
          <ApiUnavailableBanner endpoint={result.endpoint} method={result.method} />
        </div>
      ) : null}

      <Queue
        title="Category/Subcategory Duplicate Reviews"
        empty={reviewRequests.length === 0 ? 'No duplicate review requests' : null}
      >
        {reviewRequests.map((request) => {
          const isSub = request.proposedName.startsWith('[Subcategory Review]');
          const selectedCategory = mergeCategory[request.fieldRequestId] ?? '';
          const subs = selectedCategory ? (subcategoryMap[selectedCategory] ?? []) : [];
          return (
            <ReviewCard
              key={request.fieldRequestId}
              title={request.proposedName}
              subtitle={`Site ${request.siteId}`}
              status={request.status}
            >
              {request.status === 'Pending' ? (
                <>
                  <Field id={`merge-category-${request.fieldRequestId}`} label="Merge category">
                    <Select
                      id={`merge-category-${request.fieldRequestId}`}
                      value={selectedCategory}
                      onChange={(value) => setMergeCategory((prev) => ({ ...prev, [request.fieldRequestId]: value }))}
                      aria-label="Merge category"
                      options={[
                        { value: "", label: "Choose merge category" },
                        ...(categoriesResult?.ok
                          ? categoriesResult.data.map((category) => ({ value: category.categoryId, label: category.name }))
                          : []),
                      ]}
                    />
                  </Field>
                  {isSub ? (
                    <Field id={`merge-subcategory-${request.fieldRequestId}`} label="Merge subcategory">
                      <Select
                        id={`merge-subcategory-${request.fieldRequestId}`}
                        value={mergeSubcategory[request.fieldRequestId] ?? ''}
                        onChange={(value) => setMergeSubcategory((prev) => ({ ...prev, [request.fieldRequestId]: value }))}
                        aria-label="Merge subcategory"
                        options={[
                          { value: "", label: "Choose merge subcategory" },
                          ...subs.map((sub) => ({ value: sub.subcategoryId, label: sub.name })),
                        ]}
                      />
                    </Field>
                  ) : null}
                  <ReviewButtons
                    saving={pendingId === request.fieldRequestId}
                    onApprove={() => review(request.fieldRequestId, 'Approved')}
                    onDecline={() => review(request.fieldRequestId, 'Declined', {
                      mergeTargetCategoryId: mergeCategory[request.fieldRequestId],
                      mergeTargetSubcategoryId: isSub ? mergeSubcategory[request.fieldRequestId] : undefined,
                    })}
                    declineLabel="Decline + Merge"
                  />
                </>
              ) : null}
            </ReviewCard>
          );
        })}
      </Queue>

      <Queue title="Field requests" empty={normalRequests.length === 0 ? 'No field requests' : null}>
        {normalRequests.map((request) => (
          <ReviewCard
            key={request.fieldRequestId}
            title={request.proposedName}
            subtitle={`Site ${request.siteId}`}
            status={request.status}
          >
            <p className="text-sm text-ink-muted">
              Type: {request.fieldType} • Category: {request.categoryId}
            </p>
            {request.status === 'Pending' ? (
              <ReviewButtons
                saving={pendingId === request.fieldRequestId}
                onApprove={() => review(request.fieldRequestId, 'Approved')}
                onDecline={() => review(request.fieldRequestId, 'Declined')}
              />
            ) : null}
          </ReviewCard>
        ))}
      </Queue>
    </>
  );
}

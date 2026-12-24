'use client';

import { useEffect, useOptimistic, useState } from 'react';

import { ApiUnavailableBanner } from '@/components/ui/ApiUnavailableBanner';
import { requestJson, type ClientResult } from '@/lib/http/client';
import { toastClientError, toastSuccess } from '@/lib/ui/toast';

import { Queue, ReviewButtons, ReviewCard } from './ReviewCard';

export type ResourceRequest = {
  id: number;
  requestId: string;
  siteId: string;
  requestType: 'Labour' | 'Materials' | 'Money' | 'Machinery';
  details: string;
  reason: string;
  status: 'Pending' | 'Approved' | 'Declined';
  requestedBy: string;
};

// Extracted from the 337-line approvals page (audit F12). The fetch, the
// optimistic reducer and the review handler are the originals — endpoint,
// method, body and toast copy are unchanged.
export function ResourceRequests({ initialRequests }: { initialRequests: ResourceRequest[] }) {
  // Seeded from the server render so the queue is in the first paint (audit
  // F16); the mount-time load() below still revalidates.
  const [result, setResult] = useState<ClientResult<ResourceRequest[]> | null>(
    { ok: true, data: initialRequests, status: 200 } as ClientResult<ResourceRequest[]>,
  );
  const [pendingId, setPendingId] = useState<string | null>(null);

  const [optimistic, applyOptimistic] = useOptimistic(
    result?.ok ? result.data : ([] as ResourceRequest[]),
    (current, action: { requestId: string; status: 'Approved' | 'Declined' }) =>
      current.map((item) =>
        item.requestId === action.requestId ? { ...item, status: action.status } : item,
      ),
  );

  async function load() {
    setResult(await requestJson<ResourceRequest[]>('/api/requests/resource'));
  }

  useEffect(() => {
    void load();
  }, []);

  async function review(requestId: string, status: 'Approved' | 'Declined') {
    applyOptimistic({ requestId, status });
    setPendingId(requestId);
    const next = await requestJson(`/api/requests/resource/${requestId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (next.ok) {
      toastSuccess(`Resource request ${status.toLowerCase()}`);
      await load();
    } else {
      toastClientError(next);
      setResult(next as ClientResult<ResourceRequest[]>);
    }
    setPendingId(null);
  }

  return (
    <Queue title="Resource requests" empty={result?.ok && optimistic.length === 0 ? 'No resource requests' : null}>
      {result && !result.ok && result.kind === 'endpoint_unavailable' ? (
        <ApiUnavailableBanner endpoint={result.endpoint} method={result.method} />
      ) : null}

      {result?.ok ? optimistic.map((request) => (
        <ReviewCard key={request.requestId} title={request.requestType} subtitle={`Site ${request.siteId}`} status={request.status}>
          <p>{request.details}</p>
          {request.status === 'Pending' ? (
            <ReviewButtons
              saving={pendingId === request.requestId}
              onApprove={() => review(request.requestId, 'Approved')}
              onDecline={() => review(request.requestId, 'Declined')}
            />
          ) : null}
        </ReviewCard>
      )) : null}
    </Queue>
  );
}

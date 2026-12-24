'use client';

import { useEffect, useOptimistic, useState } from 'react';

import { ApiUnavailableBanner } from '@/components/ui/ApiUnavailableBanner';
import { requestJson, type ClientResult } from '@/lib/http/client';
import { toastClientError, toastSuccess } from '@/lib/ui/toast';

import { Queue, ReviewButtons, ReviewCard } from './ReviewCard';

export type Transfer = {
  id: number;
  transferId: string;
  fromSiteId: string;
  toSiteId: string;
  // Widened to match the resource_transfers column: the original component
  // typed only Labour|Materials, but Money and Machinery are valid values too.
  resourceType: 'Labour' | 'Materials' | 'Money' | 'Machinery';
  status: 'Pending' | 'Approved' | 'Declined';
  quantity: string;
  remarks: string | null;
  requestedByUserId: string;
};

// Extracted from the approvals page (audit F12). Endpoint, method, body and
// toast copy are the originals.
export function TransferApprovals({ initialTransfers }: { initialTransfers: Transfer[] }) {
  // Seeded from the server render so the queue is in the first paint (audit
  // F16); the mount-time load() below still revalidates.
  const [result, setResult] = useState<ClientResult<Transfer[]> | null>(
    { ok: true, data: initialTransfers, status: 200 } as ClientResult<Transfer[]>,
  );
  const [pendingId, setPendingId] = useState<string | null>(null);

  const [optimistic, applyOptimistic] = useOptimistic(
    result?.ok ? result.data : ([] as Transfer[]),
    (current, action: { transferId: string; status: 'Approved' | 'Declined' }) =>
      current.map((item) =>
        item.transferId === action.transferId ? { ...item, status: action.status } : item,
      ),
  );

  async function load() {
    setResult(await requestJson<Transfer[]>('/api/transfers'));
  }

  useEffect(() => {
    void load();
  }, []);

  async function review(transferId: string, status: 'Approved' | 'Declined') {
    applyOptimistic({ transferId, status });
    setPendingId(transferId);
    const next = await requestJson(`/api/transfers/${transferId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (next.ok) {
      toastSuccess(`Transfer ${status.toLowerCase()}`);
      await load();
    } else {
      toastClientError(next);
      setResult(next as ClientResult<Transfer[]>);
    }
    setPendingId(null);
  }

  return (
    <Queue title="Transfer requests" empty={result?.ok && optimistic.length === 0 ? 'No transfer requests' : null}>
      {result && !result.ok && result.kind === 'endpoint_unavailable' ? (
        <ApiUnavailableBanner endpoint={result.endpoint} method={result.method} />
      ) : null}

      {result?.ok ? optimistic.map((transfer) => (
        <ReviewCard key={transfer.transferId} title={`${transfer.resourceType} Transfer`} subtitle={`${transfer.fromSiteId} → ${transfer.toSiteId}`} status={transfer.status}>
          <p>
              Qty: {transfer.quantity}{transfer.remarks ? ` • ${transfer.remarks}` : ''}
            </p>
          {transfer.status === 'Pending' ? (
            <ReviewButtons
              saving={pendingId === transfer.transferId}
              onApprove={() => review(transfer.transferId, 'Approved')}
              onDecline={() => review(transfer.transferId, 'Declined')}
            />
          ) : null}
        </ReviewCard>
      )) : null}
    </Queue>
  );
}

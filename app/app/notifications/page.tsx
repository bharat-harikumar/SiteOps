'use client';

import { AMOUNT_MASK, Amount } from '@/components/ui/Amount';
import { CheckCheck, ClipboardCheck, Megaphone, TriangleAlert, Wallet, type LucideIcon } from 'lucide-react';
import { startTransition, useOptimistic, useState } from 'react';
import { mutate as globalMutate } from 'swr';

import { ApiUnavailableBanner } from '@/components/ui/ApiUnavailableBanner';
import { useLastData } from '@/components/catalog/useLastData';
import { PushOptIn } from '@/components/pwa/PushOptIn';
import { Button } from '@/components/ui/Button';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { StatusTag } from '@/components/ui/StatusTag';
import { IconTile } from '@/components/ui/Surface';
import { EmptyState, ErrorNotice, PageHeading, Skeleton } from '@/components/ui/page-primitives';
import { requestJson } from '@/lib/http/client';
import { UNREAD_BADGE_KEY } from '@/lib/http/notificationsKeys';
import { useApiResult } from '@/lib/http/useApiQuery';
import { toastClientError, toastSuccess } from '@/lib/ui/toast';
import { ago } from '@/lib/ui/ago';

type Notification = {
  id: string;
  type: 'approval' | 'budget_alert' | 'incident' | 'system';
  title: string;
  message: string;
  readAt: string | null;
  linkToView: string | null;
  createdAt: string;
};

type NotificationsResponse = {
  items: Notification[];
  total: number;
  limit: number;
  offset: number;
};

const TYPE_ICONS: Record<Notification['type'], LucideIcon> = {
  approval: ClipboardCheck,
  budget_alert: Wallet,
  incident: TriangleAlert,
  system: Megaphone,
};

export default function NotificationsPage() {
  const { data: result, mutate } = useApiResult<NotificationsResponse>(
    '/api/notifications?limit=50&offset=0&unreadOnly=false',
  );
  const [refreshing, setRefreshing] = useState(false);
  const data = useLastData(result);
  const [items, applyOptimistic] = useOptimistic(
    data?.items ?? ([] as Notification[]),
    (current, action: { kind: 'mark-one'; id: string } | { kind: 'mark-all' }) => {
      if (action.kind === 'mark-all') {
        return current.map((item) =>
          item.readAt ? item : { ...item, readAt: new Date().toISOString() },
        );
      }
      return current.map((item) =>
        item.id === action.id ? { ...item, readAt: new Date().toISOString() } : item,
      );
    },
  );

  // An optimistic change only holds inside a transition; it drops back by itself if the save fails.
  function markRead(id: string) {
    setRefreshing(true);
    startTransition(async () => {
      applyOptimistic({ kind: 'mark-one', id });
      const next = await requestJson(`/api/notifications/${id}`, { method: 'PATCH' });
      if (next.ok) {
        toastSuccess('Marked as read');
        await mutate();
        // Refresh the header unread badge (separate SWR key) now that the count dropped.
        void globalMutate(UNREAD_BADGE_KEY);
      } else {
        toastClientError(next);
      }
      setRefreshing(false);
    });
  }

  function markAllRead() {
    setRefreshing(true);
    startTransition(async () => {
      applyOptimistic({ kind: 'mark-all' });
      const next = await requestJson('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markAllRead: true }),
      });
      if (next.ok) {
        toastSuccess('All alerts marked as read');
        await mutate();
        // All read, so the header badge goes to zero without a refetch.
        void globalMutate(UNREAD_BADGE_KEY, { total: 0 }, { revalidate: false });
      } else {
        toastClientError(next);
      }
      setRefreshing(false);
    });
  }

  const unreadCount = items.filter((item) => !item.readAt).length;
  const summary = !data
    ? '\u00a0'
    : unreadCount === 0
      ? 'Nothing unread'
      : unreadCount === 1
        ? '1 unread alert'
        : `${unreadCount} unread alerts`;

  return (
    <div className="flex flex-col gap-card">
      <PageHeading title="Alerts" subtitle={summary} />

      <div className="flex flex-wrap justify-end gap-2">
        <PushOptIn />
        <Button variant="raised" size="sm" icon={CheckCheck} onClick={markAllRead} disabled={refreshing || unreadCount === 0}>
          Mark all read
        </Button>
      </div>

      {result && !result.ok && result.kind === 'endpoint_unavailable' ? (
        <ApiUnavailableBanner endpoint={result.endpoint} method={result.method} />
      ) : null}
      {result && !result.ok && result.kind !== 'endpoint_unavailable' ? (
        <ErrorNotice message="Could not load your alerts." onRetry={() => void mutate()} />
      ) : null}

      {!data ? (
        !result ? (
          <div role="status" aria-busy="true" aria-label="Loading alerts" className="grid gap-row">
            {[0, 1, 2, 3].map((row) => (
              <Skeleton key={row} className="h-28" />
            ))}
          </div>
        ) : null
      ) : items.length === 0 ? (
        <EmptyState title="No alerts yet" />
      ) : (
        <ul className="grid gap-row">
          {items.map((notification) => {
            const unread = !notification.readAt;
            return (
              <li key={notification.id} className="raised-sm flex items-start gap-3.25 rounded-row px-3.5 py-3">
                <IconTile icon={TYPE_ICONS[notification.type] ?? Megaphone} />
                <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className={`leading-tight ${unread ? 'font-semibold' : 'font-medium text-ink-muted'}`}>{notification.title}</h2>
                    {unread ? <StatusTag tone="active">New</StatusTag> : null}
                  </div>
                  <p className="mt-1 text-sm text-ink-muted">
                    {/* Budget alerts carry the spend and budget in their text
                        (app/api/entries/expenses/route.ts), so mask the message. */}
                    {notification.type === 'budget_alert' ? (
                      <Amount mask={`Site spend is at ${AMOUNT_MASK} of budget ${AMOUNT_MASK}`}>
                        {notification.message}
                      </Amount>
                    ) : (
                      notification.message
                    )}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">{ago(notification.createdAt)}</p>
                  {(notification.linkToView || unread) && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {notification.linkToView ? (
                        <ButtonLink href={notification.linkToView} variant="raised" size="sm" aria-label={`Open: ${notification.title}`}>
                          Open
                        </ButtonLink>
                      ) : null}
                      {unread ? (
                        <Button variant="link" size="sm" disabled={refreshing} onClick={() => markRead(notification.id)}>
                          Mark read
                        </Button>
                      ) : null}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

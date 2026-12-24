'use client';

import { createBrowserClient } from '@supabase/ssr';
import { useEffect, useMemo, useRef, useState } from 'react';

import { Button } from '@/components/ui/Button';
import { ListRow } from '@/components/ui/ListRow';
import { StatusTag } from '@/components/ui/StatusTag';
import { TypeIcon } from '@/components/ui/TypeIcon';
import { EmptyState, ErrorNotice, PageHeading } from '@/components/ui/page-primitives';
import { useApiResult } from '@/lib/http/useApiQuery';
import type { ActivityItem } from '@/lib/types/domain';
import { ago } from '@/lib/ui/ago';

type FeedState =
  | { kind: 'loading' }
  | { kind: 'ready' }
  | { kind: 'error' };

type RealtimeInsertPayload = { new: Record<string, unknown> };

const FEED_SOURCES = [
  { table: 'labour_entries', type: 'labour' as const, idField: 'labour_entry_id' },
  { table: 'material_entries', type: 'material' as const, idField: 'material_entry_id' },
  { table: 'machinery_entries', type: 'machinery' as const, idField: 'machinery_entry_id' },
  { table: 'expense_entries', type: 'expense' as const, idField: 'expense_entry_id' },
  { table: 'incident_reports', type: 'incident' as const, idField: 'incident_report_id' },
];

const TYPE_NAMES: Record<ActivityItem['type'], string> = {
  labour: 'Labour',
  material: 'Material',
  machinery: 'Machinery',
  expense: 'Expense',
  incident: 'Incident',
};

// Further down than this, the reader is in the middle of the list.
const SCROLLED = 40;
const KEEP = 200;

function toActivityItem(payload: RealtimeInsertPayload, type: ActivityItem['type'], idField: string): ActivityItem | null {
  const row = payload.new;
  const id = typeof row[idField] === 'string' ? row[idField] : null;
  const siteId = typeof row.site_id === 'string' ? row.site_id : null;
  const createdAt = typeof row.created_at === 'string' ? row.created_at : null;
  if (!id || !siteId || !createdAt) return null;
  return { id, siteId, type, createdAt };
}

export default function AdminLiveFeedPage() {
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  // New rows wait here while the reader is scrolled down, so the list never moves under them.
  const [waiting, setWaiting] = useState<ActivityItem[]>([]);
  const waitingRef = useRef<ActivityItem[]>([]);
  const [state, setState] = useState<FeedState>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [, setMinute] = useState(0);
  const { data: sites } = useApiResult<{ siteId: string; name: string }[]>('/api/sites');
  const siteName = (id: string) => (sites?.ok ? sites.data.find((s) => s.siteId === id)?.name : undefined) ?? 'A site';

  const supabase = useMemo(() => {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!supabaseUrl || !supabaseKey) return null;
    return createBrowserClient(supabaseUrl, supabaseKey);
  }, []);

  function showWaiting() {
    const rows = waitingRef.current;
    if (rows.length === 0) return;
    waitingRef.current = [];
    setWaiting([]);
    setActivities((prev) => [...rows, ...prev].slice(0, KEEP));
  }

  useEffect(() => {
    const onScroll = () => {
      if (window.scrollY <= SCROLLED) showWaiting();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    // Keeps "5 min ago" moving.
    const tick = window.setInterval(() => setMinute((n) => n + 1), 60_000);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.clearInterval(tick);
    };
  }, []);

  useEffect(() => {
    if (!supabase) {
      setState({ kind: 'error' });
      return;
    }

    const channel = supabase.channel('admin-live-feed');
    FEED_SOURCES.forEach((source) => {
      channel.on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: source.table },
        (payload) => {
          const item = toActivityItem(payload as RealtimeInsertPayload, source.type, source.idField);
          if (!item) return;
          if (window.scrollY > SCROLLED) {
            waitingRef.current = [item, ...waitingRef.current].slice(0, KEEP);
            setWaiting(waitingRef.current);
          } else {
            setActivities((prev) => [item, ...prev].slice(0, KEEP));
          }
        },
      );
    });

    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        setState({ kind: 'ready' });
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        setState({ kind: 'error' });
      }
    });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabase, attempt]);

  return (
    <div className="flex flex-col gap-card">
      <PageHeading title="Live feed" subtitle="As it happens" />
      <div role="status">
        <StatusTag tone={state.kind === 'ready' ? 'active' : state.kind === 'loading' ? 'pending' : 'blocked'}>
          {state.kind === 'ready' ? 'Live' : state.kind === 'loading' ? 'Connecting' : 'Offline'}
        </StatusTag>
      </div>

      {state.kind === 'error' ? (
        <ErrorNotice
          message="The live feed is not connected."
          onRetry={
            supabase
              ? () => {
                  setState({ kind: 'loading' });
                  setAttempt((n) => n + 1);
                }
              : undefined
          }
        />
      ) : null}

      {waiting.length > 0 && (
        <div className="sticky top-(--header-h) z-10 flex justify-center">
          <Button
            size="sm"
            onClick={() => {
              window.scrollTo({ top: 0 });
              showWaiting();
            }}
          >
            {waiting.length === 1 ? 'Show 1 new entry' : `Show ${waiting.length} new entries`}
          </Button>
        </div>
      )}

      {activities.length === 0 && state.kind !== 'error' ? (
        <EmptyState
          title={state.kind === 'loading' ? 'Connecting…' : 'Nothing new yet'}
          hint="Entries show here as they are logged"
        />
      ) : null}

      <ul aria-live="polite" aria-relevant="additions" className="grid gap-row">
        {activities.map((activity) => (
          <li key={`${activity.type}-${activity.id}`}>
            <ListRow
              leading={<TypeIcon type={activity.type} />}
              title={`${TYPE_NAMES[activity.type]} entry`}
              subtitle={`${siteName(activity.siteId)}, ${ago(activity.createdAt)}`}
              href={`/app/sites/${activity.siteId}`}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

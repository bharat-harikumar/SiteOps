'use client';

import { useEffect, useRef, useState } from 'react';

import { CREW_ROW_LIMIT, weekCrew, weekDates } from '@/components/operations/weekCrew';
import { Card } from '@/components/ui/Surface';
import { CapsuleBars } from '@/components/ui/marks/CapsuleBars';
import { useApiQuery } from '@/lib/http/useApiQuery';
import type { LabourEntryRow } from '@/lib/types/entry';
import { parseDateValue } from '@/lib/ui/localDate';
import { useLocalToday } from '@/lib/ui/useLocalToday';

/**
 * People logged on each of the last seven days. Last on the page and loaded only
 * when scrolled near, so it costs nothing until looked for. If the figures would
 * be missing or short, it is left out rather than shown wrong.
 */
export function WeekCrew({ siteId }: { siteId: string }) {
  const today = useLocalToday();
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setNear(true);
      },
      { rootMargin: '200px' },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  const { data } = useApiQuery<LabourEntryRow[]>(
    near && today
      ? `/api/sites/${siteId}/entries?type=labour&from=${weekDates(today)[0]}&to=${today}&limit=${CREW_ROW_LIMIT}`
      : null,
  );
  const crew = data && today ? weekCrew(data, today) : null;
  const show = crew && !crew.capped && crew.items.some((item) => item.people > 0);

  return (
    <div ref={ref}>
      {show && (
        <Card>
          <h2 className="mb-4 text-lg font-semibold tracking-tight">People this week</h2>
          <CapsuleBars
            label="People logged per day, last 7 days"
            showValues
            items={crew.items.map(({ date, people }) => ({
              key: date,
              label: date === today ? 'Today' : parseDateValue(date).toLocaleDateString('en-GB', { weekday: 'short' }),
              value: people,
              display: people || '–',
              current: date === today,
            }))}
          />
        </Card>
      )}
    </div>
  );
}

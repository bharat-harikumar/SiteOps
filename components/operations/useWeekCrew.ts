"use client";

import { useApiQuery } from "@/lib/http/useApiQuery";
import type { LabourEntryRow } from "@/lib/types/entry";
import { useLocalToday } from "@/lib/ui/useLocalToday";

import { CREW_ROW_LIMIT, weekCrew, weekDates } from "./weekCrew";

/** People logged on each of the last seven days, or null while unknown or when the list was cut short. */
export function useWeekCrew(siteId: string, load = true) {
  const today = useLocalToday();
  const { data } = useApiQuery<LabourEntryRow[]>(
    load && today
      ? `/api/sites/${siteId}/entries?type=labour&from=${weekDates(today)[0]}&to=${today}&limit=${CREW_ROW_LIMIT}`
      : null,
  );
  const crew = data && today ? weekCrew(data, today) : null;
  return crew && !crew.capped ? crew.items : null;
}

import type { StageEntry } from "@/lib/stages/progress";
import { dayName } from "@/lib/ui/localDate";

/** What the person did with the switch, and for which stage: choosing another stage leaves it behind. */
export type FinishedChoice = { stage: string; on: boolean } | null;

const find = (list: StageEntry[], stage: string) => list.find((item) => item.stage === stage);

/** The "is finished" switch under the chosen stage. None when the stage is not on the site's list. */
export function finishedSwitch(list: StageEntry[], stage: string, choice: FinishedChoice, today: string | null) {
  const listed = find(list, stage);
  if (!listed) return null;
  const on = choice?.stage === stage ? choice.on : listed.finishedOn !== null;
  if (!on || !listed.finishedOn) return { on, label: `${stage} is finished` };
  const day = dayName(listed.finishedOn, today);
  return { on, label: `Finished ${/^\d/.test(day) ? day : day.toLowerCase()}` };
}

/** What to save once the entry is in, if anything changed. A stage finished here ends on the entry's day. */
export function finishedChange(list: StageEntry[], stage: string, choice: FinishedChoice, entryDate: string): StageEntry | null {
  const listed = find(list, stage);
  if (!listed || choice?.stage !== stage || choice.on === (listed.finishedOn !== null)) return null;
  return { stage, finishedOn: choice.on ? entryDate : null };
}

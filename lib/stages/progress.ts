// How far a site is, from its stage checklist. Pure, for the server and the browser.

/** A stage on a site's list. `lastDate` is its latest entry; dates are yyyy-mm-dd. */
export type ListedStage = { stage: string; finishedOn: string | null; lastDate: string | null };
/** What is stored of it. */
export type StageEntry = Pick<ListedStage, "stage" | "finishedOn">;
export type StageChoice = { stage: string; lastDate: string | null };
export type StageCount = { finished: number; total: number };

/** All a screen needs to show a site's stages. `lastDate` is the latest entry of any kind. */
export type SiteStages = { listed: ListedStage[]; choices: StageChoice[]; lastDate: string | null };

const QUIET_DAYS = 14;
const daysBetween = (from: string, to: string) => Math.floor((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** "Other" collects what fits nowhere, so it can never be finished. */
export const isCatchAll = (stage: string) => stage.trim().toLowerCase() === "other";

export function countStages(list: Pick<ListedStage, "finishedOn">[]): StageCount {
  return { finished: list.filter((item) => item.finishedOn !== null).length, total: list.length };
}

/** Whole percent, or null when there is nothing to work it out from. */
export function progressOf(status: string, { finished, total }: StageCount): number | null {
  if (status === "Completed") return 100;
  if (total === 0) return null;
  // Rounding must not call a job done while a stage is open.
  return finished === total ? 100 : Math.min(99, Math.round((finished / total) * 100));
}

/** The unfinished stage worked on last; the earlier in the list when two share a day. */
export function currentStage(list: ListedStage[]): string | null {
  let now: ListedStage | null = null;
  for (const item of list) {
    if (item.finishedOn || !item.lastDate) continue;
    if (!now?.lastDate || item.lastDate > now.lastDate) now = item;
  }
  return now?.stage ?? null;
}

/** Started, then left for two weeks while work went on elsewhere on the site. */
export function isQuiet(lastDate: string | null, siteLastDate: string | null, today: string): boolean {
  if (!lastDate || !siteLastDate || siteLastDate <= lastDate) return false;
  return daysBetween(lastDate, today) >= QUIET_DAYS;
}

/** "3 weeks". Only for quiet stages, so never fewer than two. */
export const quietFor = (lastDate: string, today: string) => `${Math.floor(daysBetween(lastDate, today) / 7)} weeks`;

/** What to tick the first time: everything started, with quiet stages finished on their last day. */
export function suggestStages(choices: StageChoice[], siteLastDate: string | null, today: string) {
  return choices.map(({ stage, lastDate }) => ({
    stage,
    on: lastDate !== null,
    finishedOn: isQuiet(lastDate, siteLastDate, today) ? lastDate : null,
  }));
}

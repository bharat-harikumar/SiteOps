// The redesign may not touch backend code. lib/ is an allow-list, so a new
// folder there is protected until someone decides otherwise.
const ALLOWED = [
  /^lib\/(ui|pwa|nav|client|analytics|hooks)\//,
  // Owner-approved exception: the read-only daily spend for the Home tile.
  /^app\/api\/dashboard\/daily-spend\//,
  /^lib\/db\/queries\/dailySpend(\.test)?\.ts$/,
  // Runs in the browser only: how a page asks the server for something.
  /^lib\/http\/client(\.test)?\.ts$/,
  // Owner-approved exception: the Analytics query failed on every load.
  /^lib\/db\/queries\/adminAnalytics(\.test)?\.ts$/,
];
const PROTECTED = [/^app\/api\//, /^lib\//, /^proxy\.ts$/, /^drizzle\.config\.ts$/, /^scripts\/db-apply\.mts$/];

/** @param {string} path repo-relative, with forward slashes */
export function isProtected(path) {
  return PROTECTED.some((rule) => rule.test(path)) && !ALLOWED.some((rule) => rule.test(path));
}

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
  // Owner-approved exception: progress worked out from a site's stage checklist.
  /^lib\/stages\//,
  /^lib\/db\/queries\/siteStages(\.test)?\.ts$/,
  /^lib\/db\/migrations\/0030_site_stages\.sql$/,
  /^app\/api\/sites\/\[id\]\/stage-(list|finished)\//,
  /^lib\/(db\/schema|db\/scripts\/post-push|export\/tableRegistry|validation\/schemas|http\/idempotencyKey|services\/dashboard)\.(ts|sql)$/,
  /^lib\/(backup\/restoreSnapshot|auth\/siteWritable|catalog\/rewriteEntryNames)(\.test)?\.ts$/,
  /^app\/api\/forms\/subcategories\/\[id\]\/route(\.test)?\.ts$/,
  /^app\/api\/admin\/catalog\/merge\/route\.test\.ts$/,
];
const PROTECTED = [/^app\/api\//, /^lib\//, /^proxy\.ts$/, /^drizzle\.config\.ts$/, /^scripts\/db-apply\.mts$/];

/** @param {string} path repo-relative, with forward slashes */
export function isProtected(path) {
  return PROTECTED.some((rule) => rule.test(path)) && !ALLOWED.some((rule) => rule.test(path));
}

import { isProtected } from "../../scripts/lib/frontendOnly.mjs";

describe("frontend-only check", () => {
  test.each([
    "app/api/sites/route.ts",
    "lib/db/client.ts",
    "app/api/sites/[id]/route.ts",
    "app/api/admin/catalog/merge/route.ts",
    "lib/catalog/review.ts",
    "lib/http/request.ts",
    "lib/utils/formatDate.ts",
    "lib/brand-new-folder/x.ts",
    "proxy.ts",
    "app/api/dashboard/route.ts",
    "lib/db/queries/entries.ts",
    "drizzle.config.ts",
    "scripts/db-apply.mts",
    // Look-alikes of the allowed paths.
    "app/api/dashboard/daily-spend-export/route.ts",
    "lib/db/queries/dailySpend.ts.bak",
    "lib/db/queries/dailySpendTotals.ts",
    "lib/uikit/x.ts",
    "lib/ui.ts",
  ])("%s is protected", (p) => expect(isProtected(p)).toBe(true));

  test.each([
    "app/app/dashboard/page.tsx",
    "lib/ui/theme.ts",
    "lib/http/client.ts",
    "lib/pwa/userCaches.ts",
    "app/sw.ts",
    "components/tools/ToolRow.tsx",
    "app/api/dashboard/daily-spend/route.ts",
    "lib/db/queries/dailySpend.ts",
    "lib/db/queries/dailySpend.test.ts",
    "app/api/sites/[id]/stage-finished/route.ts",
    "lib/db/schema.ts",
  ])("%s may change", (p) => expect(isProtected(p)).toBe(false));
});

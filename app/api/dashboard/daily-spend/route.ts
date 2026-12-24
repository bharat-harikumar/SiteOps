import { requireSiteAccess } from "@/lib/auth/guards";
import { withStatementTimeout } from "@/lib/db/guard";
import { dailySpend } from "@/lib/db/queries/dailySpend";
import { measureDbQuery } from "@/lib/db/timing";
import { ERROR_CODES } from "@/lib/errors/codes";
import { errorResponse, successResponse } from "@/lib/errors/response";
import { withApi } from "@/lib/http/withApi";

function isCalendarDate(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  // Some engines roll 2026-02-30 into March instead of refusing it.
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
}

// Read-only: spend per day for the Home tile. The client sends its own date,
// because the server's "today" is UTC, still yesterday in India until 5:30 am.
export const GET = withApi(async ({ request, requestId }) => {
  const auth = await requireSiteAccess(request);
  if (!("session" in auth)) {
    return errorResponse(auth.error, "Authentication required", auth.status, undefined, requestId);
  }

  const to = new URL(request.url).searchParams.get("to");
  if (!isCalendarDate(to)) {
    return errorResponse(ERROR_CODES.VALIDATION_ERROR, "`to` must be a date like 2026-12-24", 400, undefined, requestId);
  }

  const data = await measureDbQuery(requestId, "dashboard.dailySpend", () =>
    withStatementTimeout((tx) => dailySpend(tx, auth.session.user, to)),
  );
  return successResponse(data, 200, requestId);
});

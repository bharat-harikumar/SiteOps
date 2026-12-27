import { assertSiteWritable } from "@/lib/auth/siteWritable";
import { invalidateSiteCache } from "@/lib/cache/invalidate";
import { withWriteTimeouts } from "@/lib/db/guard";
import { saveStageList } from "@/lib/db/queries/siteStages";
import { handleDbError } from "@/lib/errors/db";
import { successResponse } from "@/lib/errors/response";
import { parseJsonBody, validateBody } from "@/lib/http/request";
import { withApiRoute } from "@/lib/http/withApi";
import { stageListSchema } from "@/lib/validation/schemas";

type RouteCtx = { params: Promise<{ id: string }> };

// Set which work stages a site goes through, or that it has none. Anyone who
// may log entries on the site (Admin, or its Supervisor) may.
export const PUT = withApiRoute<RouteCtx>(async ({ request, requestId }, context) => {
  const { id: siteId } = await context.params;

  const writable = await assertSiteWritable({
    request,
    siteId,
    requestId,
    forbiddenMessage: "You can only choose stages for sites you supervise",
  });
  if (!writable.ok) return writable.response;

  const parsed = await parseJsonBody(request, requestId);
  if (!parsed.ok) return parsed.response;
  const validation = validateBody(stageListSchema, parsed.data, requestId);
  if (!validation.ok) return validation.response;

  try {
    await withWriteTimeouts((tx) => saveStageList(tx, { siteId, userId: writable.session.user.id, ...validation.data }));
    await invalidateSiteCache(siteId, requestId); // It holds "no stages".
    return successResponse({ total: validation.data.stages.length }, 200, requestId);
  } catch (dbError) {
    const handled = handleDbError(dbError, requestId);
    if (handled) return handled;
    throw dbError;
  }
});

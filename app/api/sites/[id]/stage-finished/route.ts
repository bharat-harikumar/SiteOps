import { can } from "@/lib/auth/capabilities";
import { assertSiteWritable } from "@/lib/auth/siteWritable";
import { withWriteTimeouts } from "@/lib/db/guard";
import { countStagesBySite, setStageFinished } from "@/lib/db/queries/siteStages";
import { ERROR_CODES } from "@/lib/errors/codes";
import { handleDbError } from "@/lib/errors/db";
import { errorResponse, successResponse } from "@/lib/errors/response";
import { KEPT_AT_HEADER } from "@/lib/http/idempotencyKey";
import { parseJsonBody, validateBody } from "@/lib/http/request";
import { withApiRoute } from "@/lib/http/withApi";
import { stageFinishedSchema } from "@/lib/validation/schemas";

type RouteCtx = { params: Promise<{ id: string }> };

// Mark one stage of a site finished, or open it again. Doing it twice is the
// same as once, so a repeated send is harmless.
export const POST = withApiRoute<RouteCtx>(async ({ request, requestId }, context) => {
  const { id: siteId } = await context.params;

  const writable = await assertSiteWritable({
    request,
    siteId,
    requestId,
    forbiddenMessage: "You can only finish stages on sites you supervise",
  });
  if (!writable.ok) return writable.response;

  const parsed = await parseJsonBody(request, requestId);
  if (!parsed.ok) return parsed.response;
  const validation = validateBody(stageFinishedSchema, parsed.data, requestId);
  if (!validation.ok) return validation.response;

  const kept = request.headers.get(KEPT_AT_HEADER);
  const keptAt = kept === null ? null : new Date(Number(kept));
  if (keptAt && !(keptAt.getTime() > 0)) {
    return errorResponse(ERROR_CODES.VALIDATION_ERROR, "Invalid time", 400, undefined, requestId);
  }

  const { stage, finishedOn } = validation.data;
  const { user } = writable.session;
  try {
    const { result, count } = await withWriteTimeouts(async (tx) => ({
      result: await setStageFinished(tx, { siteId, userId: user.id, stage, finishedOn, keptAt }),
      count: (await countStagesBySite([siteId], tx)).get(siteId),
    }));
    if (result === "not_listed") {
      return errorResponse(ERROR_CODES.CONFLICT, `"${stage}" is not on this site's stage list`, 409, undefined, requestId);
    }
    const offerCompleted =
      result === "saved" &&
      finishedOn !== null &&
      count?.finished === count?.total &&
      writable.site.status !== "Completed" &&
      can(user.role, "site:update");
    return successResponse({ saved: result === "saved", offerCompleted }, 200, requestId);
  } catch (dbError) {
    const handled = handleDbError(dbError, requestId);
    if (handled) return handled;
    throw dbError;
  }
});

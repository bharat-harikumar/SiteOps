import { eq } from "drizzle-orm";
import { z } from "zod";

import { requireAdmin, requireSiteAccess } from "@/lib/auth/guards";
import { checkOwnership } from "@/lib/auth/ownership";
import { db } from "@/lib/db/client";
import { withWriteTimeouts } from "@/lib/db/guard";
import { listFieldRequests } from "@/lib/db/queries/fieldRequests";
import { fieldRequests } from "@/lib/db/schema";
import { ERROR_CODES } from "@/lib/errors/codes";
import { handleDbError } from "@/lib/errors/db";
import { errorResponse, successResponse } from "@/lib/errors/response";
import { insertOnce, readIdempotencyKey } from "@/lib/http/idempotency";
import { parseJsonBody, validateBody } from "@/lib/http/request";
import { withApi } from "@/lib/http/withApi";

const fieldRequestSchema = z.object({
  siteId: z.string().uuid(),
  proposedName: z.string().min(1).max(100),
  categoryId: z.string().uuid(),
  subcategoryId: z.string().uuid().optional(),
  fieldType: z.enum(["Number", "Text", "Dropdown"]),
});

export const POST = withApi(async ({ request, requestId }) => {
  const auth = await requireSiteAccess(request);
  if (!("session" in auth)) {
    return errorResponse(auth.error, "Authentication required", auth.status, undefined, requestId);
  }

  const parsed = await parseJsonBody(request, requestId);
  if (!parsed.ok) return parsed.response;
  const idem = readIdempotencyKey(request, requestId);
  if (!idem.ok) return idem.response;
  const validation = validateBody(fieldRequestSchema, parsed.data, requestId);
  if (!validation.ok) return validation.response;

  const { siteId, proposedName, categoryId, subcategoryId, fieldType } = validation.data;

  const site = await db.query.sites.findFirst({
    where: (t, { eq }) => eq(t.siteId, siteId),
    columns: { supervisorId: true, archivedAt: true },
  });

  if (!site || site.archivedAt) {
    return errorResponse(ERROR_CODES.NOT_FOUND, "Site not found", 404, undefined, requestId);
  }

  if (!checkOwnership(auth.session.user, site.supervisorId)) {
    return errorResponse(ERROR_CODES.FORBIDDEN, "You can only propose fields for sites you supervise", 403, undefined, requestId);
  }

  try {
    const { row } = await insertOnce({
      key: idem.key,
      constraint: "field_requests_field_request_id_unique",
      findExisting: async (id) =>
        (await db.select().from(fieldRequests).where(eq(fieldRequests.fieldRequestId, id)).limit(1))[0],
      ownerOf: (r) => r.requestedBy,
      ownerId: auth.session.user.id,
      insert: async (fieldRequestId) => {
        const inserted = await withWriteTimeouts((tx) =>
          tx
            .insert(fieldRequests)
            .values({
              fieldRequestId,
              siteId,
              proposedName,
              categoryId,
              subcategoryId: subcategoryId ?? null,
              fieldType,
              requestedBy: auth.session.user.id,
            })
            .returning(),
        );
        return inserted[0];
      },
    });

    return successResponse(row, 201, requestId);
  } catch (dbError) {
    const handled = handleDbError(dbError, requestId);
    if (handled) return handled;
    throw dbError;
  }
});

export const GET = withApi(async ({ request, requestId }) => {
  const auth = await requireAdmin(request);
  if (!("session" in auth)) {
    return errorResponse(auth.error, "Admin access required", auth.status, undefined, requestId);
  }

  const result = await listFieldRequests();
  return successResponse(result, 200, requestId);
});

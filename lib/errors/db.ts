import { NextResponse } from "next/server";

import { CatalogChangedError } from "@/lib/catalog/lockCatalogMembers";
import { ERROR_CODES } from "@/lib/errors/codes";
import { errorResponse } from "@/lib/errors/response";
import { constraintOf, pgErrorOf } from "@/lib/errors/pg";
import { IdempotencyKeyReusedError } from "@/lib/http/idempotency";
import { logWarn } from "@/lib/logging/log";

export { isUniqueViolation, pgErrorOf } from "@/lib/errors/pg";

export function handleDbError(
  dbError: unknown,
  requestId?: string
): NextResponse | null {
  // The catalog item the entry was validated against changed before the write
  // (renamed, deactivated or deleted by an admin): a conflict the user can fix
  // by picking the item again, not a server fault.
  if (dbError instanceof CatalogChangedError) {
    return errorResponse(ERROR_CODES.CONFLICT, dbError.message, 409, undefined, requestId);
  }

  if (dbError instanceof IdempotencyKeyReusedError) {
    return errorResponse(ERROR_CODES.CONFLICT, dbError.message, 409, undefined, requestId);
  }

  const err = pgErrorOf(dbError);
  if (!err) return null;

  const constraintMessages: Record<string, string> = {
    labour_entries_site_id_fk: "Site not found",
    material_entries_site_id_fk: "Site not found",
    machinery_entries_site_id_fk: "Site not found",
    expense_entries_site_id_fk: "Site not found",
    incident_reports_site_id_fk: "Site not found",
    field_requests_site_id_fk: "Site not found",
    resource_requests_site_id_fk: "Site not found",
    resource_requests_requested_by_fk: "Request user not found",
    resource_requests_approved_by_fk: "Approver user not found",
    notifications_user_id_fk: "Notification user not found",
    user_profiles_user_id_fk: "User not found",
    field_definitions_subcategory_id_fk: "Subcategory not found",
    field_definitions_subcategory_label_uidx: "Field label already exists in this subcategory",
    users_email_unique: "Email already in use",
  };

  switch (err.code) {
    case "23503":
      logWarn(requestId ?? "unknown", "FK violation", {
        constraint: constraintOf(err),
      });
      return errorResponse(
        ERROR_CODES.CONFLICT,
        constraintMessages[constraintOf(err) ?? ""] || "Referenced record not found",
        409,
        undefined,
        requestId
      );
    case "23505":
      logWarn(requestId ?? "unknown", "Unique violation", {
        constraint: constraintOf(err),
      });
      return errorResponse(
        ERROR_CODES.CONFLICT,
        constraintMessages[constraintOf(err) ?? ""] || "Duplicate entry",
        409,
        undefined,
        requestId
      );
    case "23502":
      logWarn(requestId ?? "unknown", "Not-null violation", {
        constraint: constraintOf(err),
      });
      return errorResponse(
        ERROR_CODES.VALIDATION_ERROR,
        "Required field missing",
        400,
        undefined,
        requestId
      );
    case "23514":
      logWarn(requestId ?? "unknown", "Check violation", {
        constraint: constraintOf(err),
      });
      return errorResponse(
        ERROR_CODES.VALIDATION_ERROR,
        "Value out of allowed range",
        400,
        undefined,
        requestId
      );
    case "22003":
      // numeric field overflow: a value past a numeric(p,s) column's ceiling.
      // Validation caps should stop this first; this keeps a missed cap a 400.
      logWarn(requestId ?? "unknown", "Numeric overflow", {});
      return errorResponse(
        ERROR_CODES.VALIDATION_ERROR,
        "Value is too large",
        400,
        undefined,
        requestId
      );
    case "57014": // statement_timeout cancelled the query
    case "55P03": // lock_timeout: another transaction held the row too long
      logWarn(requestId ?? "unknown", "DB write timed out", { pgCode: err.code });
      return errorResponse(
        ERROR_CODES.SERVICE_UNAVAILABLE,
        "The server is busy, please try again",
        503,
        undefined,
        requestId
      );
    default:
      return null;
  }
}

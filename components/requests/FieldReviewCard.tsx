"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";
import { useApiResult } from "@/lib/http/useApiQuery";

import { ReviewCard } from "./ReviewCard";
import type { Decision, RequestStatus } from "./useReviewQueue";

export type FieldRequest = {
  fieldRequestId: string;
  siteId: string;
  proposedName: string;
  fieldType: "Number" | "Text" | "Dropdown";
  status: RequestStatus;
  createdAt: string | Date;
};

type Merge = { mergeTargetCategoryId?: string; mergeTargetSubcategoryId?: string };

// The server marks a new type that looks like an existing one with these.
const CATEGORY_REVIEW = "[Category Review]";
const SUBCATEGORY_REVIEW = "[Subcategory Review]";

/** A proposed field, or a new type that may be a copy of one there is. */
export function FieldReviewCard({
  request,
  place,
  saving,
  onReview,
  onWithdraw,
}: {
  request: FieldRequest;
  place: string;
  saving: boolean;
  onReview: (status: Decision, merge?: Merge) => void;
  onWithdraw?: () => void;
}) {
  const [categoryId, setCategoryId] = useState("");
  const [subcategoryId, setSubcategoryId] = useState("");
  const prefix = [CATEGORY_REVIEW, SUBCATEGORY_REVIEW].find((text) => request.proposedName.startsWith(text));
  const asksForSub = prefix === SUBCATEGORY_REVIEW;
  const choosing = Boolean(prefix) && request.status === "Pending";

  // useApiResult, like the entry forms: they share these keys, so the shape must match.
  const { data: categoriesRes } = useApiResult<{ categoryId: string; name: string }[]>(choosing ? "/api/forms/categories" : null);
  const { data: treeRes } = useApiResult<{ subcategories: { subcategoryId: string; name: string }[] }>(
    asksForSub && categoryId ? `/api/forms/categories/${categoryId}` : null,
  );
  const categories = categoriesRes?.ok ? categoriesRes.data : undefined;
  const tree = treeRes?.ok ? treeRes.data : undefined;
  const id = `merge-${request.fieldRequestId}`;

  return (
    <ReviewCard
      kind={prefix ? "May be a copy" : `${request.fieldType} field`}
      title={prefix ? request.proposedName.slice(prefix.length).trim() : request.proposedName}
      place={place}
      createdAt={request.createdAt}
      status={request.status}
      saving={saving}
      declineLabel={prefix ? "Merge" : "Decline"}
      onApprove={() => onReview("Approved")}
      onDecline={() =>
        onReview(
          "Declined",
          prefix
            ? { mergeTargetCategoryId: categoryId || undefined, mergeTargetSubcategoryId: (asksForSub && subcategoryId) || undefined }
            : undefined,
        )
      }
    >
      {choosing && (
        <>
          <p className="text-sm text-ink-muted">Approve it as a new type, or merge it into one you already have.</p>
          <Field id={id} label="Merge into">
            <Select
              id={id}
              value={categoryId}
              onChange={(value) => {
                setCategoryId(value);
                setSubcategoryId("");
              }}
              options={[
                { value: "", label: categories ? "Choose a category" : "Loading…" },
                ...(categories ?? []).map((category) => ({ value: category.categoryId, label: category.name })),
              ]}
            />
          </Field>
          {asksForSub && categoryId && (
            <Field id={`${id}-sub`} label="Type in that category">
              <Select
                id={`${id}-sub`}
                value={subcategoryId}
                onChange={setSubcategoryId}
                options={[
                  { value: "", label: tree ? "Choose a type" : "Loading…" },
                  ...(tree?.subcategories ?? []).map((sub) => ({ value: sub.subcategoryId, label: sub.name })),
                ]}
              />
            </Field>
          )}
        </>
      )}
      {onWithdraw && request.status === "Pending" && (
        <Button variant="link" className="justify-self-start" disabled={saving} onClick={onWithdraw}>
          Withdraw
        </Button>
      )}
    </ReviewCard>
  );
}

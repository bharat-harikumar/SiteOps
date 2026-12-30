"use client";

import { useState } from "react";

import { FieldReviewCard, type FieldRequest } from "@/components/requests/FieldReviewCard";
import { ReviewCard } from "@/components/requests/ReviewCard";
import { ReviewQueue } from "@/components/requests/ReviewQueue";
import { useNewNames } from "@/components/requests/useNewNames";
import { useReviewQueue, type RequestStatus } from "@/components/requests/useReviewQueue";
import { TransferReview, useTransferQueue, type Names, type Transfer } from "@/components/transfers/TransferReview";
import { Segmented } from "@/components/ui/Segmented";
import { PageHeading } from "@/components/ui/page-primitives";

import { AdminMenu } from "./AdminMenu";

type ResourceRequest = {
  requestId: string;
  siteId: string;
  requestType: "Labour" | "Materials" | "Money" | "Machinery";
  details: string;
  reason: string;
  status: RequestStatus;
  createdAt: string | Date;
};

type Tab = "field" | "resource" | "transfer";

const fieldId = (request: FieldRequest) => request.fieldRequestId;
const resourceId = (request: ResourceRequest) => request.requestId;

export function ApprovalsClient({
  fieldRequests,
  resourceRequests,
  transfers,
  names,
}: {
  fieldRequests: FieldRequest[];
  resourceRequests: ResourceRequest[];
  transfers: Transfer[];
  names: Names;
}) {
  const field = useReviewQueue("/api/requests/field", fieldRequests, fieldId);
  const resource = useReviewQueue("/api/requests/resource", resourceRequests, resourceId);
  const transfer = useTransferQueue(transfers);

  useNewNames(names, [...field.pending, ...field.decided, ...resource.pending, ...resource.decided].map(({ siteId }) => siteId));

  // Opens on the first list with something in it.
  const [tab, setTab] = useState<Tab>(() =>
    field.pending.length ? "field" : resource.pending.length ? "resource" : transfer.pending.length ? "transfer" : "field",
  );
  const waiting = field.pending.length + resource.pending.length + transfer.pending.length;
  const label = (text: string, count: number) => (count ? `${text} (${count})` : text);

  return (
    <>
      <PageHeading title="Approvals" subtitle={waiting ? `${waiting} waiting for you` : "Nothing waiting"} />
      <div className="cols">
        <div>
          <Segmented<Tab>
            label="Kind of request"
            value={tab}
            onChange={setTab}
            options={[
              { value: "field", label: label("Field", field.pending.length) },
              { value: "resource", label: label("Resource", resource.pending.length) },
              { value: "transfer", label: label("Transfers", transfer.pending.length) },
            ]}
          />
          {tab === "field" && (
            <ReviewQueue queue={field} idOf={fieldId} emptyHint="New field requests show here">
              {(request) => (
                <FieldReviewCard
                  request={request}
                  place={names[request.siteId] ?? "Unknown site"}
                  saving={field.savingId === request.fieldRequestId}
                  onReview={(status, merge) => void field.review(request.fieldRequestId, status, merge)}
                />
              )}
            </ReviewQueue>
          )}
          {tab === "resource" && (
            <ReviewQueue queue={resource} idOf={resourceId} emptyHint="New resource requests show here">
              {(request) => (
                <ReviewCard
                  kind={request.requestType}
                  title={request.details}
                  place={names[request.siteId] ?? "Unknown site"}
                  createdAt={request.createdAt}
                  status={request.status}
                  saving={resource.savingId === request.requestId}
                  onApprove={() => void resource.review(request.requestId, "Approved")}
                  onDecline={() => void resource.review(request.requestId, "Declined")}
                >
                  <p>{request.reason}</p>
                </ReviewCard>
              )}
            </ReviewQueue>
          )}
          {tab === "transfer" && <TransferReview queue={transfer} names={names} />}
        </div>
        <div>
          <AdminMenu />
        </div>
      </div>
    </>
  );
}

"use client";

import { ReviewCard } from "@/components/requests/ReviewCard";
import { ReviewQueue } from "@/components/requests/ReviewQueue";
import { useNewNames } from "@/components/requests/useNewNames";
import { useReviewQueue, type RequestStatus } from "@/components/requests/useReviewQueue";
import { PageHeading } from "@/components/ui/page-primitives";

export type Transfer = {
  transferId: string;
  fromSiteId: string;
  toSiteId: string;
  resourceType: "Labour" | "Materials" | "Money" | "Machinery";
  workTypeEnum: string | null;
  materialTypeEnum: string | null;
  unitMasterId: string | null;
  unitCustomId: string | null;
  status: RequestStatus;
  quantity: string;
  remarks: string | null;
  createdAt: string | Date;
};

/** Names for the ids a request carries. */
export type Names = Record<string, string>;

const idOf = (transfer: Transfer) => transfer.transferId;

export const useTransferQueue = (initial: Transfer[]) => useReviewQueue("/api/transfers", initial, idOf);

export function TransferReview({
  queue,
  names,
}: {
  queue: ReturnType<typeof useTransferQueue>;
  /** Of sites and units. */
  names: Names;
}) {
  useNewNames(
    names,
    [...queue.pending, ...queue.decided].flatMap((t) => [t.fromSiteId, t.toSiteId, t.unitMasterId ?? t.unitCustomId]),
  );
  return (
    <ReviewQueue queue={queue} idOf={idOf} emptyHint="New transfer requests show here">
      {(transfer) => {
        const amount = Number(transfer.quantity).toLocaleString("en-IN");
        const unit = names[transfer.unitMasterId ?? transfer.unitCustomId ?? ""] ?? "";
        const what = transfer.materialTypeEnum ?? transfer.workTypeEnum ?? transfer.resourceType;
        return (
          <ReviewCard
            kind={transfer.resourceType}
            title={transfer.resourceType === "Labour" ? `${amount} people, ${what}` : `${what}, ${amount} ${unit}`.trim()}
            place={`${names[transfer.fromSiteId] ?? "Unknown site"} to ${names[transfer.toSiteId] ?? "unknown site"}`}
            createdAt={transfer.createdAt}
            status={transfer.status}
            saving={queue.savingId === transfer.transferId}
            onApprove={() => void queue.review(transfer.transferId, "Approved")}
            onDecline={() => void queue.review(transfer.transferId, "Declined")}
          >
            {transfer.remarks && <p>{transfer.remarks}</p>}
          </ReviewCard>
        );
      }}
    </ReviewQueue>
  );
}

/** The Transfers page as an admin sees it. */
export function TransfersToReview({ transfers, names }: { transfers: Transfer[]; names: Names }) {
  const queue = useTransferQueue(transfers);
  const waiting = queue.pending.length;
  return (
    <>
      <PageHeading title="Transfers" subtitle={waiting ? `${waiting} waiting for you` : "Between sites"} />
      <div className="max-w-2xl">
        <TransferReview queue={queue} names={names} />
      </div>
    </>
  );
}

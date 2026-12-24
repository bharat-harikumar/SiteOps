import { Amount } from "@/components/ui/Amount";
import { Card } from "@/components/ui/Surface";
import { StackBar, StackKey } from "@/components/ui/marks/StackBar";
import { SectionHeading } from "@/components/ui/page-primitives";
import { shortRupees } from "@/lib/ui/money";

/** How a total splits between labour, material, machinery and expense. */
export function WhereItWent({ parts }: { parts: { key: string; label: string; value: number }[] }) {
  return (
    <Card className="grid gap-3.5">
      <SectionHeading>Where it went</SectionHeading>
      <div data-amount-chart="">
        <StackBar label="Labour, material, machinery and expense, as shares of the total" parts={parts} />
      </div>
      <StackKey parts={parts.map((part) => ({ ...part, display: <Amount mask="₹ **">{shortRupees(part.value)}</Amount> }))} />
    </Card>
  );
}

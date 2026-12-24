import type { FieldValue } from "./EntryFieldRow";
import { EntryTotal } from "./EntryTotal";
import type { resolveEntryKind } from "./entryFieldRegistry";
import { labourTotal } from "./LabourCostFields";
import type { UnitOption } from "./UnitSelect";

/** What the entry comes to, worked out from its fields. */
export function EntryFormTotal({
  kind,
  values,
  splitLabour,
  otEnabled,
}: {
  kind: ReturnType<typeof resolveEntryKind>;
  values: Record<string, FieldValue>;
  splitLabour: boolean;
  otEnabled: boolean;
}) {
  const num = (name: string) => Number(values[name] || 0);
  switch (kind) {
    case "labour":
      return <EntryTotal {...labourTotal(splitLabour, values)} overtime={otEnabled ? num("otTotalAmount") : 0} />;
    case "material": {
      // The price of one shows a slipped digit at a glance.
      const unit = (values.unit as UnitOption | null)?.name;
      const each = num("quantity") > 0 && num("cost") > 0 ? [{ label: `For one ${unit ?? "unit"}`, amount: num("cost") / num("quantity") }] : [];
      return <EntryTotal total={num("cost")} lines={each} />;
    }
    case "machinery":
      return <EntryTotal total={num("totalCost")} lines={[]} />;
    case "expense":
      return <EntryTotal total={num("amount")} lines={[]} />;
    default:
      return null; // An incident costs nothing here.
  }
}

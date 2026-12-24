import { HardHat, Package, ReceiptIndianRupee, Shapes, TriangleAlert, Truck, type LucideIcon } from "lucide-react";

import { IconTile } from "./Surface";

const ICONS: Record<string, LucideIcon> = {
  labour: HardHat,
  material: Package,
  machinery: Truck,
  expense: ReceiptIndianRupee,
  incident: TriangleAlert,
};

/** The icon of an entry type. Anything unknown, such as a custom category, gets a neutral one. */
export function TypeIcon({ type }: { type: string | null }) {
  return <IconTile icon={ICONS[type ?? ""] ?? Shapes} />;
}

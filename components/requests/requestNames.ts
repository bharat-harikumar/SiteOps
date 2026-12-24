import { db } from "@/lib/db/client";
import { customUnits, sites, unitMaster } from "@/lib/db/schema";

/** Names of every site and unit by id, archived ones too, since old requests still point at them. For admin pages. */
export async function loadRequestNames(): Promise<Record<string, string>> {
  const [siteRows, masterRows, customRows] = await Promise.all([
    db.select({ id: sites.siteId, name: sites.name }).from(sites),
    db.select({ id: unitMaster.unitId, name: unitMaster.label }).from(unitMaster),
    db.select({ id: customUnits.unitId, name: customUnits.name }).from(customUnits),
  ]);
  return Object.fromEntries([...siteRows, ...masterRows, ...customRows].map(({ id, name }) => [id, name]));
}

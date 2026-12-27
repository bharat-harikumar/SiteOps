import { test as base, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { isDisposableTestDatabase } from "../../lib/db/testDatabaseSafety";

const CATEGORY_NAMES = {
  labour: "Labour",
  material: "Materials",
  machinery: "Machinery/Equipment",
  expense: "Expenses",
  incident: "Incident",
} as const;
type EntryTypeKey = keyof typeof CATEGORY_NAMES;

export const test = base.extend<{
  tools: {
    source: string;
    target: string;
    foreign: string;
    toolId: string;
    toolName: string;
    asAdmin: () => Promise<void>;
    // One operation category per entry type, keyed by type.
    categories: Record<EntryTypeKey, string>;
    // Adds entries dated today; returns the ids, newest last.
    seedLabour: (siteId: string, count: number) => Promise<string[]>;
    updateSite: (siteId: string, values: { name?: string; budget?: number }) => Promise<void>;
    // Adds stages to the catalog in this order, named "Basement 1a2b3c4d" and so on.
    addStages: (...names: string[]) => Promise<string[]>;
    // One labour entry on a stage, that many days ago.
    logStage: (siteId: string, stage: string, daysAgo: number) => Promise<void>;
    // Puts a stage on a site's list; `finished` days ago, or open.
    listStage: (siteId: string, stage: string, finished?: number) => Promise<void>;
  };
}>({
  tools: async ({ context, baseURL }, use) => {
    if (baseURL !== "http://127.0.0.1:3107")
      throw new Error("Tools fixtures require the isolated local test server.");
    const database = process.env.SITEOPS_SCRATCH_DB_URL;
    if (!database) throw new Error("Disposable database required.");
    if (!isDisposableTestDatabase(database))
      throw new Error("Refusing non-disposable database.");
    const sql = postgres(database, { max: 1, prepare: false });
    const admin = randomUUID(),
      owner = randomUUID(),
      other = randomUUID(),
      category = randomUUID();
    const source = randomUUID(),
      target = randomUUID(),
      foreign = randomUUID(),
      toolId = randomUUID();
    const tag = toolId.slice(0, 8),
      toolName = `Barrel ${tag}`;
    const authorize = async (id: string, role: string) => {
      const response = await fetch(
        `http://127.0.0.1:55440/__fixture/token?id=${id}&role=${role}`,
      );
      const { token } = await response.json();
      await context.setExtraHTTPHeaders({ Authorization: `Bearer ${token}` });
    };
    try {
      await sql`insert into user_profiles(user_id,role,full_name) values (${admin},'Admin','Test Admin'),(${owner},'Supervisor','Anil Test'),(${other},'Supervisor','Other Test')`;
      await sql`insert into tool_categories(category_id,name,code_prefix) values (${category},${`Containers ${tag}`},${tag})`;
      for (const [id, name, supervisor] of [
        [source, `Kollam ${tag}`, owner],
        [target, `Kochi ${tag}`, owner],
        [foreign, `Foreign ${tag}`, other],
      ])
        await sql`insert into sites(site_id,name,location,supervisor_id,created_by_user_id,updated_by_user_id) values (${id},${name},'Test only',${supervisor},${admin},${admin})`;
      await sql`insert into tools(tool_id,name,code,category_id,total_quantity,created_by_user_id,updated_by_user_id) values (${toolId},${toolName},${`TEST-${tag}`},${category},6,${admin},${admin})`;
      await sql`insert into tool_assignments(tool_id,site_id,quantity) values (${toolId},${source},2)`;
      // Shared by every test and left in place, like the seeded catalog.
      const categories = {} as Record<EntryTypeKey, string>;
      for (const [type, name] of Object.entries(CATEGORY_NAMES)) {
        await sql`insert into categories(name) values (${name}) on conflict (name) do nothing`;
        const [row] = await sql`select category_id from categories where name=${name}`;
        categories[type as EntryTypeKey] = row.category_id;
      }
      const seedLabour = async (siteId: string, count: number) => {
        const rows = await sql`insert into labour_entries(site_id,date,work_type,people_count,wage_per_head,created_by)
          select ${siteId}, current_date, 'Brickwork', 1 + n % 20, 850, ${owner} from generate_series(1, ${count}::int) n
          returning labour_entry_id`;
        return rows.map((row) => row.labour_entry_id as string);
      };
      const updateSite = async (siteId: string, values: { name?: string; budget?: number }) => {
        await sql`update sites set ${sql(values)} where site_id=${siteId}`;
      };
      const addStages = async (...names: string[]) => {
        await sql`insert into categories(name) values ('Work Stage') on conflict (name) do nothing`;
        const stages = names.map((name) => `${name} ${tag}`);
        for (const [n, stage] of stages.entries())
          await sql`insert into subcategories(category_id,name,sort_order) select category_id, ${stage}, ${n} from categories where name='Work Stage'`;
        return stages;
      };
      const logStage = async (siteId: string, stage: string, daysAgo: number) => {
        await sql`insert into labour_entries(site_id,date,work_type,people_count,wage_per_head,salary_amount,work_stage,created_by)
          values (${siteId}, current_date - ${daysAgo}::int, 'Brickwork', 2, 850, 1700, ${stage}, ${owner})`;
      };
      const listStage = async (siteId: string, stage: string, finished?: number) => {
        await sql`insert into site_stages(site_id,stage,finished_on,updated_at)
          values (${siteId}, ${stage}, current_date - ${finished ?? null}::int, now() - interval '1 hour')`;
      };
      await authorize(owner, "Supervisor");
      await use({
        source,
        target,
        foreign,
        toolId,
        toolName,
        asAdmin: () => authorize(admin, "Admin"),
        categories,
        seedLabour,
        updateSite,
        addStages,
        logStage,
        listStage,
      });
    } finally {
      await sql`delete from tools where tool_id=${toolId}`;
      await sql`delete from subcategories where name like ${`% ${tag}`}`;
      await sql`delete from sites where site_id in (${source},${target},${foreign})`;
      await sql`delete from tool_categories where category_id=${category}`;
      await sql`delete from user_profiles where user_id in (${admin},${owner},${other})`;
      await sql.end();
    }
  },
});
export { expect };

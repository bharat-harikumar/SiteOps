-- Turn on Row-Level Security for the two public tables that were created
-- without it (0020 material_type_units, 0027 labour_targets). Without RLS,
-- anyone holding the public Supabase key can read/write them via the REST API.
-- Same rules as unit_master / tools: any signed-in user reads, Admin writes.
-- The app connects as the table owner (Drizzle), which bypasses RLS, so app
-- behaviour does not change.
--
-- Idempotent + txn-wrapped (mirrors 0024-0027):
--   npm run db:apply -- lib/db/migrations/0028_rls_labour_targets_material_type_units.sql
BEGIN;

ALTER TABLE public.labour_targets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "lt:select" ON public.labour_targets;
CREATE POLICY "lt:select"
  ON public.labour_targets FOR SELECT
  USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "lt:write" ON public.labour_targets;
CREATE POLICY "lt:write"
  ON public.labour_targets FOR ALL
  USING ((auth.jwt() ->> 'user_role') = 'Admin')
  WITH CHECK ((auth.jwt() ->> 'user_role') = 'Admin');

ALTER TABLE public.material_type_units ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "mtu:select" ON public.material_type_units;
CREATE POLICY "mtu:select"
  ON public.material_type_units FOR SELECT
  USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "mtu:write" ON public.material_type_units;
CREATE POLICY "mtu:write"
  ON public.material_type_units FOR ALL
  USING ((auth.jwt() ->> 'user_role') = 'Admin')
  WITH CHECK ((auth.jwt() ->> 'user_role') = 'Admin');

COMMIT;

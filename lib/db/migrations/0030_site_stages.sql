-- Site progress from a stage checklist: which work stages belong to a site and
-- when each was finished. Started and last-worked dates are read from entries.
-- sites.no_stages is true for a job that is settled as having none.
--
-- Apply BEFORE deploying the code that reads it: every site read names the new
-- column, and backup reads every table. The previous version ignores both.
--
-- Idempotent + txn-wrapped (mirrors 0024-0029):
--   npm run db:apply -- lib/db/migrations/0030_site_stages.sql
--
-- Rollback (after redeploying the previous version):
--   DROP TABLE public.site_stages; ALTER TABLE public.sites DROP COLUMN no_stages;
BEGIN;

-- Fail fast instead of queueing every reader behind a blocked ALTER TABLE.
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.sites ADD COLUMN IF NOT EXISTS no_stages boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.site_stages (
  id integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  site_id uuid NOT NULL REFERENCES public.sites(site_id) ON DELETE CASCADE,
  stage varchar(100) NOT NULL,
  finished_on date,
  updated_by uuid REFERENCES public.user_profiles(user_id) ON DELETE SET NULL,
  updated_at timestamp NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS site_stages_site_stage_uq ON public.site_stages (site_id, stage);

ALTER TABLE public.site_stages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ss:select" ON public.site_stages;
CREATE POLICY "ss:select"
  ON public.site_stages FOR SELECT
  USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "ss:write" ON public.site_stages;
CREATE POLICY "ss:write"
  ON public.site_stages FOR ALL
  USING ((auth.jwt() ->> 'user_role') = 'Admin')
  WITH CHECK ((auth.jwt() ->> 'user_role') = 'Admin');

COMMIT;

-- labour_targets now covers every labour work type, so mason_target becomes
-- worker_target: masons for Plastering / Brick work, labour for all other types.
-- Existing values are kept.
--
-- Idempotent + txn-wrapped (mirrors 0024-0028). The deployed code must match the
-- column name: apply this at the moment the new version goes live, not earlier.
--   npm run db:apply -- lib/db/migrations/0029_labour_worker_target.sql
--
-- Rollback (together with redeploying the previous version):
--   BEGIN;
--   ALTER TABLE "labour_targets" RENAME COLUMN "worker_target" TO "mason_target";
--   ALTER TABLE "labour_targets" RENAME CONSTRAINT "labour_targets_worker_target_range" TO "labour_targets_mason_target_range";
--   COMMIT;
BEGIN;

-- Fail fast instead of queueing every reader behind a blocked ALTER TABLE.
SET LOCAL lock_timeout = '5s';

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'labour_targets' AND column_name = 'mason_target'
  ) THEN
    ALTER TABLE "public"."labour_targets" RENAME COLUMN "mason_target" TO "worker_target";
  END IF;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.labour_targets'::regclass AND conname = 'labour_targets_mason_target_range'
  ) THEN
    ALTER TABLE "public"."labour_targets"
      RENAME CONSTRAINT "labour_targets_mason_target_range" TO "labour_targets_worker_target_range";
  END IF;
END $$;

COMMIT;

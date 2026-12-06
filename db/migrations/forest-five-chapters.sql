-- Apply before deploying the 5-chapter casual game. The existing PostgreSQL
-- constraint names match the bootstrap schema. This changes no saved rows,
-- does not alter RLS or grants, and leaves verified competitions unchanged.
BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.forest_progress
  DROP CONSTRAINT forest_progress_unlocked_level_check,
  ADD CONSTRAINT forest_progress_unlocked_level_check CHECK (unlocked_level BETWEEN 1 AND 5);

ALTER TABLE public.forest_casual_runs
  DROP CONSTRAINT forest_casual_runs_level_check,
  ADD CONSTRAINT forest_casual_runs_level_check CHECK (level BETWEEN 1 AND 5);

COMMIT;

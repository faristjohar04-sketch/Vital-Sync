/*
 * Vital Sync security foundation.
 *
 * This migration deliberately does not backfill ownership.  Clerk IDs are
 * stored directly in user_id and there is no canonical local identity table
 * to which those values can be safely referenced.  Existing NULL ownership
 * values are therefore historical data, not evidence that a row belongs to
 * the current user.
 *
 * The ownership CHECK constraints below are NOT VALID by design.  PostgreSQL
 * still applies a NOT VALID CHECK to every INSERT and to every UPDATE that
 * touches the row, while leaving historical NULL rows untouched.  Do not
 * change these to SET NOT NULL until the legacy rows have been separately
 * classified and handled.
 *
 * Preconditions:
 *   - 0001_expo_push_token_ownership.sql and 0002_directives.sql have run.
 *   - The listed tables and columns exist in the public schema.
 *   - Referenced parent id columns remain primary/unique keys.
 *   - The current development facts report no orphan child references for
 *     any of the four foreign keys below.  The explicit checks below repeat
 *     that assertion and fail with a useful message in another environment.
 *   - Existing Squad and membership values use the product vocabulary below.
 *
 * No row data is updated or deleted by this migration.
 *
 * ROLLBACK (manual, only after reviewing the resulting write-safety impact):
 *   ALTER TABLE public.user_squad DROP CONSTRAINT IF EXISTS user_squad_squad_id_fkey;
 *   ALTER TABLE public.challenge_days DROP CONSTRAINT IF EXISTS challenge_days_challenge_id_fkey;
 *   ALTER TABLE public.meal_checkins DROP CONSTRAINT IF EXISTS meal_checkins_meal_id_fkey;
 *   ALTER TABLE public.missions DROP CONSTRAINT IF EXISTS missions_directive_id_fkey;
 *   DROP INDEX IF EXISTS public.user_squad_one_active_per_user_idx;
 *   ALTER TABLE public.workouts DROP CONSTRAINT IF EXISTS workouts_user_id_not_null_ck;
 *   ALTER TABLE public.missions DROP CONSTRAINT IF EXISTS missions_user_id_not_null_ck;
 *   ALTER TABLE public.recovery_logs DROP CONSTRAINT IF EXISTS recovery_logs_user_id_not_null_ck;
 *   ALTER TABLE public.meals DROP CONSTRAINT IF EXISTS meals_user_id_not_null_ck;
 *   ALTER TABLE public.meal_checkins DROP CONSTRAINT IF EXISTS meal_checkins_user_id_not_null_ck;
 *   ALTER TABLE public.water_logs DROP CONSTRAINT IF EXISTS water_logs_user_id_not_null_ck;
 *   ALTER TABLE public.user_goals DROP CONSTRAINT IF EXISTS user_goals_user_id_not_null_ck;
 *   ALTER TABLE public.daily_reward DROP CONSTRAINT IF EXISTS daily_reward_user_id_not_null_ck;
 *   ALTER TABLE public.badges DROP CONSTRAINT IF EXISTS badges_user_id_not_null_ck;
 *   ALTER TABLE public.coach_messages DROP CONSTRAINT IF EXISTS coach_messages_user_id_not_null_ck;
 *   ALTER TABLE public.user_squad DROP CONSTRAINT IF EXISTS user_squad_user_id_not_null_ck;
 *   ALTER TABLE public.push_subscriptions DROP CONSTRAINT IF EXISTS push_subscriptions_user_id_not_null_ck;
 *   ALTER TABLE public.profile DROP CONSTRAINT IF EXISTS profile_clerk_id_not_null_ck;
 *   ALTER TABLE public.squads DROP CONSTRAINT IF EXISTS squads_privacy_allowed_ck;
 *   ALTER TABLE public.squads DROP CONSTRAINT IF EXISTS squads_join_method_allowed_ck;
 *   ALTER TABLE public.squads DROP CONSTRAINT IF EXISTS squads_status_allowed_ck;
 *   ALTER TABLE public.user_squad DROP CONSTRAINT IF EXISTS user_squad_role_allowed_ck;
 *   ALTER TABLE public.user_squad DROP CONSTRAINT IF EXISTS user_squad_status_allowed_ck;
 */

-- Fail before any DDL if a required relation, column, or parent key is absent.
DO $$
DECLARE
  required_table TEXT;
  required_column TEXT;
  parent_table TEXT;
BEGIN
  FOREACH required_table IN ARRAY ARRAY[
    'workouts', 'missions', 'recovery_logs', 'meals', 'meal_checkins',
    'water_logs', 'user_goals', 'daily_reward', 'badges', 'coach_messages',
    'user_squad', 'push_subscriptions', 'profile', 'squads', 'challenge_days',
    'challenges', 'directives'
  ] LOOP
    IF to_regclass('public.' || required_table) IS NULL THEN
      RAISE EXCEPTION
        '0003_security_foundation precondition failed: public.% is missing',
        required_table;
    END IF;
  END LOOP;

  FOREACH required_table IN ARRAY ARRAY[
    'workouts', 'missions', 'recovery_logs', 'meals', 'meal_checkins',
    'water_logs', 'user_goals', 'daily_reward', 'badges', 'coach_messages',
    'user_squad', 'push_subscriptions'
  ] LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_attribute
      WHERE attrelid = to_regclass('public.' || required_table)
        AND attname = 'user_id'
        AND NOT attisdropped
    ) THEN
      RAISE EXCEPTION
        '0003_security_foundation precondition failed: public.%.user_id is missing',
        required_table;
    END IF;
  END LOOP;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_attribute
    WHERE attrelid = 'public.profile'::regclass
      AND attname = 'clerk_id'
      AND NOT attisdropped
  ) THEN
    RAISE EXCEPTION
      '0003_security_foundation precondition failed: public.profile.clerk_id is missing';
  END IF;

  FOREACH required_column IN ARRAY ARRAY['squad_id', 'challenge_id', 'meal_id', 'directive_id'] LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_attribute
      WHERE attrelid = CASE required_column
        WHEN 'squad_id' THEN 'public.user_squad'::regclass
        WHEN 'challenge_id' THEN 'public.challenge_days'::regclass
        WHEN 'meal_id' THEN 'public.meal_checkins'::regclass
        ELSE 'public.missions'::regclass
      END
        AND attname = required_column
        AND NOT attisdropped
    ) THEN
      RAISE EXCEPTION
        '0003_security_foundation precondition failed: child reference column %.% is missing',
        CASE required_column
          WHEN 'squad_id' THEN 'public.user_squad'
          WHEN 'challenge_id' THEN 'public.challenge_days'
          WHEN 'meal_id' THEN 'public.meal_checkins'
          ELSE 'public.missions'
        END,
        required_column;
    END IF;
  END LOOP;

  FOREACH parent_table IN ARRAY ARRAY['squads', 'challenges', 'meals', 'directives'] LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_attribute
      WHERE attrelid = to_regclass('public.' || parent_table)
        AND attname = 'id'
        AND NOT attisdropped
    ) THEN
      RAISE EXCEPTION
        '0003_security_foundation precondition failed: public.%.id is missing',
        parent_table;
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM pg_constraint c
      WHERE c.conrelid = to_regclass('public.' || parent_table)
        AND c.contype IN ('p', 'u')
        AND array_length(c.conkey, 1) = 1
        AND c.conkey[1] = (
          SELECT a.attnum
          FROM pg_attribute a
          WHERE a.attrelid = to_regclass('public.' || parent_table)
            AND a.attname = 'id'
            AND NOT a.attisdropped
        )
    ) THEN
      RAISE EXCEPTION
        '0003_security_foundation precondition failed: public.%.id is not primary or unique',
        parent_table;
    END IF;
  END LOOP;
END
$$;

-- New profiles must always carry their authenticated Clerk owner. Historical
-- NULL profiles remain untouched and are intentionally not backfilled.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.profile'::regclass
      AND conname = 'profile_clerk_id_not_null_ck'
      AND (
        contype <> 'c'
        OR pg_get_expr(conbin, conrelid) <> '(clerk_id IS NOT NULL)'
      )
  ) THEN
    RAISE EXCEPTION
      '0003_security_foundation precondition failed: profile_clerk_id_not_null_ck exists with an unexpected definition';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.profile'::regclass
      AND conname = 'profile_clerk_id_not_null_ck'
  ) THEN
    ALTER TABLE public.profile
      ADD CONSTRAINT profile_clerk_id_not_null_ck
      CHECK (clerk_id IS NOT NULL) NOT VALID;
  END IF;
END
$$;

-- A constraint name is not sufficient: an interrupted/manual deployment may
-- have left the name attached to a different relationship. Compare the
-- catalog definition before each named FK is trusted below.
DO $$
DECLARE
  fk_spec RECORD;
BEGIN
  FOR fk_spec IN
    SELECT *
    FROM (VALUES
      ('public.user_squad'::regclass, 'squad_id', 'public.squads'::regclass, 'user_squad_squad_id_fkey'),
      ('public.challenge_days'::regclass, 'challenge_id', 'public.challenges'::regclass, 'challenge_days_challenge_id_fkey'),
      ('public.meal_checkins'::regclass, 'meal_id', 'public.meals'::regclass, 'meal_checkins_meal_id_fkey'),
      ('public.missions'::regclass, 'directive_id', 'public.directives'::regclass, 'missions_directive_id_fkey')
    ) AS v(child_rel, child_col, parent_rel, constraint_name)
  LOOP
    IF EXISTS (
      SELECT 1
      FROM pg_constraint c
      WHERE c.conrelid = fk_spec.child_rel
        AND c.conname = fk_spec.constraint_name
        AND NOT (
          c.contype = 'f'
          AND c.confrelid = fk_spec.parent_rel
          AND c.conkey = ARRAY[(
            SELECT a.attnum
            FROM pg_attribute a
            WHERE a.attrelid = fk_spec.child_rel
              AND a.attname = fk_spec.child_col
              AND NOT a.attisdropped
          )]::smallint[]
          AND c.confkey = ARRAY[(
            SELECT a.attnum
            FROM pg_attribute a
            WHERE a.attrelid = fk_spec.parent_rel
              AND a.attname = 'id'
              AND NOT a.attisdropped
          )]::smallint[]
          AND c.confupdtype = 'a'
          AND c.confdeltype = 'a'
          AND c.confmatchtype = 's'
        )
    ) THEN
      RAISE EXCEPTION
        '0003_security_foundation precondition failed: %.% exists with an unexpected definition',
        fk_spec.child_rel::text,
        fk_spec.constraint_name;
    END IF;
  END LOOP;
END
$$;

-- These are explicit data preconditions for validating the parent FKs.  Do
-- not replace them with a DELETE or a fabricated parent row.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.user_squad child
    LEFT JOIN public.squads parent ON parent.id = child.squad_id
    WHERE parent.id IS NULL
  ) THEN
    RAISE EXCEPTION
      '0003_security_foundation precondition failed: user_squad.squad_id has orphan rows; no rows were changed';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.challenge_days child
    LEFT JOIN public.challenges parent ON parent.id = child.challenge_id
    WHERE parent.id IS NULL
  ) THEN
    RAISE EXCEPTION
      '0003_security_foundation precondition failed: challenge_days.challenge_id has orphan rows; no rows were changed';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.meal_checkins child
    LEFT JOIN public.meals parent ON parent.id = child.meal_id
    WHERE parent.id IS NULL
  ) THEN
    RAISE EXCEPTION
      '0003_security_foundation precondition failed: meal_checkins.meal_id has orphan rows; no rows were changed';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.missions child
    LEFT JOIN public.directives parent ON parent.id = child.directive_id
    WHERE child.directive_id IS NOT NULL
      AND parent.id IS NULL
  ) THEN
    RAISE EXCEPTION
      '0003_security_foundation precondition failed: missions.directive_id has orphan rows; no rows were changed';
  END IF;
END
$$;

-- Existing values must be understood before enum-like checks are installed.
-- These values reflect the current Squad model: public/private visibility,
-- open/invite/code joining, active/archived Squads, owner/admin/member roles,
-- and active/inactive membership lifecycle.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.squads
    WHERE privacy IS NULL OR privacy NOT IN ('public', 'private')
  ) THEN
    RAISE EXCEPTION
      '0003_security_foundation precondition failed: squads.privacy contains an unsupported value';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.squads
    WHERE join_method IS NULL OR join_method NOT IN ('open', 'invite', 'code')
  ) THEN
    RAISE EXCEPTION
      '0003_security_foundation precondition failed: squads.join_method contains an unsupported value';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.squads
    WHERE status IS NULL OR status NOT IN ('active', 'archived')
  ) THEN
    RAISE EXCEPTION
      '0003_security_foundation precondition failed: squads.status contains an unsupported value';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.user_squad
    WHERE role IS NULL OR role NOT IN ('owner', 'admin', 'member')
  ) THEN
    RAISE EXCEPTION
      '0003_security_foundation precondition failed: user_squad.role contains an unsupported value';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.user_squad
    WHERE status IS NULL OR status NOT IN ('active', 'inactive')
  ) THEN
    RAISE EXCEPTION
      '0003_security_foundation precondition failed: user_squad.status contains an unsupported value';
  END IF;
END
$$;

-- Parent relationships are safe to validate from the audited data.  NOT
-- VALID is intentional on ADD so a rerun can recognize the named constraint
-- before VALIDATE performs the potentially expensive table scan.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.user_squad'::regclass
      AND conname = 'user_squad_squad_id_fkey'
  ) THEN
    ALTER TABLE public.user_squad
      ADD CONSTRAINT user_squad_squad_id_fkey
      FOREIGN KEY (squad_id) REFERENCES public.squads (id) NOT VALID;
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.user_squad'::regclass
      AND conname = 'user_squad_squad_id_fkey'
      AND NOT convalidated
  ) THEN
    ALTER TABLE public.user_squad
      VALIDATE CONSTRAINT user_squad_squad_id_fkey;
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.challenge_days'::regclass
      AND conname = 'challenge_days_challenge_id_fkey'
  ) THEN
    ALTER TABLE public.challenge_days
      ADD CONSTRAINT challenge_days_challenge_id_fkey
      FOREIGN KEY (challenge_id) REFERENCES public.challenges (id) NOT VALID;
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.challenge_days'::regclass
      AND conname = 'challenge_days_challenge_id_fkey'
      AND NOT convalidated
  ) THEN
    ALTER TABLE public.challenge_days
      VALIDATE CONSTRAINT challenge_days_challenge_id_fkey;
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.meal_checkins'::regclass
      AND conname = 'meal_checkins_meal_id_fkey'
  ) THEN
    ALTER TABLE public.meal_checkins
      ADD CONSTRAINT meal_checkins_meal_id_fkey
      FOREIGN KEY (meal_id) REFERENCES public.meals (id) NOT VALID;
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.meal_checkins'::regclass
      AND conname = 'meal_checkins_meal_id_fkey'
      AND NOT convalidated
  ) THEN
    ALTER TABLE public.meal_checkins
      VALIDATE CONSTRAINT meal_checkins_meal_id_fkey;
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.missions'::regclass
      AND conname = 'missions_directive_id_fkey'
  ) THEN
    ALTER TABLE public.missions
      ADD CONSTRAINT missions_directive_id_fkey
      FOREIGN KEY (directive_id) REFERENCES public.directives (id) NOT VALID;
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.missions'::regclass
      AND conname = 'missions_directive_id_fkey'
      AND NOT convalidated
  ) THEN
    ALTER TABLE public.missions
      VALIDATE CONSTRAINT missions_directive_id_fkey;
  END IF;
END
$$;

-- Current authenticated write paths require ownership for these tables.  A
-- NOT VALID CHECK protects NEW/UPDATED rows but intentionally preserves every
-- historical NULL; no identity is guessed and no row is backfilled.
DO $$
DECLARE
  target_table TEXT;
  constraint_name TEXT;
BEGIN
  FOREACH target_table IN ARRAY ARRAY[
    'workouts', 'missions', 'recovery_logs', 'meals', 'meal_checkins',
    'water_logs', 'user_goals', 'daily_reward', 'badges', 'coach_messages',
    'user_squad', 'push_subscriptions'
  ] LOOP
    constraint_name := target_table || '_user_id_not_null_ck';
    IF EXISTS (
      SELECT 1
      FROM pg_constraint
      WHERE conrelid = to_regclass('public.' || target_table)
        AND conname = constraint_name
        AND (
          contype <> 'c'
          OR pg_get_expr(conbin, conrelid) <> '(user_id IS NOT NULL)'
        )
    ) THEN
      RAISE EXCEPTION
        '0003_security_foundation precondition failed: public.%.% exists with an unexpected definition',
        target_table,
        constraint_name;
    END IF;
    IF NOT EXISTS (
      SELECT 1
      FROM pg_constraint
      WHERE conrelid = to_regclass('public.' || target_table)
        AND conname = constraint_name
    ) THEN
      EXECUTE format(
        'ALTER TABLE public.%I ADD CONSTRAINT %I CHECK (user_id IS NOT NULL) NOT VALID',
        target_table,
        constraint_name
      );
    END IF;
  END LOOP;
END
$$;

-- Deliberate non-constraints: analytics_events permits anonymous events;
-- expo_push_tokens has intentional historical unowned tokens; squads.owner_id
-- is nullable for global squads; and
-- challenges/challenge_days and boss_battles include global templates.  Those
-- columns remain untouched here.  The challenge_days parent FK above protects
-- its challenge_id without imposing ownership on global templates.

-- Allowed-value checks are validated because the precondition audit above
-- found no unsupported existing values.  Named pg_constraint guards make
-- this safe to rerun after a partially completed deployment.
DO $$
DECLARE
  check_spec RECORD;
BEGIN
  FOR check_spec IN
    SELECT *
    FROM (VALUES
      ('public.squads'::regclass, 'squads_privacy_allowed_ck', '(privacy = ANY (ARRAY[''public''::text, ''private''::text]))'),
      ('public.squads'::regclass, 'squads_join_method_allowed_ck', '(join_method = ANY (ARRAY[''open''::text, ''invite''::text, ''code''::text]))'),
      ('public.squads'::regclass, 'squads_status_allowed_ck', '(status = ANY (ARRAY[''active''::text, ''archived''::text]))'),
      ('public.user_squad'::regclass, 'user_squad_role_allowed_ck', '(role = ANY (ARRAY[''owner''::text, ''admin''::text, ''member''::text]))'),
      ('public.user_squad'::regclass, 'user_squad_status_allowed_ck', '(status = ANY (ARRAY[''active''::text, ''inactive''::text]))')
    ) AS v(conrelid, conname, expected_expr)
  LOOP
    IF EXISTS (
      SELECT 1
      FROM pg_constraint c
      WHERE c.conrelid = check_spec.conrelid
        AND c.conname = check_spec.conname
        AND (
          c.contype <> 'c'
          OR pg_get_expr(c.conbin, c.conrelid) <> check_spec.expected_expr
        )
    ) THEN
      RAISE EXCEPTION
        '0003_security_foundation precondition failed: %.% exists with an unexpected definition',
        check_spec.conrelid::text,
        check_spec.conname;
    END IF;
  END LOOP;

  -- The actual idempotent ADD/VALIDATE blocks follow.
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.squads'::regclass
      AND conname = 'squads_privacy_allowed_ck'
  ) THEN
    ALTER TABLE public.squads
      ADD CONSTRAINT squads_privacy_allowed_ck
      CHECK (privacy IN ('public', 'private')) NOT VALID;
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.squads'::regclass
      AND conname = 'squads_privacy_allowed_ck'
      AND NOT convalidated
  ) THEN
    ALTER TABLE public.squads VALIDATE CONSTRAINT squads_privacy_allowed_ck;
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.squads'::regclass
      AND conname = 'squads_join_method_allowed_ck'
  ) THEN
    ALTER TABLE public.squads
      ADD CONSTRAINT squads_join_method_allowed_ck
      CHECK (join_method IN ('open', 'invite', 'code')) NOT VALID;
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.squads'::regclass
      AND conname = 'squads_join_method_allowed_ck'
      AND NOT convalidated
  ) THEN
    ALTER TABLE public.squads VALIDATE CONSTRAINT squads_join_method_allowed_ck;
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.squads'::regclass
      AND conname = 'squads_status_allowed_ck'
  ) THEN
    ALTER TABLE public.squads
      ADD CONSTRAINT squads_status_allowed_ck
      CHECK (status IN ('active', 'archived')) NOT VALID;
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.squads'::regclass
      AND conname = 'squads_status_allowed_ck'
      AND NOT convalidated
  ) THEN
    ALTER TABLE public.squads VALIDATE CONSTRAINT squads_status_allowed_ck;
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.user_squad'::regclass
      AND conname = 'user_squad_role_allowed_ck'
  ) THEN
    ALTER TABLE public.user_squad
      ADD CONSTRAINT user_squad_role_allowed_ck
      CHECK (role IN ('owner', 'admin', 'member')) NOT VALID;
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.user_squad'::regclass
      AND conname = 'user_squad_role_allowed_ck'
      AND NOT convalidated
  ) THEN
    ALTER TABLE public.user_squad VALIDATE CONSTRAINT user_squad_role_allowed_ck;
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.user_squad'::regclass
      AND conname = 'user_squad_status_allowed_ck'
  ) THEN
    ALTER TABLE public.user_squad
      ADD CONSTRAINT user_squad_status_allowed_ck
      CHECK (status IN ('active', 'inactive')) NOT VALID;
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.user_squad'::regclass
      AND conname = 'user_squad_status_allowed_ck'
      AND NOT convalidated
  ) THEN
    ALTER TABLE public.user_squad VALIDATE CONSTRAINT user_squad_status_allowed_ck;
  END IF;
END
$$;

-- A user may have many historical/inactive memberships, but at most one
-- active membership with a known Clerk ID.  NULL ownership rows remain
-- untouched and are not indexed by this partial index.
DO $$
DECLARE
  duplicate_user_id TEXT;
  index_exists BOOLEAN;
  index_matches BOOLEAN;
BEGIN
  SELECT user_id
  INTO duplicate_user_id
  FROM public.user_squad
  WHERE user_id IS NOT NULL
    AND status = 'active'
  GROUP BY user_id
  HAVING count(*) > 1
  LIMIT 1;

  IF duplicate_user_id IS NOT NULL THEN
    RAISE EXCEPTION
      '0003_security_foundation precondition failed: user_squad has multiple active memberships for user_id %; no rows were changed',
      duplicate_user_id;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM pg_class idx
    JOIN pg_namespace ns ON ns.oid = idx.relnamespace
    WHERE ns.nspname = 'public'
      AND idx.relname = 'user_squad_one_active_per_user_idx'
  )
  INTO index_exists;

  SELECT EXISTS (
    SELECT 1
    FROM pg_class idx
    JOIN pg_namespace ns ON ns.oid = idx.relnamespace
    JOIN pg_index i ON i.indexrelid = idx.oid
    WHERE ns.nspname = 'public'
      AND idx.relname = 'user_squad_one_active_per_user_idx'
      AND i.indrelid = 'public.user_squad'::regclass
      AND i.indisunique
      AND i.indisvalid
      AND i.indnkeyatts = 1
      AND i.indkey[0] = (
        SELECT a.attnum
        FROM pg_attribute a
        WHERE a.attrelid = 'public.user_squad'::regclass
          AND a.attname = 'user_id'
          AND NOT a.attisdropped
      )
      AND regexp_replace(pg_get_expr(i.indpred, i.indrelid), '\s+', '', 'g')
        = '((user_idISNOTNULL)AND(status=''active''::text))'
  )
  INTO index_matches;

  IF index_exists AND NOT index_matches THEN
    RAISE EXCEPTION
      '0003_security_foundation precondition failed: public.user_squad_one_active_per_user_idx exists with an unexpected definition';
  ELSIF NOT index_exists THEN
    CREATE UNIQUE INDEX user_squad_one_active_per_user_idx
      ON public.user_squad (user_id)
      WHERE user_id IS NOT NULL AND status = 'active';
  END IF;
END
$$;

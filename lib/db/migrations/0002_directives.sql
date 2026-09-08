CREATE TABLE IF NOT EXISTS public.directives (
  id SERIAL PRIMARY KEY,
  user_id TEXT NOT NULL,
  date DATE NOT NULL,
  directive TEXT NOT NULL,
  reason TEXT NOT NULL,
  primary_pillar TEXT NOT NULL,
  confidence TEXT NOT NULL,
  snapshot JSONB NOT NULL,
  primary_mission_id INTEGER,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS directives_user_date_unique ON public.directives (user_id, date);
CREATE INDEX IF NOT EXISTS directives_user_date_idx ON public.directives (user_id, date);
CREATE INDEX IF NOT EXISTS directives_primary_mission_id_idx ON public.directives (primary_mission_id);

ALTER TABLE public.missions ADD COLUMN IF NOT EXISTS directive_id INTEGER;
ALTER TABLE public.missions ADD COLUMN IF NOT EXISTS is_primary BOOLEAN NOT NULL DEFAULT FALSE;
CREATE INDEX IF NOT EXISTS missions_directive_id_idx ON public.missions (directive_id);
-- Historical data contains some duplicate user/day mission rows. Preserve those
-- rows while enforcing one canonical Directive-linked primary mission per day.
CREATE UNIQUE INDEX IF NOT EXISTS missions_primary_user_date_unique
  ON public.missions (user_id, date)
  WHERE user_id IS NOT NULL AND is_primary = TRUE;
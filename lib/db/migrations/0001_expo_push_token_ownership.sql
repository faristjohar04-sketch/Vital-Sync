CREATE TABLE IF NOT EXISTS public.expo_push_tokens (
  id SERIAL PRIMARY KEY,
  user_id TEXT,
  token TEXT NOT NULL UNIQUE,
  created_at TIMESTAMP DEFAULT NOW()
);

ALTER TABLE public.expo_push_tokens
  ADD COLUMN IF NOT EXISTS user_id TEXT;
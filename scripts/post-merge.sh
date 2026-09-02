#!/bin/bash
set -e
pnpm install --frozen-lockfile
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 \
  -f lib/db/migrations/0001_expo_push_token_ownership.sql

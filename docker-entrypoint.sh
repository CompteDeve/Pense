#!/bin/sh
set -e

node scripts/migrate.mjs

if [ "$SEED_DEMO" = "true" ]; then
  node scripts/seed.mjs
fi

exec node server.js

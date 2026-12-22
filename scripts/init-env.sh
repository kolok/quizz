#!/usr/bin/env sh
# Create .env from .env.example when it does not exist yet.
set -eu
cd "$(dirname "$0")/.."

if [ ! -f .env ]; then
  cp .env.example .env
  echo "Created .env from .env.example"
fi

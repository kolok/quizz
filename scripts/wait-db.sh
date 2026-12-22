#!/usr/bin/env sh
# Wait until the docker-compose Postgres service is healthy.
set -eu
cd "$(dirname "$0")/.."
i=0
until [ "$(docker compose ps --format '{{.Health}}' db 2>/dev/null)" = "healthy" ]; do
  i=$((i + 1))
  if [ "$i" -gt 60 ]; then
    echo "Database did not become healthy in time" >&2
    exit 1
  fi
  sleep 1
done
echo "Database is ready"

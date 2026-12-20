#!/usr/bin/env bash
# Encrypted pg_dump of the whole database. Usage: scripts/backup.sh <out-file.dump.age>
# Env: BACKUP_DATABASE_URL, BACKUP_AGE_RECIPIENT (age public key).
# Uses pg_dump from PATH if its major version matches the server; else installs it (PGDG apt, Linux).
# The plain dump only flows through the pipe: never on disk, never printed.
set -euo pipefail

OUT="${1:?usage: backup.sh <out-file>}"
: "${BACKUP_DATABASE_URL:?BACKUP_DATABASE_URL is not set}"
: "${BACKUP_AGE_RECIPIENT:?BACKUP_AGE_RECIPIENT is not set}"

# Any psql can read the version; ubuntu runners ship one.
num="$(psql "$BACKUP_DATABASE_URL" -XtAc 'SHOW server_version_num')"
MAJOR="$((num / 10000))"
echo "server major version: $MAJOR"

SUDO="$([ "$(id -u)" = 0 ] || echo sudo)"
PG_DUMP="/usr/lib/postgresql/$MAJOR/bin/pg_dump"
if [ ! -x "$PG_DUMP" ] && command -v pg_dump >/dev/null &&
  [ "$(pg_dump --version | grep -oE '[0-9]+' | head -1)" = "$MAJOR" ]; then
  PG_DUMP="$(command -v pg_dump)"
fi
if [ ! -x "$PG_DUMP" ]; then
  command -v apt-get >/dev/null || { echo "install pg_dump $MAJOR first" >&2; exit 1; }
  $SUDO install -d /usr/share/postgresql-common/pgdg
  $SUDO curl -fsSL -o /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc \
    https://www.postgresql.org/media/keys/ACCC4CF8.asc
  echo "deb [signed-by=/usr/share/postgresql-common/pgdg/apt.postgresql.org.asc] https://apt.postgresql.org/pub/repos/apt $(lsb_release -cs)-pgdg main" |
    $SUDO tee /etc/apt/sources.list.d/pgdg.list >/dev/null
  $SUDO apt-get update -qq
  $SUDO apt-get install -y -qq "postgresql-client-$MAJOR" >/dev/null
fi
command -v age >/dev/null || $SUDO apt-get install -y -qq age >/dev/null

"$PG_DUMP" --format=custom --no-owner --no-privileges --dbname="$BACKUP_DATABASE_URL" |
  age -r "$BACKUP_AGE_RECIPIENT" >"$OUT"

# An empty or tiny file means the dump failed silently.
size="$(wc -c <"$OUT")"
if [ "$size" -lt 1024 ]; then
  echo "backup too small ($size bytes)" >&2
  exit 1
fi
echo "backup ok: $(basename "$OUT"), $size bytes (encrypted)"

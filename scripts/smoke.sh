#!/usr/bin/env bash
# Smoke test a deployment. Usage: scripts/smoke.sh <base-url>
# Read only, no bookings. Sends the Vercel bypass header when VERCEL_AUTOMATION_BYPASS_SECRET is set.
set -euo pipefail

BASE="${1:?usage: smoke.sh <base-url>}"
BASE="${BASE%/}"
case "$BASE" in http*) ;; *) BASE="https://$BASE" ;; esac

HEADERS=()
if [ -n "${VERCEL_AUTOMATION_BYPASS_SECRET:-}" ]; then
  HEADERS=(-H "x-vercel-protection-bypass: $VERCEL_AUTOMATION_BYPASS_SECRET")
fi

BODY="$(mktemp)"
trap 'rm -f "$BODY"' EXIT

# Prints the HTTP status of GET <path>, body in $BODY. 3 tries, 10 s apart, 15 s each.
fetch() {
  local code
  for try in 1 2 3; do
    code="$(curl -sS -o "$BODY" -w '%{http_code}' --max-time 15 "${HEADERS[@]+"${HEADERS[@]}"}" "$BASE$1" || true)"
    if [ "$code" = 200 ] || [ "$code" = 404 ] || [ "$try" = 3 ]; then
      echo "$code"
      return
    fi
    sleep 10
  done
}

code="$(fetch /sei)"
if [ "$code" != 200 ] || ! grep -q 'Sei' "$BODY"; then
  echo "FAIL GET /sei: status $code or no 'Sei' in page" >&2
  exit 1
fi
echo "ok   GET /sei"

code="$(fetch /api/health)"
case "$code" in
  200) echo "ok   GET /api/health" ;;
  404) echo "skip GET /api/health (404, endpoint not built yet)" ;;
  *) echo "FAIL GET /api/health: status $code" >&2; exit 1 ;;
esac

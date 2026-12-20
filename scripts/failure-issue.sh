#!/usr/bin/env bash
# Opens one alert issue, or comments on the open one with the same title.
# Usage: scripts/failure-issue.sh <title> <label> <body>. Needs GH_TOKEN and GH_REPO.
# Body: step names and run URL only. No logs, no data.
set -euo pipefail

TITLE="${1:?title}"
LABEL="${2:?label}"
BODY="${3:?body}"

gh label create "$LABEL" --color d73a4a --description "Automated alert" 2>/dev/null || true

existing="$(gh issue list --state open --label "$LABEL" --limit 100 --json number,title \
  --jq "map(select(.title == \"$TITLE\")) | .[0].number // empty")"

if [ -n "$existing" ]; then
  gh issue comment "$existing" --body "$BODY"
  echo "commented on #$existing"
else
  gh issue create --title "$TITLE" --label "$LABEL" --body "$BODY"
fi

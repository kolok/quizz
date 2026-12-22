#!/usr/bin/env bash
# Refuse les commandes git (et gh) qui modifient l'historique ou le dépôt distant.
set -euo pipefail

input=$(cat)
command=$(printf '%s' "$input" | python3 -c "import json,sys; d=json.load(sys.stdin); print(d.get('command') or '')" 2>/dev/null || true)

# Lecture seule : toujours autoriser.
if [[ -z "$command" ]]; then
  echo '{ "permission": "allow" }'
  exit 0
fi

blocked=$(GIT_CMD="$command" python3 -c '
import os, re, sys
cmd = os.environ.get("GIT_CMD", "").strip()
patterns = [
    r"\bgit\s+commit\b",
    r"\bgit\s+push\b",
    r"\bgit\s+add\b",
    r"\bgit\s+restore\s+--staged\b",
    r"\bgit\s+reset\b",
    r"\bgit\s+rebase\b",
    r"\bgit\s+merge\b",
    r"\bgit\s+cherry-pick\b",
    r"\bgit\s+revert\b",
    r"\bgit\s+am\b",
    r"\bgit\s+stash\s+(push|save|drop|clear|pop|apply)\b",
    r"\bgit\s+tag\s+(-a|-s|-m|[^-]|\s*$)",
    r"\bgit\s+branch\s+(-D|-d|-m|-M)\b",
    r"\bgit\s+checkout\s+-b\b",
    r"\bgit\s+switch\s+-c\b",
    r"\bgit\s+worktree\s+add\b",
    r"\bgit\s+submodule\s+(add|update|--init)\b",
    r"\bgh\s+pr\s+create\b",
    r"\bgh\s+repo\s+create\b",
    r"\bgh\s+release\s+create\b",
]
for p in patterns:
    if re.search(p, cmd, re.I):
        print("yes")
        sys.exit(0)
print("no")
')

if [[ "$blocked" == "yes" ]]; then
  MSG='HARNESS: git/gh write commands are forbidden (no commit, push, add, rebase, etc.). User commits manually. See HARNESS.md § Git.'
  CMD="$command" REASON="$MSG" python3 -c '
import json, os
print(json.dumps({
  "permission": "deny",
  "user_message": os.environ["REASON"],
  "agent_message": "Do not retry git write commands. Suggest the user run them locally if needed.",
}))
'
  exit 0
fi

echo '{ "permission": "allow" }'
exit 0
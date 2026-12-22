#!/usr/bin/env bash
set -euo pipefail

input=$(cat)
subagent_type=$(printf '%s' "$input" | python3 -c "
import json, sys
d = json.load(sys.stdin)
print(d.get('subagent_type') or d.get('type') or '')
" 2>/dev/null || true)

case "$subagent_type" in
  explore|shell|ci-investigator|generalPurpose)
    msg="Subagent '$subagent_type' started: intentional delegation — use a sufficient (often faster) model for bounded work. Main model for architecture and risky edits. See HARNESS.md and agents/skills/delegate-tasks/SKILL.md."
    ;;
  *)
    msg="Subagent started: delegate simple tasks (explore quick, targeted tests). See HARNESS.md."
    ;;
esac

MSG="$msg" python3 -c 'import json, os; print(json.dumps({"agent_message": os.environ["MSG"]}))'
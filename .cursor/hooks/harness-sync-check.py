#!/usr/bin/env python3
"""Post-edit hook: suggest harness updates when structural files change.

Paths are resolved relative to the project root (two levels above this file),
so the harness keeps working wherever the folder is copied.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
MANIFEST = REPO_ROOT / "agents" / "harness-manifest.json"


def extract_edited_path(payload: dict) -> str | None:
    """Best-effort path from Cursor hook JSON (shapes may vary)."""
    for key in ("file_path", "path", "filePath"):
        val = payload.get(key)
        if isinstance(val, str) and val.strip():
            return val.lstrip("/")

    tool_input = payload.get("tool_input") or payload.get("input") or {}
    if isinstance(tool_input, dict):
        for key in ("path", "file_path", "filePath"):
            val = tool_input.get(key)
            if isinstance(val, str) and val.strip():
                return val.lstrip("/")
        args = tool_input.get("arguments") or {}
        if isinstance(args, dict):
            for key in ("path", "file_path"):
                val = args.get(key)
                if isinstance(val, str) and val.strip():
                    return val.lstrip("/")

    return None


def rel_path(raw: str) -> str:
    p = Path(raw)
    try:
        return str(p.relative_to(REPO_ROOT))
    except ValueError:
        return raw.replace("\\", "/")


def load_manifest() -> dict:
    if not MANIFEST.is_file():
        return {"triggers": []}
    return json.loads(MANIFEST.read_text(encoding="utf-8"))


def main() -> None:
    try:
        payload = json.load(sys.stdin)
    except json.JSONDecodeError:
        print("{}")
        return

    raw_path = extract_edited_path(payload)
    if not raw_path:
        print("{}")
        return

    path = rel_path(raw_path)
    harness_prefixes = (
        "HARNESS.md",
        "agents/",
        ".claude/",
        ".cursor/hooks",
        ".cursor/rules",
        ".cursor/hooks.json",
    )
    if any(path == p or path.startswith(p) for p in harness_prefixes):
        print("{}")
        return

    manifest = load_manifest()
    matches: list[dict] = []
    for trigger in manifest.get("triggers", []):
        pattern = trigger.get("pattern")
        if not pattern:
            continue
        if re.search(pattern, path):
            matches.append(trigger)

    if not matches:
        print("{}")
        return

    lines = [
        "Harness sync (Quizz): the edited file may require updating agent harness docs/skills.",
        f"Edited: {path}",
    ]
    for tr in matches:
        lines.append(f"- Trigger '{tr.get('id', '?')}': {tr.get('reason', '')}")
        for target in tr.get("suggest_updates", []):
            lines.append(f"  → review/update: {target}")
    lines.append("Apply skill agents/skills/harness-sync/SKILL.md; see HARNESS.md.")

    out = {"additional_context": "\n".join(lines)}
    print(json.dumps(out, ensure_ascii=False))


if __name__ == "__main__":
    main()
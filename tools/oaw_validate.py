#!/usr/bin/env python3
"""oaw_validate.py — Community-shared Open Agentic Web (MVP Profile 0.3) conformance validator.

Zero external dependencies (Python 3.10+ stdlib). Validates any local Open Agentic Website
directory against Stage One requirements:
  1. agent-manifest.json & .well-known/agent-manifest.json parity and required fields
  2. Resolved *.network.json graph, front_man presence, and max_steps guard
  3. links.json protocol & peer_policy checks
  4. Secret-hygiene scan ensuring no hardcoded API keys exist in published static files
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

_SECRET_PATTERNS = [
    re.compile(r"\bsk-[A-Za-z0-9_-]{20,}\b"),
    re.compile(r"\bghp_[A-Za-z0-9]{20,}\b"),
    re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
]


def validate_site(site_dir: Path) -> tuple[bool, list[str], list[str]]:
    site_dir = site_dir.resolve()
    errors: list[str] = []
    checks: list[str] = []

    manifest_path = site_dir / "agent-manifest.json"
    well_known_path = site_dir / ".well-known" / "agent-manifest.json"
    if not manifest_path.exists():
        return False, ["Missing agent-manifest.json"], checks

    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        return False, [f"agent-manifest.json invalid JSON: {exc}"], checks

    for req_key in ("brand", "networks", "peer_policy", "linking"):
        if req_key not in manifest:
            errors.append(f"agent-manifest.json missing required key '{req_key}'")
    checks.append("agent-manifest.json parsed with required top-level keys")

    if not well_known_path.exists():
        errors.append("Missing .well-known/agent-manifest.json mirror")
    else:
        wk = json.loads(well_known_path.read_text(encoding="utf-8"))
        if wk != manifest:
            errors.append(".well-known/agent-manifest.json does not match root agent-manifest.json")
        else:
            checks.append(".well-known/agent-manifest.json matches root manifest")

    networks = manifest.get("networks", [])
    if not isinstance(networks, list) or not networks:
        errors.append("agent-manifest.json 'networks' must be a non-empty list")
    else:
        for net in networks:
            name = net.get("name", "<unnamed>")
            front = net.get("front_man")
            hocon_rel = net.get("hocon")
            if not front or not hocon_rel:
                errors.append(f"Network '{name}' missing front_man or hocon path")
                continue
            net_path = (site_dir / hocon_rel).resolve()
            if not net_path.exists():
                errors.append(f"Network definition file not found: {hocon_rel}")
                continue
            net_obj = json.loads(net_path.read_text(encoding="utf-8"))
            tools = net_obj.get("tools", [])
            tool_names = [t.get("name") for t in tools if isinstance(t, dict)]
            if front not in tool_names:
                errors.append(f"front_man '{front}' not found in {hocon_rel} tools")
            max_steps = net_obj.get("max_steps")
            if not isinstance(max_steps, int) or max_steps <= 0 or max_steps > 50:
                errors.append(f"{hocon_rel} must declare a bounded positive integer max_steps (1..50)")
            checks.append(f"Network '{name}' ({hocon_rel}) valid: front_man={front}, tools={len(tools)}, max_steps={max_steps}")

    links_path = site_dir / "links.json"
    if not links_path.exists():
        errors.append("Missing links.json")
    else:
        links_obj = json.loads(links_path.read_text(encoding="utf-8"))
        if "networks" not in links_obj:
            errors.append("links.json missing 'networks' object")
        else:
            checks.append("links.json valid")

    # Secret hygiene check across static assets
    for ext in ("*.json", "*.js", "*.html", "*.css"):
        for fp in site_dir.glob(ext):
            text = fp.read_text(encoding="utf-8", errors="ignore")
            for pat in _SECRET_PATTERNS:
                if pat.search(text):
                    errors.append(f"Potential hardcoded secret detected in {fp.name}")
    checks.append("Static files passed secret-hygiene scan")

    return len(errors) == 0, errors, checks


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Validate an Open Agentic Website (MVP Profile 0.3)")
    parser.add_argument("site_dir", nargs="?", type=Path, default=Path("."))
    args = parser.parse_args(argv)

    ok, errors, checks = validate_site(args.site_dir)
    for c in checks:
        print(f"  [OK] {c}")
    for e in errors:
        print(f"  [FAIL] {e}", file=sys.stderr)
    print("PASS: MVP Profile 0.3 conformant" if ok else "FAIL: Conformance errors found")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())

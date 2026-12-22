#!/usr/bin/env python3
"""Run all packaged Python templates in a temporary directory and check outputs."""

from __future__ import annotations

import json
import os
import subprocess
import sys
import shutil
from pathlib import Path


def main() -> int:
    root = Path(__file__).resolve().parents[1]
    template_root = root / "templates" / "python"
    manifest = json.loads((template_root / "manifest.json").read_text(encoding="utf-8"))
    environment = dict(os.environ)
    environment["MPLBACKEND"] = "Agg"
    failures = []
    workdir = root / "test" / ".tmp-python-smoke"
    if workdir.exists():
        shutil.rmtree(workdir, ignore_errors=True)
    workdir.mkdir(parents=True, exist_ok=True)
    try:
        for item in manifest:
            script = template_root / item["id"] / item.get("entrypoint", "main.py")
            print(f"[run] {item['id']}", flush=True)
            result = subprocess.run(
                [sys.executable, str(script), "--seed", "2027"],
                cwd=workdir,
                env=environment,
                capture_output=True,
                text=True,
                timeout=300,
            )
            if result.returncode != 0:
                failures.append(f"{item['id']}: exit {result.returncode}\n{result.stderr[-2000:]}")
                continue
            missing = [output for output in item.get("outputs", []) if not (workdir / output).is_file()]
            if missing:
                failures.append(f"{item['id']}: missing outputs {missing}")
    finally:
        shutil.rmtree(workdir, ignore_errors=True)
    if failures:
        print("\nFAILURES:", file=sys.stderr)
        for failure in failures:
            print(failure, file=sys.stderr)
        return 1
    print(f"ok: {len(manifest)} templates ran and produced their declared outputs")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

"""Bounded follow-up checks in a disposable GitHub Actions checkout.

Cron is only a wake-up signal. Never treat a cached index as a fresh check.
"""
from datetime import datetime, timezone
import json
import os
import subprocess
import sys
import time
from pathlib import Path

from quick_update import ROOT, PARSED, full_due, show_window, check


def run(*args, stdin=None, timeout=90):
    return subprocess.run(args, cwd=ROOT, input=stdin, text=True, check=True,
                          stdout=subprocess.PIPE, timeout=timeout).stdout.strip()


def publish_check(checked, snapshot):
    # Keep unchanged checks out of main and the website build queue.
    branch = "refs/heads/score-checks"
    prev = run("git", "ls-remote", "origin", branch)
    parents = []
    if prev:
        run("git", "fetch", "--depth=1", "origin", branch)
        parents = ["-p", run("git", "rev-parse", "FETCH_HEAD")]
    payload = json.dumps({"checked": checked, "snapshot": snapshot})
    blob = run("git", "hash-object", "-w", "--stdin", stdin=payload)
    tree = run("git", "mktree", stdin=f"100644 blob {blob}\tindex.json\n")
    commit = run("git", "commit-tree", tree, *parents, "-m", "DCI index check")
    run("git", "push", "origin", f"{commit}:{branch}")


def interval(events, now):
    return 30 if show_window(events, now) else 210


def shift():
    if os.environ.get("GITHUB_ACTIONS") != "true" or os.environ.get("GITHUB_REF") != "refs/heads/main":
        raise SystemExit("Only run on the main Actions runner")
    events = ROOT / "docs/data/upcoming.json"
    report = ROOT / "data/scrape_report.txt"
    scores = PARSED / "dci_events.json"
    headlines = PARSED / "dci_news.json"
    marker = Path(os.environ["RUNNER_TEMP"]) / "cadence-checked"
    os.environ["CADENCE_INDEX_MARKER"] = str(marker)
    end = time.monotonic() + 4 * 3600
    news_due = status_due = 0
    while time.monotonic() < end:
        start = time.monotonic()
        now = datetime.now(timezone.utc)
        delay = interval(json.loads(events.read_text()), now)
        marker.unlink(missing_ok=True)
        print("DCI check", now.isoformat(), "target interval", delay, flush=True)
        before = scores.read_bytes()
        previous = json.loads(headlines.read_text())
        try:
            check("scrape_drumcorpsnet.py", str(now.year))
            if start >= news_due and scores.read_bytes() == before:
                check("scrape_news.py")
                news_due = start + 210
        except subprocess.SubprocessError as exc:
            print("::warning::Source check interrupted", exc, flush=True)
        current = json.loads(headlines.read_text())
        for row in (previous, current):
            row.pop("updated", None)
        changed = scores.read_bytes() != before or current != previous
        if not changed and full_due(report.read_text(), now):
            # Let the next queued shift start with a full sweep if this one is ending.
            subprocess.run(["bash", "scraper/run_all.sh", "update"], check=True,
                           cwd=ROOT, timeout=900)
            changed = True
        if changed:
            # Never publish unvalidated results or overwrite a newer main.
            subprocess.run([sys.executable, "scraper/build_data.py"], cwd=ROOT, check=True)
            subprocess.run([sys.executable, "scraper/validate_data.py"], cwd=ROOT, check=True)
            run("git", "add", "-A", "data", "docs/data")
            if run("git", "diff", "--cached", "--name-only"):
                run("git", "commit", "-m", "Refresh validated season data")
                # A UI-only release can land during the shift. Rebase only
                # disjoint changes, and never force-push generated data.
                run("git", "fetch", "origin", "main")
                run("git", "rebase", "FETCH_HEAD")
                run("git", "push", "origin", "HEAD:main")
                subprocess.run(["gh", "workflow", "run", "pages.yml", "--ref", "main"],
                               check=True, timeout=45)
        if marker.exists() and start >= status_due:
            snapshot = json.loads((ROOT/"docs/data/meta.json").read_text())["updated"]
            try:
                publish_check(marker.read_text(), snapshot)
                status_due = start + 200
            except subprocess.SubprocessError as exc:
                print("::warning::Unable to publish check time", exc, flush=True)
        time.sleep(max(0, start + delay - time.monotonic()))


if __name__ == "__main__":
    shift()

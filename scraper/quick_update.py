"""Short checks between full season rebuilds, using existing public inputs."""
import json
import os
import subprocess
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PARSED = ROOT / "data/parsed"


def show_window(events, now):
    # Include late West Coast results through the following UTC morning.
    return any(e.get("date") in {now.date().isoformat(),
               (now.date() - timedelta(days=1)).isoformat() if now.hour < 9 else None}
               and e.get("date") for e in events)


def full_due(report, now):
    try:
        finished = datetime.strptime(report.split("finished=")[1].strip(),
                                     "%Y-%m-%d %H:%M:%S UTC").replace(tzinfo=timezone.utc)
    except (IndexError, ValueError):
        return True
    return now - finished >= timedelta(minutes=28) or finished > now


def check(script, *args):
    subprocess.run([sys.executable, str(ROOT/"scraper"/script), *args],
                   cwd=ROOT, check=True, timeout=90,
                   env={**os.environ, "FETCH_RETRIES": "1"})


def main():
    now = datetime.now(timezone.utc)
    report = ROOT / "data/scrape_report.txt"
    if full_due(report.read_text() if report.exists() else "", now):
        subprocess.run(["bash", "scraper/run_all.sh", "update"], cwd=ROOT, check=True)
        return True

    events = json.loads((ROOT / "docs/data/upcoming.json").read_text())
    live = show_window(events, now)
    results = PARSED / "dci_events.json"
    old = results.read_bytes()
    news = PARSED / "dci_news.json"
    previous = json.loads(news.read_text())
    previous.pop("updated", None)
    deadline = time.monotonic() + 235
    first = True
    while True:
        start = time.monotonic()
        check("scrape_drumcorpsnet.py", str(now.year))
        if results.read_bytes() != old:
            return True
        if first:
            check("scrape_news.py")
            current = json.loads(news.read_text())
            current.pop("updated", None)
            if previous != current:
                return True
            first = False
        if not live or start + 30 >= deadline:
            return False
        time.sleep(max(0, start + 30 - time.monotonic()))


if __name__ == "__main__":
    changed = main()
    print("Rebuild requested" if changed else "No new results or headlines detected")
    with open(os.environ["GITHUB_OUTPUT"], "a") as out:
        print("publish=" + str(changed).lower(), file=out)

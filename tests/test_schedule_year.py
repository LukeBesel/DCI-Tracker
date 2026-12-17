import json
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scraper"))
import scrape_drumcorpsnet as mirror

def test_recurring_show_uses_score_season(tmp_path,monkeypatch):
    monkeypatch.setattr(mirror, "PARSED", tmp_path)
    (tmp_path / "dci_upcoming.json").write_text(json.dumps([
        dict(name="Innovations In Brass",url=f"https://www.dci.org/events/{y}-innovations-in-brass/")
        for y in [2026, 2027]
    ]))
    for year in [2026, 2027]:
        url=mirror._canonical_url_map(year)["innovations in brass"]
        assert url.endswith(f"/{year}-innovations-in-brass/")

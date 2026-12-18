import json
import sys
from pathlib import Path
from datetime import datetime, timezone

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scraper"))
import quick_update as quick
import scrape_news as news


def test_windows():
    events = [{"date": "2027-07-01"}]
    now = datetime(2027, 7, 2, 5, tzinfo=timezone.utc)
    assert quick.show_window(events, now)
    assert not quick.show_window(events, now.replace(hour=9))
    assert not quick.show_window([{}], now)
    assert not quick.full_due("finished=2027-07-02 04:33:00 UTC\n", now)
    assert quick.full_due("finished=2027-07-02 04:32:00 UTC", now)
    assert quick.full_due("incomplete", now)


def test_only_changed_content_publishes(monkeypatch, tmp_path):
    monkeypatch.setattr(quick, "ROOT", tmp_path)
    monkeypatch.setattr(quick, "PARSED", tmp_path)
    monkeypatch.setattr(quick, "full_due", lambda *args: False)
    path = tmp_path / "docs/data/upcoming.json"
    path.parent.mkdir(parents=True)
    path.write_text("[]")
    scores = tmp_path / "dci_events.json"
    scores.write_text("[]")
    headlines = tmp_path / "dci_news.json"
    headlines.write_text('{"updated":"old","articles":[]}')
    monkeypatch.setattr(quick, "check", lambda *args: headlines.write_text('{"updated":"new","articles":[]}'))
    assert not quick.main()
    monkeypatch.setattr(quick, "check", lambda *args: headlines.write_text('{"articles":[1]}'))
    assert quick.main()
    monkeypatch.setattr(quick, "check", lambda *args: scores.write_text("[1]"))
    assert quick.main()


def test_rss_adds_multiple_headlines(monkeypatch, tmp_path):
    monkeypatch.setattr(news, "PARSED", tmp_path)
    pages = {
        news.INDEX: '<span>12-01-2026</span><h3><a href="https://www.dci.org/news/old">Old</a></h3>',
        news.FEED: '<rss><channel>' + ''.join(
            f'<item><link>https://www.dci.org/news/{d}</link><title>Item</title>'
            f'<pubDate>{d} Dec 2026 12:00:00 GMT</pubDate></item>' for d in [12, 11, 12]
        ) + '</channel></rss>'
    }
    monkeypatch.setattr(news, "fetch", lambda url, **kwargs: pages.get(url, ""))
    assert news.main() == 0
    articles = json.loads((tmp_path / "dci_news.json").read_text())["articles"]
    assert [a["date"] for a in articles] == ["2026-12-12", "2026-12-11", "2026-12-01"]


def test_shift_interval():
    import season_shift
    now = datetime(2027, 7, 2, 5, tzinfo=timezone.utc)
    assert season_shift.interval([], now) == 210
    assert season_shift.interval([{"date":"2027-07-01"}], now) == 30


def test_check_marker_requires_fresh_parseable_index(monkeypatch, tmp_path):
    import scrape_drumcorpsnet as mirror
    marker = tmp_path / "checked"
    monkeypatch.setenv("CADENCE_INDEX_MARKER",str(marker))
    valid = '<a href="/scores/dci/7">Finals (2026)</a>'
    for fresh in (None, "challenge", valid.replace("2026", "2025")):
        monkeypatch.setattr(mirror,"fetch",lambda url, force=False: fresh if force else valid)
        mirror._index_for_year(2026)
        assert not marker.exists()
    monkeypatch.setattr(mirror,"fetch",lambda *a,**kw:valid)
    assert mirror._index_for_year(2026)
    assert datetime.fromisoformat(marker.read_text()).tzinfo == timezone.utc

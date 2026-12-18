"""Build a public tree without premium score files. Never deploy the raw docs tree."""
from pathlib import Path
import shutil
import sys

ROOT = Path(__file__).resolve().parents[1]
PRIVATE = ('captions','judges','recaps','wgi/captions','wgi/judges','caption_titles.json')

def build(out):
    src = ROOT/'docs'
    protected = {src/'data'/part for part in PRIVATE}
    def exclude(folder, entries):
        return [name for name in entries if Path(folder)/name in protected]
    shutil.copytree(src, out, ignore=exclude)
    for part in PRIVATE:
        if (out/'data'/part).exists():
            raise RuntimeError('Premium data in release')
    site = 'https://cadencescores.com/'
    html = out/'index.html'
    html.write_text(html.read_text().replace('https://lukebesel.github.io/DCI-Tracker/',site))
    (out/'robots.txt').write_text(f'User-agent: *\nAllow: /\nSitemap: {site}sitemap.xml\n')
    (out/'sitemap.xml').write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        f'<url><loc>{site}</loc></url>\n<url><loc>{site}planner/</loc></url>\n</urlset>\n')

if __name__ == '__main__':
    build(Path(sys.argv[1]))

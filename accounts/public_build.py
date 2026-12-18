"""Build a public tree without premium score files. Never deploy the raw docs tree."""
from pathlib import Path
import shutil
import sys
from zipfile import ZipFile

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

def check_android(archive):
    # Inspect packaged assets directly. Capacitor can leave stale files
    # in the native project even when the web input is clean.
    with ZipFile(archive) as package:
        paths = {name.replace('\\', '/').lower() for name in package.namelist()}
        roots = ['assets/public/', 'base/assets/public/']
        if not any(root+'app.js' in paths for root in roots):
            raise ValueError('Missing bundled Cadence app')
        protected = tuple('/data/'+part+'/' for part in PRIVATE)
        reports = [name for name in paths if any(part in '/'+name+'/' for part in protected)]
        if reports:
            raise ValueError(f'Found {len(reports)} protected report paths')
        print('No protected report paths in', archive.name)

if __name__ == '__main__':
    if sys.argv[1] == '--check-android':
        try:
            check_android(Path(sys.argv[2]))
        except ValueError as exc:
            raise SystemExit(str(exc))
    else:
        build(Path(sys.argv[1]))

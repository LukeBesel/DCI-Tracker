"""Assemble a standalone preview with entirely synthetic competitions."""
from pathlib import Path
from datetime import date, timedelta
import json, shutil, subprocess, sys, tempfile

root = Path(__file__).resolve().parents[1]
out = Path(sys.argv[1]) if len(sys.argv) > 1 else root / 'preview-site'
if out.exists():
    raise SystemExit('Use a fresh checkout or move preview-site before rebuilding.')
seasons = {}
names = ['Copper Horizon','Silver Aurora','Golden Tide','Quartz Brigade','Prism Winds','Ember Line',
         'Midnight Atlas','Tidal Echo','North Prism','Crimson Harbor','Skyward Pulse','Violet Beacon']
routes = [
    ['Sacramento, CA','Reno, NV','Salt Lake City, UT','Denver, CO','Omaha, NE','St. Louis, MO','Indianapolis, IN'],
    ['Portland, OR','Boise City, ID','Billings, MT','Fargo, ND','Minneapolis, MN','Madison, WI','Indianapolis, IN'],
    ['San Diego, CA','Phoenix, AZ','Albuquerque, NM','Dallas, TX','Memphis, TN','Nashville, TN','Indianapolis, IN'],
    ['Boston, MA','Philadelphia, PA','Pittsburgh, PA','Columbus, OH','Detroit, MI','Chicago, IL','Indianapolis, IN']]
for year in [2025,2026]:
    events=[]
    for i in range(7):
        for j,path in enumerate(routes):
            if i==6 and j:continue
            day=date(year,6,25)+timedelta(days=i*3)
            city=path[i]
            lineup=names[3*j:3*j+3] if i<6 else names
            rows=[dict(corps=n,score=round(69+3.2*i+((names.index(n)*7+i*3+year)%13)*0.37,3))
                  for n in lineup]
            rows.sort(key=lambda r:-r['score'])
            for place,row in enumerate(rows,1):row['place']=place
            events.append(dict(year=year,date_iso=day.isoformat(),date_display=day.strftime('%B %d, %Y'),
                name='Sample · '+city.split(',')[0]+' Showcase',location=city,slug=f'sample-{year}-{i}-{j}',
                url='',recap_url='',classes=[{'class':'World Class','results':rows}],source='sample'))
    seasons[year]=events
with tempfile.TemporaryDirectory() as temp:
    staging=Path(temp)
    sources=staging/'scraper'
    sources.mkdir()
    for file in ['common.py','build_data.py','build_wgi.py','build_judges.py']:
        shutil.copy(root/'scraper'/file,sources)
    parsed=staging/'data'/'parsed'
    parsed.mkdir(parents=True)
    def save(p,obj):p.write_text(json.dumps(obj))
    events=sum(seasons.values(),[])
    save(parsed/'dci_events.json',events)
    save(parsed/'corps_profiles.json',{})
    wgi=[]
    for event in events:
        dt=date.fromisoformat(event['date_iso'])-timedelta(days=110)
        classes=[{'division':div,'class':'Independent World','results':[dict(r,corps=r['corps']+' '+div) for r in event['classes'][0]['results']]} for div in ['Color Guard','Percussion','Winds']]
        wgi.append(dict(event,classes=classes,date_iso=dt.isoformat(),date_display=dt.strftime('%b %d, %Y'),circuit='WGI'))
    save(parsed/'wgi_events.json',wgi)
    subprocess.run([sys.executable,str(sources/'build_data.py')],check=True)
    web=staging/'docs'
    for path in ('rankings.json','wgi/rankings.json','seasons/2026.json','wgi/seasons/2026.json'):
        if not json.loads((web/'data'/path).read_text()):raise ValueError(path)
    for sub in ('','wgi'):
        path=web/'data'/sub/'meta.json'
        meta=json.loads(path.read_text())
        meta['source']={'name':'Fictional sample results','url':''}
        save(path,meta)
    save(web/'data/offseason.json',[])
    save(web/'data/news.json',{'articles':[],'items':[]})
    index_path=web/'data/captions/index.json'
    captions=json.loads(index_path.read_text())
    for year,shows in seasons.items():
        rows=[]
        for event in shows:
            for place,entry in enumerate(event['classes'][0]['results']):
                total=entry['score']
                ge=round(total*0.4,2)
                vis=round(total*0.30+(place%3-1)*0.18,2)
                mus=round(total-ge-vis,2)
                def triple(sub):
                    unit=round(2*sub/3,2)
                    return [unit,unit,round(sub*2-unit*2,2),sub]
                rows.append([event['date_iso'],event['name'],'World Class',entry['corps'],
                             round(ge/2,2),round(ge-round(ge/2,2),2),ge,*triple(vis),*triple(mus),0,total])
        save(web/f'data/captions/{year}.json',rows)
        save(web/f'data/recaps/{year}.json',[])
        captions['seasons'].append({'year':year,'rows':len(rows)})
    save(index_path,captions)
    save(web/'onthisday.json',{})
    for file in ['index.html','app.js','app.css','sw.js','wrapped.js','recap.js','charts.js','arcade.js','install.js','manifest.webmanifest']:
        shutil.copy(root/'docs'/file,web)
    for folder in ['icons','lib','planner']:
        shutil.copytree(root/'docs'/folder,web/folder)
    (web/'lib/config.js').write_text('window.CadConfig={PREVIEW:true,RELEASE:"preview-1",BASE_URL:"https://lukebesel.github.io/DCI-Tracker/",BASE_LABEL:"lukebesel.github.io/DCI-Tracker",RELAY_URL:"",ASK_ENABLED:false};')
    (web/'planner/config.js').write_text('window.CAD_PLANNER_ONLY=true;')
    (web/'robots.txt').write_text('User-agent: *\nDisallow: /\n')
    index=web/'index.html'
    s=index.read_text().replace('<head>','<head><meta name="robots" content="noindex">').replace('<body>','<body class="preview"><div class="sample-banner">PREVIEW · Fictional scores and routes · Live data paused</div>')
    import re
    s=re.sub(r'<meta (?:property="og:|name="twitter:|name="description).*?>','',s)
    index.write_text(s.replace('Cadence — DCI Scores, Rankings & History','Cadence · Interactive preview'))
    manifest=json.loads((web/'manifest.webmanifest').read_text())
    manifest.update(name='Cadence Preview',description='Sample marching arts scoreboard and tour replay')
    save(web/'manifest.webmanifest',manifest)
    for file in (web/'data').rglob('*.json'):
        text=file.read_text()
        if 'competitionsuite.com' in text or 'dcxmuseum.org' in text:raise ValueError(file)
    shutil.copytree(web,out)

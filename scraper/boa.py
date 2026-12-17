"""Update public BOA finals and announced tour dates from Music for All."""
import json,re,sys,time
from pathlib import Path
from datetime import datetime
from bs4 import BeautifulSoup
import requests

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'docs/boa.json'
BASE='https://marching.musicforall.org/'
states=dict(zip('Alabama Alaska Arizona Arkansas California Colorado Connecticut Delaware Florida Georgia Hawaii Idaho Illinois Indiana Iowa Kansas Kentucky Louisiana Maine Maryland Massachusetts Michigan Minnesota Mississippi Missouri Montana Nebraska Nevada New_Hampshire New_Jersey New_Mexico New_York North_Carolina North_Dakota Ohio Oklahoma Oregon Pennsylvania Rhode_Island South_Carolina South_Dakota Tennessee Texas Utah Vermont Virginia Washington West_Virginia Wisconsin Wyoming'.split(),'AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split()))
def soup(url):
    time.sleep(.45)
    r=requests.get(url,timeout=12)
    r.raise_for_status()
    return BeautifulSoup(r.content,'html.parser')
def parse(url):
    page=soup(url)
    head=page.select('h1')[-1]
    name=head.get_text(' ',strip=True)
    text=page.select_one('.post-content').get_text('\n',strip=True).split(name)[-1]
    info,finals=text.split('Competition Date',1)
    dates=re.findall(r'\d{1,2}/\d{1,2}/20\d\d',finals.splitlines()[0] + ' ' + ' '.join(finals.splitlines()[1:3]))
    venue,city,state=[t.strip() for t in info.split('Competition Date')[0].split('|')]
    state=states.get(state.replace(' ','_'),state)
    scores=[]
    for line in finals.splitlines():
        line=line.strip()
        if re.match('Outstanding|Prelim|Semi|Class |Full Recap',line,re.I):break
        m=re.match(r'^(\d{1,3}\.\d+)\s+(?:[—–-]\s*)?(.+)$',line)
        if m and 0<float(m[1])<=100:scores.append(dict(corps=m[2].strip(),score=float(m[1])))
    if not scores and "was canceled" in finals:return None
    if not scores or len(state)!=2:raise ValueError('no verified finals or location')
    return dict(name=name,date=datetime.strptime(dates[-1],'%m/%d/%Y').date().isoformat(),location=city+', '+state,site=venue,url=url,classes=[{'class':'Finals','results':scores}])
def main():
    old=json.loads(OUT.read_text()) if OUT.exists() else {'results':[],'schedule':[]}
    results={e['url']:e for e in old['results']}
    for link in soup(BASE+'results/').select('a[href]'):
        url=link['href']
        if not re.fullmatch(re.escape(BASE)+r'result/202[67]-[\w-]+/',url):continue
        if url in results and '--refresh' not in sys.argv:continue
        try:
            parsed=parse(url)
            if parsed:results[url]=parsed
        except Exception as exc:print('Skipped',url,str(exc)[:80])
    schedule=[]
    for box in soup(BASE+'schedule/').select('.event_text'):
        if not box.h1 or not box.h2:continue
        name,loc,when,*site=list(box.stripped_strings)
        day=re.match(r'([A-Za-z]+) (\d+)',when)
        if day and when!='Date TBD':
            day=datetime.strptime(day[0]+' 2027','%B %d %Y').date().isoformat()
        else:day=None
        schedule.append(dict(name=name,date=day,display=when,location=loc,site=', '.join(site),lineup=[],url=BASE+'2027schedule/'))
    if len(schedule)<len(old['schedule']) or not results:raise ValueError('partial calendar')
    OUT.write_text(json.dumps({'results':sorted(results.values(),key=lambda e:e['date'],reverse=True),'schedule':schedule},ensure_ascii=False,indent=1)+'\n')
    print(len(results),'finals',sum(len(e['classes'][0]['results']) for e in results.values()),'scores',len(schedule),'shows')
if __name__=='__main__':main()

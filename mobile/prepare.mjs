// Include an offline snapshot and refresh data from the same public site.
import {readFileSync,existsSync,renameSync,mkdtempSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
execFileSync(process.env.PYTHON || 'python3',['../scraper/validate_data.py']);
const meta=JSON.parse(readFileSync('../docs/data/meta.json'));
if(!meta.seasons.length || meta.source?.name==="Fictional sample results")throw Error("Missing real results");
if(existsSync("www")) renameSync("www",mkdtempSync("./.previous-")+"/www");
execFileSync(process.env.PYTHON || 'python3',['../accounts/public_build.py','www']);
for(const path of ['www/app.js','www/planner/tour.js','www/social.js']){
  const code=readFileSync(path,'utf8');
  const fetchData=`async function latestScoreFile(path,options){
    const timeout=new AbortController();
    const timer=setTimeout(()=>timeout.abort(),5000);
    try {
      const response=await fetch("https://lukebesel.github.io/DCI-Tracker/"+path.replace(/^\\.\\.\\//,""),
        {...options,cache:"no-cache",signal:timeout.signal});
      if(response.ok)return response;
    } catch {} finally {clearTimeout(timer);}
    return fetch(path,options);
  }\n`;
  const updated=path.includes("tour.js")?code.replace('await fetch(url)','await ((url.startsWith("../data/")||url==="../boa.json")?latestScoreFile(url):fetch(url))'):
    code.replaceAll('fetch("data/','latestScoreFile("data/').replaceAll('fetch("boa.json")','latestScoreFile("boa.json")');
  if(updated===code)throw Error("Mobile data integration changed");
  writeFileSync(path,fetchData+updated);
}

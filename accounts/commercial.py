"""Assemble a separate commercial host build. Keep GitHub Pages purchase-free."""
from pathlib import Path
import json,shutil,sys,subprocess
root=Path(__file__).resolve().parents[1]
out=Path(sys.argv[1] if len(sys.argv)>1 else 'dist')
if out.exists():raise SystemExit('Use a fresh output folder')
from public_build import build
build(out)
account=out/'account'
shutil.copytree(root/'accounts/site/account',account)
shutil.copyfile(root/'accounts/matchups.js',account/'matchups.js')
# Publish only performer names needed for the comparison selectors.
subprocess.run([sys.executable, str(root/'scraper/build_reports.py')], check=True)
rosters={}
for f in (root/'.cadence-private/reports/captions').glob('[0-9]*.json'):
 names=sorted(set(r[3] for r in json.loads(f.read_text())))
 if len(names)>1:rosters[f.stem]=names
(account/'rosters.js').write_text("const rosters="+json.dumps(rosters)+";")
p=account/'index.html'
s=p.read_text()
s=s[:s.index('<header>')]+'''<a class="back" href="../">← Cadence</a>
<header>
<div><h1>Cadence <em>Plus</em></h1><strong>$4.99 a year</strong></div>
<ul><li>Caption scores &amp; judge sheets</li><li>Head-to-head comparisons</li><li>Show plans &amp; reminders</li></ul>
</header><p id="salesNotice" role="status" hidden>New subscriptions aren’t open yet. You can still sign in to your account.</p>'''+s[s.index('</header>')+9:]
s=s.replace('<h2>My season</h2>','<h2>Sign in</h2>').replace('Email me a sign-in link or code','Send email code')
s=s.replace('<button id="checkout" hidden>Test annual checkout · $4.99</button>',
 '''<button id="checkout" hidden>Subscribe · $4.99 a year</button><small class="renew">Renews yearly in USD. Cancel before renewal in Manage or cancel.</small>''')
s=s.replace('</style>','''body{max-width:740px;padding:18px 14px 50px}
.back{color:#175267;font-weight:650;text-decoration:none}
header{padding:18px 20px;background:radial-gradient(ellipse at top right,#18676e,transparent 75%),#102a46}
header div{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px}
header h1{font-size:24px;margin:0;letter-spacing:-.9px}header em{color:#ffcf62;font-style:normal}
header strong{color:#ffda8b;font-size:15px}
header ul{list-style:none;padding:0;margin:10px 0 0;font-size:15px}
header li:before{content:"✓";color:#87ebcb;margin-right:9px}
#checkout[hidden]+.renew{display:none}.renew{display:block;margin-bottom:12px}
@media(max-width:370px){header{padding:14px}header h1{font-size:21px}header strong{font-size:14px}}
#salesNotice{max-width:420px;margin:12px auto;padding:12px 15px;border-left:3px solid #e4ad33;background:var(--surface-1,#fff);font-size:14px}
#salesNotice[hidden]{display:none}
header,section,article,#login{border-radius:12px}
header{background:#123453}
body{background:#f2f4f8}
body[data-theme=dark]{color-scheme:dark;--surface-1:#1b2430;--border:#364458;--text-secondary:#c9d2de;background:#101721;color:#eef4ff}
body[data-theme=dark] :is(section,article,input,textarea,select){background:var(--surface-1);color:inherit;border-color:var(--border)}
body[data-theme=dark] .back{color:#ffce69}
body[data-theme=dark] #message{color:#493607}
body[data-theme=dark] .secondary{background:#29394e;color:#f6f8fd}
@media(min-width:900px){body:has(#login:not([hidden])){display:grid;grid-template-columns:1fr 1fr;align-items:start;max-width:940px;gap:0 24px}
body:has(#login:not([hidden])) .back{grid-column:1/-1}
body:has(#login:not([hidden])) #login{grid-column:2;grid-row:2/6;width:100%}
#salesNotice{margin:0;width:100%;max-width:none;box-sizing:border-box}}
</style><link rel="stylesheet" href="../lib/auth.css">''')
s=s.replace('<section id="editor" hidden>', '''<section id="analysis" hidden><h2>Head to head</h2>
<form id="match"><label>Season<select id="matchYear"></select></label>
<label>First corps<select id="leftCorps"></select></label><label>Second corps<select id="rightCorps"></select></label>
<button>Compare shared shows</button></form><div id="matchups" aria-live="polite"></div></section>
<section id="editor" hidden>''').replace('</style>','''select{display:block;width:100%;padding:12px;font:inherit;border:1px solid #bdcbd2;border-radius:12px;margin:6px 0 12px;background:white}
summary{cursor:pointer;font-weight:700;padding:12px 0}details{border-top:1px solid #ddd}
.split{height:40px;position:relative;font-variant-numeric:tabular-nums}
.split i{position:absolute;bottom:5px;height:6px;border-radius:5px}
.split:after{content:"";position:absolute;bottom:3px;height:10px;background:#123;width:1px;left:50%}
</style>''').replace('</html>','<script src="rosters.js"></script><script src="matchups.js"></script></html>')
s=s.replace('<script src="account.js">','<script src="../lib/profile.js"></script><script src="../lib/auth.js"></script><script src="account.js">')
p.write_text(s)
p=account/'account.js'
s=p.read_text().replace('cadence-billing-test','cadence-live').replace('plus_accounts','cadence_members').replace('season_plans','cadence_plans').replace('el("editor").hidden=!active;', 'el("analysis").hidden=el("editor").hidden=!active;').replace('Free account · Upgrade to save show nights.','Free account')
s=s.replace('el("checkout").hidden=!!a', 'el("checkout").hidden=!salesOpen||!!a')
s=s.replace('if(token){\n el("login")','''let salesOpen=false;
async function checkSales(){
  try{
    const f=await request("/functions/v1/cadence-live/status");
    salesOpen=[f.sales,f.key,f.signing,f.priceOK,f.origin].every(flag=>flag===true);
  }catch{}
  el("salesNotice").hidden=salesOpen;
}
if(token){
 el("login")''').replace('run(async()=>{await load();if(!el("portal")','run(async()=>{const profile=document.createElement("section");el("controls").before(profile);if(!await CadProfile(profile))return;profile.remove();await checkSales();await load();if(!el("portal")')
s=s.replace('if(token){\n el("login")','if(!token)checkSales();\nif(token){\n el("login")')
s=""""use strict";
const scheme=matchMedia("(prefers-color-scheme: dark)");
function applyTheme(){
 const pref=localStorage.getItem("cad-theme");
 document.body.dataset.theme=pref==="light"||pref==="dark"?pref:scheme.matches?"dark":"light";
}
applyTheme();scheme.addEventListener("change",applyTheme);
"""+s.removeprefix('"use strict";')
p.write_text(s+'\nCadAuth.mount(document.getElementById("send"),true);\n')
# Keep the guarded account build available for isolated QA. Public builds
# omit its assets and links while the guest preview is open.
billing_preview = sys.argv[2:] == ["--billing-preview"]
if billing_preview:
    p=out/'index.html'
    p.write_text(p.read_text().replace('<a id="statsBtn"','<a class="joinPlus" href="account/">Plus</a><a id="statsBtn"').replace('<footer class="foot">','<footer class="foot"><a href="account/">Cadence Plus · $4.99/year</a>'))
    p=out/'app.css'
    p.write_text(p.read_text()+'\n.joinPlus{background:#ffca58;color:#152944!important;border-radius:15px;padding:6px 10px;font-weight:700;font-size:13px}\n')
(out/'_headers').write_text((root/'accounts/site/_headers').read_text().replace('/*','/account/*'))

p=out/'lib/config.js'
p.write_text(p.read_text().replace("COMMERCIAL: false","COMMERCIAL: true" if billing_preview else "COMMERCIAL: false").replace('"https://lukebesel.github.io/DCI-Tracker/"','location.origin + "/"').replace('"lukebesel.github.io/DCI-Tracker"','location.host'))
# Fail the build if template edits silently skip a sales guard.
client=(account/'account.js').read_text()
required=('let salesOpen=false;', 'await checkSales();await load();',
          'el("checkout").hidden=!salesOpen||', '/functions/v1/cadence-live/status',
          '/rest/v1/cadence_members?', 'every(flag=>flag===true)')
if any(token in client for token in ('cadence-billing-test','plus_accounts','season_plans')) or not all(
        client.count(token)==1 for token in required):
    raise SystemExit('Unexpected account template or missing sales guard')

# Cloudflare Pages uses the top-level 404 to disable its SPA fallback.
# Missing reports must stay uncached, including on a custom domain.
with (out/'_headers').open('a') as headers:
    for path in ('/auth/*','/data/captions/*','/data/recaps/*','/data/judges/*',
                 '/data/wgi/captions/*','/data/wgi/judges/*','/data/caption_titles.json'):
        headers.write(f'\n{path}\n  Cache-Control: private, no-store\n  X-Robots-Tag: noindex\n')

if not (out/'404.html').is_file():
    raise SystemExit('Pages requires a top-level 404.html to prevent SPA fallback')

if not billing_preview:
    shutil.rmtree(account)
    account.mkdir()
    (account/'index.html').write_text('<!doctype html><meta charset="utf-8"><title>Cadence</title><meta http-equiv="refresh" content="0;url=../#/community"><a href="../#/community">Open Community</a>')

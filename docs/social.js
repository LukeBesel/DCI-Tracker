(()=>{
"use strict";
const escape=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const $=id=>document.getElementById(id);
const boa=()=>CadPublic("boa.json",()=>fetch("boa.json").then(r=>r.json()));
window.boaView=async(app,view,requested,stale)=>{
 const {results:archive,schedule}=await boa();
 if(stale())return;
 if(!location.hash.startsWith("#/boa"))return;
 const shows=view==="shows",bands=view==="bands";
 const board=window.CadBoard;let followingOnly=false;
 const ranked=e=>e.classes[0].results.map((r,i,rows)=>({...r,event:e,place:rows.findIndex(x=>x.score===r.score)+1}));
 const years=[...new Set(archive.map(e=>+e.date.slice(0,4)))].sort((a,b)=>b-a);
 const choices=board.selectable(years.concat(schedule.filter(e=>e.date).map(e=>+e.date.slice(0,4))));
 const selected=choices.includes(requested)?requested:years[0]||choices[0];
 const results=bands?archive:archive.filter(e=>+e.date.slice(0,4)===selected);
 const all=results.flatMap(ranked);
 const season=[...new Set(results.map(e=>e.date.slice(0,4)))].sort().join("–");
 const searchHint=shows?"Find a city, venue or show":bands?"Find a finalist by band or state":"Find a band, city or show";
 const names=[...new Set(all.map(r=>r.corps))].sort();
 app.innerHTML='<div class="social boa"><div class="boaTitle"><h1>'+
 (shows?(schedule.find(e=>e.date)?.date.slice(0,4)||"Upcoming")+' schedule':bands?'Band finder':'<select id="boaYear" aria-label="Season">'+choices.map(y=>'<option '+(y===selected?'selected':'')+'>'+y+'</option>').join("")+'</select> finals')+'</h1><p>'+
 (shows?schedule.length+' announced events · '+schedule.filter(e=>e.date).length+' with dates':results.length+' competitions · '+names.length+' finalists')+
 '</p></div>'+(shows?'<p class="boaNote">'+('Dates and venues can change. '+(schedule.some(e=>e.lineup?.length)?'Select a show for its published lineup.':'Band lineups are pending.'))+'</p>':'')+'<div class="boardTools"><input id="findBand" type="search" placeholder="'+searchHint+'" aria-label="'+searchHint+'">'+(shows?'':'<button id="boaStars" aria-pressed="false">★ Following</button>')+'</div><div id="boaRows"></div></div>';
 if($("boaYear")){
  $("boaYear").onchange=e=>location.hash="#/boa?y="+e.target.value;
  const prev=years.find(y=>y<selected);
  if(selected>=new Date().getFullYear()||!all.length)$("boaRows").insertAdjacentHTML("beforebegin",board.opening(selected,all.length,prev,"#/boa?y="+prev));
  if(!all.length){app.querySelector(".boardTools").hidden=true;app.querySelector(".boaTitle p").hidden=true;return;}
 }
 const score=(n,s)=>'<div class="line"><span>'+escape(n)+'</span><b>'+s.toFixed(3)+'</b></div>';
 function render(){
  const query=$("findBand").value.trim().toLowerCase(),match=s=>s.toLowerCase().includes(query);
  const cards=[];
  if(bands){
   for(const name of names.filter(n=>match(n)&&(!followingOnly||board.follows(n,"BOA")))){
    const entries=all.filter(r=>r.corps===name).sort((a,b)=>b.event.date.localeCompare(a.event.date));
    cards.push('<details class="card"><summary><span class="teamLine">'+board.icon(name,"BOA")+escape(name)+' · '+entries.length+(entries.length===1?' final':' finals')+'</span></summary>'+board.star(name,'BOA')+'<p>Best finals score · '+Math.max(...entries.map(r=>r.score)).toFixed(3)+'</p>'+entries.map(r=>score(r.event.date+' · #'+r.place+' · '+r.event.name,r.score)).join("")+'</details>');
   }
  }else for(const e of shows?schedule:results){
   const list=shows?[]:ranked(e),info=[e.name,e.site,e.location,...(e.lineup||[])].join(" ");
   const visible=list.filter(r=>(match(info)||match(r.corps))&&(!followingOnly||board.follows(r.corps,'BOA')));
   if(followingOnly&&!visible.length)continue;
   if(!match(info)&&!visible.length)continue;
   cards.push('<article class="card"><div class="scoreDate">'+escape(shows?(e.display||board.date(e.date)):board.date(e.date))+'</div><h2>'+escape(e.name)+'</h2><p>'+escape([e.location,e.site].filter(Boolean).join(" · "))+'</p>'+
    (!shows&&!query&&!followingOnly&&!cards.length?board.podium(list.map(r=>({...r,event:e.name,date:e.date})),"BOA","Finals",null):"")+
    (shows?(e.lineup?.length?'<p>'+escape(e.lineup.join(' · '))+'</p>':''):'<details '+(query||!cards.length?'open':'')+'><summary>Finals · '+visible.length+' bands</summary>'+visible.map(r=>'<div class="line">'+board.badge(r.place)+'<div class="teamLine">'+board.icon(r.corps,"BOA",true)+'<strong>'+escape(r.corps)+'</strong></div><b>'+r.score.toFixed(3)+'<small>'+(r.place===1?'Leader':(list[0].score-r.score).toFixed(3)+' back')+'</small></b>'+board.star(r.corps,"BOA")+'</div>').join("")+'</details>')+
    '<a class="source" href="'+escape(e.url)+'" target="_blank" rel="noopener">Official '+(shows?'schedule':'recap')+' ↗</a></article>');
  }
  $("boaRows").innerHTML=cards.join("")||(followingOnly?"<p>Star bands in Finals to follow their scores here.</p>":"<p>No matches. Try a different name.</p>");
 }
 if($("boaStars"))$("boaStars").onclick=()=>{followingOnly=!followingOnly;$("boaStars").setAttribute("aria-pressed",followingOnly);render();};
 $("boaRows").onclick=e=>{if(followingOnly&&e.target.closest("[data-star]"))setTimeout(()=>{if($("boaRows"))render();},0);};
 $("findBand").oninput=render;render();
};
const base="https://ggnjvgvtzmqqmzljpydp.supabase.co";
const apikey="sb_publishable_NWckeo2X0NXzmofvUM8kJw_XInASIgr";
async function api(path,method="GET",body,representation,upsert=false){
 const token=sessionStorage.getItem("cad-session");
 const headers={apikey};
 if(token)headers.Authorization="Bearer "+token;
 if(upsert)headers["x-upsert"]="true";
 if(representation)headers.Prefer="return=representation";
 const file=body instanceof File;
 if(body)headers["Content-Type"]=file?body.type:"application/json";
 const r=await fetch(base+path,{method,headers,body:body?(file?body:JSON.stringify(body)):undefined,cache:"no-store"});
 if(!r.ok){
  if(r.status===401&&token){if(sessionStorage.getItem("cad-session")===token){
    CadAuth.clear();
    if(location.hash.startsWith("#/community"))location.reload();
   }
   throw Error("Session expired. Reload to sign in.");}
  if(r.status===429)throw Error("Email limit reached. Please wait before requesting another code.");
  if(path.includes("/auth/"))throw Error("Sign-in unavailable. Check your code or request a new one.");
  if(path.includes("/storage/"))throw Error("File unavailable or upload limit reached. Check file size and group access.");
  throw Error("Could not complete this action. Check your access or try again.");
 }
 const text=await r.text();return text?JSON.parse(text):null;
}
const db=(path,...args)=>api("/rest/v1/"+path,...args);
const following=new Set(JSON.parse(localStorage.getItem("cad-community-follow")||"[]"));
const mark=(n,type)=>{
 const url=window.CadMarks.url(n,type?.split(" ")[0]);
 return '<i class="face" aria-hidden="true">♫'+(url?'<img src="'+escape(url)+'" alt="" onerror="this.remove()">':'')+'</i>';
};
const ensembleTypes=["DCI World Class","DCI Open Class","DCI All-Age","DCI Other","BOA","WGI Color Guard","WGI Percussion","WGI Winds","Other"];
const typeLabel=t=>t.replace(/^(DCI|WGI) /,"$1 – ");
const typeOptions=ensembleTypes.map(t=>'<option value="'+t+'">'+typeLabel(t)+'</option>').join("");
const starters=[
 ["DCI Tour Talk","Show nights, drum corps and life on the road","M4 19h5l10-5v20L9 29H4z M19 20l15-10v28L19 28 M9 29l3 8h6"],
 ["BOA Band Room","Regional weekends and marching band traditions","M10 32V12l23-5v20M10 18l23-5M10 32a5 4 0 1 1-10 0a5 4 0 1 1 10 0M33 27a5 4 0 1 1-10 0a5 4 0 1 1 10 0"],
 ["WGI After Hours","Color guard, percussion and winds","M5 38L16 4M15 7C24 2 27 14 38 9L32 27C20 31 19 19 9 25"],
 ["Rookie Corner","First seasons, audition tips and questions","M21 3l5 12 13 1-10 9 3 13-11-7-12 7 3-13-10-9 14-1z"]
].map(([title,about,path],i)=>({id:"ca000000-0000-4000-8000-00000000000"+(i+1),title,about,path}));
const isOpen=id=>starters.some(g=>g.id===id);
window.cadSignOut=async()=>{
 try{await api("/auth/v1/logout?scope=local","POST");}
 finally{CadAuth.clear();location.reload();}
};
let inbox=[],seenAlerts=new Set();
async function checkInbox(){
 const token=sessionStorage.getItem("cad-session");
 if(!token)return;
 const updates=await db("rpc/tour_inbox","POST",{});
 if(token!==sessionStorage.getItem("cad-session"))return;
 inbox=updates.filter(r=>r.posted!==(sessionStorage.getItem("seen-"+r.group_id)||""));
 const tab=document.querySelector('#nav [data-route="community"]');
 if(tab)tab.classList.toggle("unread",!!inbox.length);
 if($("inboxCount"))$("inboxCount").textContent=inbox.length?"Alerts · "+inbox.length:"Alerts";
 for(const r of inbox){
  const key=r.group_id+r.posted;
  if(seenAlerts.has(key))continue;
  seenAlerts.add(key);
  if(localStorage.getItem("cad-group-alerts")==="yes"&&window.Notification?.permission==="granted"){
   const opts={body:"A group you belong to posted an announcement.",tag:r.group_id};
   const registration=await navigator.serviceWorker?.getRegistration();
   if(registration)await registration.showNotification("Cadence · Group update",opts);
   else new Notification("Cadence · Group update",opts);
  }
 }
}
const poll=()=>checkInbox().catch(()=>{});
poll();setInterval(poll,60000);window.addEventListener("focus",poll);
// Build the picker only on demand. A missing circuit should not block the others.
async function pickShow(form,choose){
 const panel=document.createElement("dialog");
 panel.className="showChooser";panel.setAttribute("aria-label","Choose a show");
 panel.innerHTML='<div><strong>Choose a show</strong><button type="button" aria-label="Close shows">×</button></div><input type="search" aria-label="Search shows" placeholder="Show, city or circuit"><section></section><small role="status">Loading shows…</small>';
 form.append(panel);
 const search=panel.querySelector("input"),list=panel.querySelector("section"),status=panel.querySelector("small");
 panel.querySelector("button").onclick=()=>panel.close();
 let rollover;
 panel.onclose=()=>{clearTimeout(rollover);panel.remove();};
 panel.onkeydown=e=>{if(e.key==="Enter"&&e.target===search)e.preventDefault();};
 panel.showModal();search.focus();
 const shows=new Map();
 function draw(){
  const words=search.value.toLowerCase().split(/\s+/);
  const now=new Date();
  const rows=CadSeasonUtils.nearbyShows([...shows.values()],now)
   .filter(x=>words.every(w=>x.search.includes(w)||x.relative.toLowerCase().includes(w)));
  clearTimeout(rollover);
  if(panel.open)rollover=setTimeout(draw,new Date(now.getFullYear(),now.getMonth(),now.getDate()+1)-now+100);
  list.replaceChildren();
  const limit=Math.max(80,rows.filter(x=>x.relative).length);
  for(const row of rows.slice(0,limit)){
   const b=document.createElement("button");b.type="button";
   const title=document.createElement("strong"),meta=document.createElement("small");
   title.textContent=row.name;meta.textContent=row.info;
   if(row.relative){
    const badge=document.createElement("span");badge.textContent=row.relative;
    badge.className=row.offset===0?"nearDay today":"nearDay";b.append(badge);
   }
   b.append(title,meta);b.onclick=()=>{choose(row);panel.close();};list.append(b);
  }
  status.textContent=rows.length>limit?"Search to see more shows.":rows.length?"":shows.size?"No matching shows.":"Loading shows…";
 }
 search.oninput=draw;
 function add(events,circuit){
  for(const e of events||[]){
   if(!e.name)continue;
   const division=circuit==="WGI"?e.classes?.[0]?.division:"";
   const type=division?"WGI "+division:circuit==="DCI"?"DCI Other":circuit;
   const time=Date.parse(e.date+"T12:00:00");
   const date=Number.isFinite(time)?new Date(time).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"}):e.display;
   const info=[division?type:circuit,date,e.location].filter(Boolean).join(" · ");
   const label=(e.name+" · "+info).slice(0,220);
   shows.set(label,{label,name:e.name,info,type,search:[label,e.date,e.site,e.venue].join(" ").toLowerCase(),date:e.date});
  }
  draw();
 }
 const read=path=>CadPublic(path,()=>fetch(path).then(r=>r.json()));
 async function season(prefix,circuit){
  const meta=await read(prefix+"meta.json");
  const years=meta.seasons.filter(x=>x.events).map(x=>Number(x.year));
  const now=new Date();
  const wanted=new Set([Math.max(...years)]);
  for(const delta of [-1,0,1]){
   const y=new Date(now.getFullYear(),now.getMonth(),now.getDate()+delta).getFullYear();
   if(years.includes(y))wanted.add(y);
  }
  await Promise.all([...wanted].map(async year=>add(await read(prefix+"seasons/"+year+".json"),circuit)));
 }
 const loads=await Promise.allSettled([
  season("data/","DCI"),season("data/wgi/","WGI"),
  read("data/upcoming.json").then(rows=>add(rows,"DCI")),
  boa().then(b=>add([...(b.results||[]),...(b.schedule||[])],"BOA"))
 ]);
 if(!shows.size)status.textContent="Shows unavailable. Close to post without a show.";
 else if(loads.some(x=>x.status==="rejected"))status.textContent="Some schedules are unavailable.";
}
 // A visitor can try the feed without creating a member or writing to storage.
 function guestFeed(host){
  host.innerHTML=`<div class="guestHeading"><h2>Community</h2><strong>Test mode</strong></div>
   <p>Only you see your test posts. Leaving clears them.</p>
   <form class="guestComposer"><input maxlength="500" aria-label="Try a post" placeholder="What’s on your mind?">
    <label title="Add photo"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="2" y="3" width="20" height="18" rx="3"/><circle cx="8" cy="9" r="2"/><path d="M3 18l6-5 3 3 5-6 5 6"/></svg>
    <input type="file" aria-label="Add photo" accept="image/jpeg,image/png,image/webp"></label>
    <button type="submit">Post</button></form><div class="guestPhoto" role="status"></div>
   <div class="guestPosts" aria-live="polite"></div>`;
  const feed=host.querySelector(".guestPosts"),form=host.querySelector("form");
  const [input,file]=form.querySelectorAll("input"),submit=form.querySelector("button"),preview=host.querySelector(".guestPhoto");
  function add(author,text,img,credit){
   const card=document.createElement("article");card.className="card";
   const by=document.createElement("strong"),body=document.createElement("p"),like=document.createElement("button");
   by.textContent=author;body.textContent=text;
   like.type="button";like.textContent="♡ Like";like.setAttribute("aria-pressed","false");
   like.onclick=()=>{
    const on=like.getAttribute("aria-pressed")!=="true";
    like.setAttribute("aria-pressed",String(on));like.textContent=on?"♥ Liked":"♡ Like";
   };
   card.append(by);if(text)card.append(body);
   if(img)card.append(img);
   const foot=document.createElement("footer");foot.append(like);
   if(credit)foot.append(credit);card.append(foot);feed.prepend(card);
  }
  function sample(name,text,slug,source,author,license){
   const image=new Image();image.alt=name;image.src="feed/"+slug+".jpg";image.loading="lazy";
   const credit=document.createElement("small");
   for(const [label,url] of [[author,"https://commons.wikimedia.org/wiki/File:"+source],[license==="by/2.0"?"CC BY 2.0":"CC BY-SA 4.0","https://creativecommons.org/licenses/"+license+"/"]]){
    const a=document.createElement("a");a.textContent=label;a.href=url;a.rel="noopener noreferrer";a.target="_blank";
    if(credit.childNodes.length)credit.append(" · ");credit.append(a);
   }
   add(name,text,image,credit);
  }
  sample("Jersey Surf","Which parade would you march all over again?","surf","Jersey_Surf_Drum_and_Bugle_Corps.jpg","Kenneth C. Zirkel","by-sa/4.0");
  sample("Crossmen","What drum break do you still tap on the steering wheel?","crossmen","Crossmen_marching_band_drum_line_(3688891856).jpg","Shaun C. Williams","by/2.0");
  sample("Oregon Crusaders · 2016","What was the first horn line you heard live?","oregon","2016_euphoniums_indy.jpg","PhilSCV","by-sa/4.0");
  let photo,revision=0;
  function reset(){
   revision++;photo=null;file.value="";preview.replaceChildren();submit.disabled=false;
  }
  file.onchange=async()=>{
   const selected=file.files[0],ticket=++revision;
   photo=null;if(!selected){reset();return;}
   submit.disabled=true;preview.textContent="Preparing photo…";
   try{
    const blob=await CadMedia.photo(selected);
    if(ticket!==revision||!host.isConnected)return;
    const img=new Image(),url=URL.createObjectURL(blob);
    img.alt="Your test photo";img.src=url;
    try{await img.decode();}finally{URL.revokeObjectURL(url);}
    if(ticket!==revision||!host.isConnected)return;
    photo=img;
    const remove=document.createElement("button");remove.textContent="Remove photo";remove.onclick=reset;
    preview.replaceChildren(img,remove);
   }catch(e){if(ticket===revision){reset();preview.textContent=e.message;}}
   finally{if(ticket===revision)submit.disabled=false;}
  };
  form.onsubmit=e=>{
   e.preventDefault();if(submit.disabled)return;
   if(!input.value.trim()&&!photo){preview.textContent="Write a post or add a photo.";input.focus();return;}
   add("You · Test post",input.value.trim(),photo);input.value="";reset();
  };
 }
window.communityView=async app=>{
 const token=sessionStorage.getItem("cad-session");
 const page=document.createElement("div");page.className="social stream";app.replaceChildren(page);
 if(!token&&!window.CadConfig?.SIGN_IN){
  const guest=document.createElement("section");
  guest.className="guestPreview";page.append(guest);
  guestFeed(guest);
  return;
 }
 if(token){
  page.textContent="Checking sign-in…";
  try{
   const user=await api("/auth/v1/user");
   if(!user?.id)throw Error("Sign in again.");
   if(!await CadProfile(page))return;
  }catch{
   if(page.isConnected){
    page.textContent="Unable to confirm your sign-in. ";
    const retry=document.createElement("button");retry.textContent="Retry";retry.onclick=()=>location.reload();page.append(retry);
   }
   return;
  }
  if(!page.isConnected||token!==sessionStorage.getItem("cad-session"))return;
 }
 page.innerHTML=`<div class="streamTools"><button id="postBtn" aria-controls="postVideo">＋ Post</button><button id="groupsBtn" aria-expanded="false" aria-controls="clubs">Groups</button></div>
 <div role="status" id="notice"></div>
 <section class="card" id="inbox" hidden><h2>Group alerts</h2><p>New announcements appear here while Cadence is open.</p><div id="updates"></div><button id="notify">Enable device alerts</button></section>
 <form id="signin" class="card" hidden><h2>Sign in to Community</h2><label>Email<input id="mail" type="email" autocomplete="email" required></label><label id="verify" hidden>Email code<input id="otp" autocomplete="one-time-code" inputmode="numeric"></label><button type="submit">Send email code</button><button type="button" id="restartEmail" hidden>Start over</button></form>
 <section class="card" id="clubs" hidden><div class="clubTop"><h2>Groups</h2><button id="inboxCount">Alerts</button></div>
 <div id="starterList"></div><h3>Private groups</h3><div id="myGroups"></div>
 <details><summary>＋ Create a private group</summary><p>Share the invite code privately. You approve each request.</p>
 <form id="create"><label>New group<input required maxlength="60" minlength="2" name="title" placeholder="Group name"></label><button>Create group</button></form></details><details><summary>Join with an invite code</summary>
 <form id="join"><label>Invite code<input required name="code"></label><button>Request access</button></form></details></section>
 <form id="postVideo" hidden>
 <div class="composeHead"><button type="button" id="closePost" aria-label="Close new post">×</button><strong>New post</strong></div>
 <div class="composeBody">
 <div class="authorRow"><span aria-hidden="true"></span><div><strong></strong><small id="audience"></small></div></div>
 <div class="composeTags">
 <button type="button" id="tagShow"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v5m10-5v5M3 11h18"/></svg>Show</button>
 <button type="button" id="tagMore" aria-expanded="false">More</button></div>
 <button type="button" id="showTag" hidden></button>
 <div id="formats" hidden><div id="bandFields"><select aria-label="Circuit" id="postType" name="ensemble" required>${typeOptions}</select><input aria-label="Corps, band or unit (optional)" placeholder="Corps, band or unit (optional)" name="corps" list="names" maxlength="110"></div>
 <select aria-label="Post format" name="kind" id="kind"><option value="photo">Photo</option><option value="video">YouTube link</option><option value="post">Text update</option><option value="announcement">Owner announcement</option><option value="pdf">Sheet music · PDF</option><option value="audio">Practice audio · MP3 / M4A</option></select></div>
 <textarea aria-label="Caption or update" name="caption" maxlength="240" placeholder="What’s on your mind?" rows="4"></textarea>
 <div id="musicField" hidden><label>Folder<select id="destination"><option value="">Unfiled</option></select></label><label>Group file · up to 10 MB<input type="file" name="music"></label><p>Six files per account while space is available. Members can download copies. Share only music you have permission to distribute.</p></div>
 <label id="photoField" hidden>Photo · JPEG, PNG or WebP up to 40 MB<input name="photo" type="file" accept="image/jpeg,image/png,image/webp"></label>
 <div id="videoField">
 <label>YouTube link<input name="link" type="url" placeholder="https://youtu.be/…"></label>
 <p>Group privacy doesn’t change who can watch on YouTube.</p></div>
 </div>
 <div class="composeFoot">
 <label class="shareConsent"><input type="checkbox" required> I have permission to share this content.</label>
 <div class="composeSend"><button type="button" id="addPhoto"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="m3 17 5-4 3 2 4-5 6 6"/></svg>Photo</button><button type="submit">Publish post</button></div></div></form>
 <details id="filters"><summary id="filterSummary">Filters</summary><div class="feedbar sortBar"><select id="room" aria-label="Feed"><option value="">Everyone</option></select><select id="sort" aria-label="Sort"><option value="new">Recent</option><option value="hot">Popular · 30 days</option><option value="following">Following</option></select></div>
 <form id="filterVideos"><select id="ensemble" aria-label="Corps or band type"><option value="">All circuits</option><option value="DCI">All DCI</option><option value="WGI">All WGI</option>${typeOptions}</select><input id="team" type="search" list="names" placeholder="All corps and bands" aria-label="Filter by corps or band"><datalist id="names"></datalist><button>Apply</button><button type="button" id="clearFilters">Reset</button></form>
 <div class="feedbar" id="categories"><button data-kind="all" class="selected">All</button><button data-kind="photo">Photos</button><button data-kind="video">Videos</button><button data-kind="post">Updates</button><button data-kind="announcement" hidden>Notices</button><button data-kind="music" hidden>Music</button></div>
 </details><div id="activeRoom" hidden></div><section class="card" id="library" hidden></section><section id="feed"></section><button hidden id="more">More posts</button>`;
 let offset=0,version=0,groups=[],audience="",category="all",userId="";
 const msg=text=>{if(page.isConnected){$("notice").textContent=text;if(text)$("notice").scrollIntoView({block:"nearest"});}};
 const safe=fn=>async e=>{e?.preventDefault();const target=e?.currentTarget;if(target?.dataset.busy)return;
  if(target)target.dataset.busy="1";
  const submit=target?.matches("#signin,#postVideo,.replies form")?target.querySelector("button:not([type=button])"):null;
  const label=submit?.textContent;
  const progress=submit&&target.querySelector('input[type=file]')&&[...target.querySelectorAll('input[type=file]')].some(i=>i.files.length)?document.createElement("progress"):null;
  if(progress){progress.setAttribute("aria-label","Uploading");submit.before(progress);}
  if(submit){submit.disabled=true;if(target.id!=="signin")submit.textContent="Publishing…";}
  try{msg("");await fn(e);}catch(err){msg(err.message);}finally{progress?.remove();if(target)delete target.dataset.busy;if(submit){submit.disabled=false;if(target.id!=="signin")submit.textContent=label;}}
 };
 function signed(){if(token)return true;$("signin").hidden=false;$("mail").focus();return false;}
 $("restartEmail").onclick=()=>location.reload();
 $("signin").onsubmit=safe(async()=>{
  const email=$("mail").value.trim();
  if($("verify").hidden){
   await api(CadAuth.emailPath,"POST",{email,create_user:true});$("verify").hidden=false;$("otp").required=true;$("signin").querySelector("[type=submit]").textContent="Verify code";$("mail").readOnly=true;$("otp").focus();msg(CadAuth.instructions);$("restartEmail").hidden=false;
  }else{
   const result=await api("/auth/v1/verify","POST",{email,type:"email",token:$("otp").value.trim()});
   await CadAuth.save(result);location.reload();
  }
 });
 if(!token){
  const form=$("signin");
  if(/^#\/(?:wgi\/)?(?:captions|breakdown|judges)(?:\?|$)/.test(location.hash)){
   form.querySelector("h2").textContent="Sign in to see caption scores";
  }
  if(location.hash.includes("?post="))form.querySelector("h2").textContent="Sign in to see this post";
  page.replaceChildren($("notice"),form);
  if(!location.hash.includes("?post=")){
   const preview=document.createElement("section");
   preview.className="guestPreview";
   const login=document.createElement("button");
   login.type="button";login.className="guestAccount";
   login.setAttribute("aria-label","Account");login.title="Account";
   login.setAttribute("aria-controls","signin");login.setAttribute("aria-expanded","false");
   login.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 5 0 0 1 16 0v2"/></svg>';
   login.onclick=()=>{
    const open=form.hidden;
    form.hidden=!open;preview.hidden=open;
    login.setAttribute("aria-expanded",String(open));
    login.title=open?"Close Account":"Account";login.setAttribute("aria-label",login.title);
    if(open){
     if(!form.querySelector(".authPrivacy"))window.CadAuth.mount(form);
     form.querySelector("h2").tabIndex=-1;form.querySelector("h2").focus();
    }else login.focus();
   };
   page.addEventListener("keydown",e=>{if(e.key==="Escape"&&!form.hidden)login.click();});
   page.prepend(login,preview);
   if(location.hash.startsWith("#/community"))guestFeed(preview);
   else form.querySelector("h2").textContent="Sign in for in-app reports";
   return;
  }
  form.hidden=false;window.CadAuth.mount(form);return;
 }
 page.classList.add("signedFeed");
 const beta=document.createElement("small");beta.className="communityBeta";
 beta.textContent="Community beta · Signed in · Posts are shared";
 page.prepend(beta);
 const composer=$("postVideo"),toggle=$("postBtn");
 const shell=document.createElement("dialog");
 shell.className="postShell";shell.setAttribute("aria-label","New post");
 const syncComposer=()=>{
  toggle.setAttribute("aria-expanded",String(!composer.hidden));
  if(!composer.hidden&&!shell.open){
   $("notice").textContent="";
   composer.querySelector(".composeHead").after($("notice"));
   const mobile=matchMedia("(max-width: 700px), (pointer: coarse)").matches;
   const target=mobile?$("closePost"):composer.elements.caption;
   target.autofocus=true;
   shell.showModal();
   target.focus({preventScroll:true});
   target.autofocus=false;
  }else if(composer.hidden&&shell.open){
   shell.close();flow.prepend($("notice"));
  }
 };
 const closePost=()=>{if(!composer.dataset.busy){composer.reset();composer.hidden=true;}};
 $("closePost").onclick=closePost;
 shell.oncancel=e=>{e.preventDefault();closePost();};
 const author=page.dataset.displayName;
 composer.querySelector(".authorRow strong").textContent=author;
 composer.querySelector(".authorRow span").textContent=author.split(/ +/).map(w=>w[0]).slice(0,2).join("").toUpperCase();
 new MutationObserver(syncComposer).observe(composer,{attributes:true,attributeFilter:["hidden"]});syncComposer();
 CadMedia.attachPreview($("postVideo").elements.photo);
 let directVideo=false;
 if(window.CadConfig?.DIRECT_VIDEO===true)db("rpc/video_uploads_enabled","POST",{}).then(enabled=>{
  if(!page.isConnected||enabled!==true)return;
  directVideo=true;
  $("kind").querySelector('[value="video"]').textContent="Video";
  $("videoField").insertAdjacentHTML("afterbegin",'<label>Clip · MP4 or WebM · 10 min, 50 MB max<input name="video" type="file" accept="video/mp4,video/webm"></label>');
 }).catch(()=>{}); // Fail closed during a rollout or network interruption.
 const sidebar=document.createElement("aside");sidebar.className="streamSide";
 const flow=document.createElement("div");flow.className="streamBody";
 sidebar.append(page.querySelector(".streamTools"),$("filters"));
 flow.append($("notice"),$("inbox"),$("clubs"),$("postVideo"),$("activeRoom"),$("library"),$("feed"),$("more"));
 page.replaceChildren(sidebar,flow);
 flow.append(shell);shell.append(composer);
 const tag=$("showTag");
 let show=null;
 function chooseShow(row){
  show=row;tag.hidden=!row;tag.textContent=row?row.label+"  ×":"";
  if(row&&ensembleTypes.includes(row.type)){
   $("postType").value=row.type;options(row.type);
  }
 }
 $("tagShow").onclick=()=>pickShow(composer,chooseShow);
 tag.onclick=()=>{chooseShow(null);if(!composer.elements.corps.value)$("postType").value="Other";};
 $("tagMore").onclick=()=>{
  $("formats").hidden=!$("formats").hidden;
  $("tagMore").setAttribute("aria-expanded",String(!$("formats").hidden));
 };
 composer.addEventListener("reset",()=>{
  chooseShow(null);
  $("formats").hidden=true;
  $("tagMore").setAttribute("aria-expanded","false");
 });
 $("addPhoto").onclick=()=>composer.elements.photo.click();
 composer.elements.photo.addEventListener("change",()=>{
  if(composer.elements.photo.files.length){$("kind").value="photo";types();}
 });
 composer.elements.photo.addEventListener("photoremoved",()=>{$("kind").value="post";types();composer.elements.caption.focus();});
 function directory(open){
  $("library").hidden=true;
  $("clubs").hidden=!open;
  $("groupsBtn").querySelector("span").textContent=open?"Back":"Groups";
  $("groupsBtn").setAttribute("aria-expanded",open);
  $("inbox").hidden=$("postVideo").hidden=true;
  $("feed").hidden=open;
  $("activeRoom").hidden=open||!$("room").value;
  $("more").hidden=open||!hasMore;
  $("filters").hidden=open;
  $("filters").open=false;
 }
 let hasMore=false;
 async function enterRoom(id){
  directory(false);$("room").value=id;category="all";$("ensemble").value="";$("team").value="";$("sort").value="new";await feed();
 }
 async function share(post){
  const url="https://cadencescores.com/#/community"+(post?"?post="+post:"");
  if(navigator.share)try{return await navigator.share({title:"Cadence",url});}catch(err){if(err.name==="AbortError")return;}
  try{await navigator.clipboard.writeText(url);msg("Link copied. Sign-in is required.");}
  catch{prompt("Copy this Cadence link",url);}
 }
 const button=(root,label,fn)=>{const b=document.createElement("button");b.textContent=label;b.onclick=safe(fn);root.append(b);};
 button($("clubs").querySelector(".clubTop"),"Invite friends",()=>share());
 const rosterTypes=new Map();
 const tools=sidebar.querySelector(".streamTools");
 const goFeed=(order,team="")=>safe(async()=>{
  directory(false);
  if(order){$("room").value="";$("ensemble").value="";$("team").value=team;category="all";$("sort").value=order;}
  await feed();await own();
 })();
 const community=CadCommunity({page,api,db,base,escape,rosters:rosterTypes,feed:(order,team)=>goFeed(order,team),
   groups:()=>{if($("clubs").hidden)$("groupsBtn").click();},discoverShow:()=>location.hash="#/events"});
 async function people(item,is_reply){
  const id=await db("rpc/byline","POST",{item,is_reply});
  if(!id)throw Error("Profile unavailable.");
  community.open("profile",id);
 }
 function byline(host,name,item,reply=false){
  host.replaceChildren();
  button(host,name,()=>people(item,reply));
  host.lastChild.className="personLink";
 }
 button(tools,"Account",()=>community.open());
 const addTab=(label,fn)=>{button(tools,label,fn);tools.prepend(tools.lastChild);};
 addTab("Discover",()=>community.open("discover"));
 addTab("Feed",()=>goFeed("new"));
 const shapes=["M3 10 12 3l9 7v11h-6v-7H9v7H3z","M20 20l-5-5M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0","M12 5v14M5 12h14","M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M16 4q7 3 0 7M18 15q4 1 4 6","M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21a8 7 0 0 1 16 0"];
 [...tools.children].forEach((el,i)=>{
  el.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+shapes[i]+'"/></svg><span>'+(i===2?"Post":el.textContent)+'</span>';
 });
 const own=()=>db("rpc/public_profile","POST",{person:null}).then(d=>{
  if(!page.isConnected)return;
  community.portrait(composer.querySelector(".authorRow span"),d?.photo);
  page.dataset.limited=d?.private?"yes":"no";
 }).catch(()=>{});
 own();
 page.addEventListener("click",e=>{
  for(const menu of page.querySelectorAll(".postMenu[open]"))if(!menu.contains(e.target))menu.open=false;
 });
 const roomAction=(room,task,value="")=>db("rpc/room_action","POST",{room,task,value});
 async function updateRoom(room,task,value){
  await roomAction(room,task,value);await roster();await feed();
 }
 async function roster(){
  const gs=await db("tour_groups?select=id,title,invite,owner_id,about,pinned,cover");
  const user=await api("/auth/v1/user");
  const requests=await db("tour_members?select=group_id,user_id,nickname,approved,coowner");
  if(!page.isConnected)return;
  userId=user.id;groups=gs;const prev=$("room").value;
  $("room").replaceChildren(new Option("Everyone",""));$("myGroups").replaceChildren();
  const list=$("starterList");list.replaceChildren();
  for(const g of starters){
   const joined=groups.some(x=>x.id===g.id);
   const card=document.createElement("article");list.append(card);
   card.innerHTML=`<div class="clubArt"><svg viewBox="-2 0 46 42" aria-hidden="true"><path d="${g.path}"/></svg></div><div><h4>${g.title}</h4><small>${g.about}</small></div><div class="clubButtons"></div>`;
   const buttons=card.lastChild;
   button(buttons,joined?"Open":"Join",async()=>{
    if(!joined){await db("rpc/join_starter","POST",{room:g.id});await roster();}
    if(!groups.some(x=>x.id===g.id))throw Error("Refresh Groups to check your membership.");
    await enterRoom(g.id);
   });
   if(joined)button(buttons,"Leave",async()=>{
    if(!confirm("Leave "+g.title+"?"))return;
    await db("tour_members?group_id=eq."+g.id+"&user_id=eq."+user.id,"DELETE");await roster();await feed();
   });
  }
  for(const g of groups){
   $("room").add(new Option(g.title,g.id));
   if(isOpen(g.id))continue;
   const area=document.createElement("article");$("myGroups").append(area);
   area.innerHTML="<h3>"+escape(g.title)+"</h3>";
   button(area,"Open",()=>enterRoom(g.id));
   const owner=g.owner_id===user.id;
   const deputy=requests.some(m=>m.group_id===g.id&&m.user_id===user.id&&m.coowner);
   g.admin=owner||deputy;
   if(g.cover)community.url("previews",g.cover).catch(()=>community.url("photos",g.cover)).then(src=>{
    const img=new Image();img.alt="";img.className="groupCover";img.onload=()=>area.prepend(img);img.src=src;
   }).catch(()=>{});
   if(g.about)area.append(Object.assign(document.createElement("p"),{textContent:g.about}));
   const members=document.createElement("div");
   button(area,"Members",async()=>{
    if(members.childElementCount)return members.replaceChildren();
    for(const m of await roomAction(g.id,"members"))button(members,m.name+" · "+m.role,()=>community.open("profile",m.id));
   });area.append(members);
   if(owner||deputy){
    const manage=document.createElement("details");
    manage.innerHTML="<summary>Members & invites</summary>";area.append(manage);
    button(manage,"Edit description",async()=>{const text=prompt("Group description (200 characters)",g.about||"");if(text!==null)await updateRoom(g.id,"about",text);});
    if(g.cover)button(manage,"Remove cover",()=>updateRoom(g.id,"cover",""));
    if(g.pinned)button(manage,"Unpin announcement",()=>updateRoom(g.id,"pin",""));
    button(manage,"Copy invite code",async()=>{try{await navigator.clipboard.writeText(g.invite);msg("Invite code copied. Share it privately.");}catch{prompt("Private invite code",g.invite);}});
    for(const m of requests.filter(m=>m.group_id===g.id&&m.user_id!==user.id)){
     const row=document.createElement("div");manage.append(row);row.textContent=m.nickname+(m.coowner?" · Co-owner ":" ");
     const q="tour_members?group_id=eq."+g.id+"&user_id=eq."+m.user_id;
     if(!m.approved)button(row,"Approve",async()=>{await db(q,"PATCH",{approved:true});await roster();});
     if(owner&&m.approved)button(row,m.coowner?"Revoke role":"Make co-owner",async()=>{
      if(!confirm((m.coowner?"Revoke co-owner access for ":"Allow approvals and removals by ")+m.nickname+"?"))return;
      await db("rpc/set_coowner","POST",{room:g.id,person:m.user_id,enabled:!m.coowner});await roster();
     });
     if(owner||!m.coowner)button(row,m.approved?"Remove":"Decline",async()=>{
      if(confirm("Remove "+m.nickname+" from this group?")){await db(q,"DELETE");await roster();}
     });
    }
   }
   if(!owner)button(area,"Report group",async()=>{if(confirm("Report this group for review?")){await community.connect("report_group",g.id);msg("Reported for review.");}});
   if(!owner)button(area,"Leave group",async()=>{if(confirm("Leave this group?")){await db("tour_members?group_id=eq."+g.id+"&user_id=eq."+user.id,"DELETE");await roster();await feed();}});
  }
  if(groups.some(g=>g.id===prev))$("room").value=prev;
 }
 $("groupsBtn").onclick=safe(async()=>{if(signed()){directory($("clubs").hidden);if(!$("clubs").hidden)await roster();}});
 $("create").onsubmit=safe(async e=>{await db("tour_groups","POST",{title:e.target.elements.namedItem("title").value.trim()});e.target.reset();await roster();});
 $("join").onsubmit=safe(async e=>{const a=e.target.elements;await db("rpc/request_tour_group","POST",{code:a.code.value.trim(),alias_name:"Member"});e.target.reset();msg("Request sent. Refresh Groups after approval.");});

 function options(type){
  const values=[...rosterTypes].filter(([,types])=>!type||types.has(type)||[...types].some(t=>t.startsWith(type+" "))).map(([name])=>name).sort();
  $("names").innerHTML=values.map(n=>'<option value="'+escape(n)+'"></option>').join("");
 }
 $("ensemble").onchange=()=>{$("team").value="";$("team").oninput();options($("ensemble").value);};
 $("postType").onchange=()=>options($("postType").value);
 $("postVideo").elements.corps.onchange=e=>{
  const matches=rosterTypes.get(e.target.value);
  if(matches?.size===1)$("postType").value=[...matches][0];
 };
 function types(){
  const kind=$("kind").value;
  const textOnly=kind==="post";
  const consent=composer.querySelector(".shareConsent");
  consent.hidden=textOnly;consent.querySelector("input").required=!textOnly;
  composer.elements.caption.required=kind!=="photo";
  composer.elements.caption.placeholder=kind==="photo"?"Add a caption…":kind==="post"?"What’s on your mind?":"Write a caption or update…";
  $("tagShow").hidden=["pdf","audio"].includes(kind);
  tag.hidden=!show||$("tagShow").hidden;
  $("addPhoto").hidden=!["photo","post"].includes(kind);
  $("photoField").hidden=kind!=="photo";
  $("photoField").nextElementSibling.hidden=kind!=="photo";
  $("videoField").hidden=kind!=="video";
  $("postVideo").elements.link.disabled=kind!=="video";
  $("musicField").hidden=!["pdf","audio"].includes(kind);
  $("postVideo").elements.music.accept=kind==="pdf"?"application/pdf":"audio/mpeg,audio/mp4";
 }
 $("kind").onchange=types;
 const draftKey=()=>"cadence:draft:"+userId+":"+audience;
 composer.elements.caption.addEventListener("input",()=>{
  try{if(userId)sessionStorage.setItem(draftKey(),composer.elements.caption.value);}catch{}
 });
 $("postBtn").onclick=()=>{
  if(!signed())return;
  if(!$("clubs").hidden)directory(false);
  if(audience!==$("room").value||!$("library").hidden)$("postVideo").reset();
  audience=$("room").value;
  try{if(userId&&composer.hidden&&!composer.elements.caption.value)composer.elements.caption.value=sessionStorage.getItem(draftKey())||"";}catch{}
  $("destination").replaceChildren(new Option("Unfiled",""));
  if(audience&&!isOpen(audience)&&$("library").hidden){
   const group=audience,select=$("destination");
   db("tour_folders?group_id=eq."+group+"&order=title").then(rows=>{
    if(page.isConnected&&group===audience&&$("library").hidden)select.replaceChildren(new Option("Unfiled",""),...rows.map(d=>new Option(d.title,d.id)));
   }).catch(()=>msg("Folders unavailable. Open Files to retry."));
  }
  $("audience").textContent=!audience&&page.dataset.limited==="yes"?"Followers":$("room").selectedOptions[0].textContent;
  for(const o of $("kind").options)o.disabled=(["pdf","audio","announcement"].includes(o.value)&&(!audience||isOpen(audience)))||(o.value==="announcement"&&!groups.some(g=>g.id===audience&&g.owner_id===userId));
  $("postType").value=$("ensemble").value==="DCI"||$("ensemble").value==="WGI"?"":$("ensemble").value;
  if(!$("postType").value)$("postType").value="Other";
  options($("postType").value);
  if(isOpen(audience)){
   $("postType").value="Other";
   $("postVideo").elements.corps.value=$("room").selectedOptions[0].textContent;
  }else if(starters.some(g=>g.title===$("postVideo").elements.corps.value))$("postVideo").elements.corps.value="";
  $("kind").value="post";types();$("postVideo").hidden=!$("postVideo").hidden;
 };
 $("inboxCount").onclick=safe(async()=>{
  if(!signed())return;
  $("inbox").hidden=!$("inbox").hidden;
  if($("inbox").hidden)return;
  await checkInbox();await roster();
  $("updates").textContent=inbox.length?"":"You’re caught up.";
  for(const r of inbox)button($("updates"),r.title+" · "+new Date(r.posted).toLocaleDateString(),async()=>{
   directory(false);$("room").value=r.group_id;$("team").value="";$("ensemble").value="";category="announcement";$("sort").value="new";
   $("inbox").hidden=true;
   await feed();sessionStorage.setItem("seen-"+r.group_id,r.posted);await checkInbox();
  });
 });
 const alertLabel=()=>{$("notify").textContent=localStorage.getItem("cad-group-alerts")==="yes"?"Turn off device alerts":"Enable device alerts";};
 alertLabel();
 $("notify").onclick=safe(async()=>{
  if(localStorage.getItem("cad-group-alerts")==="yes")localStorage.removeItem("cad-group-alerts");
  else if(window.Notification&&await Notification.requestPermission()==="granted")localStorage.setItem("cad-group-alerts","yes");
  else msg("Device alerts are unavailable. Your in-app inbox still works.");
  alertLabel();
 });
 $("postVideo").onsubmit=safe(async e=>{
  const {video,music,kind,link,photo,corps,caption,ensemble}=Object.fromEntries(new FormData(e.target));
  const destination=audience;
  if(destination!==$("room").value)throw Error("Reopen the composer to confirm the audience.");
  if(kind==="video"&&!directVideo&&!link)throw Error("Enter a YouTube link. Video uploads are paused.");
  if(kind==="video"&&!!video?.size===!!link)throw Error("Choose one file or one YouTube link.");
  const file=["pdf","audio"].includes(kind);
  if(file&&(!audience||!music.size||music.size>10485760||!(kind==="pdf"?["application/pdf"]:["audio/mpeg","audio/mp4"]).includes(music.type)))throw Error("Use a matching PDF or audio file up to 10 MB in a private group.");
  let youtube=null;
  if(kind==="video"&&link){
   let u;try{u=new URL(link);}catch{throw Error("Enter a valid YouTube link.");}
   if(u.protocol==="https:"&&["www.youtube.com","youtube.com","m.youtube.com","youtu.be"].includes(u.hostname))
    youtube=u.hostname==="youtu.be"?u.pathname.slice(1):u.pathname.startsWith("/shorts/")?u.pathname.split("/")[2]:u.searchParams.get("v");
   if(!/^[\w-]{11}$/.test(youtube||""))throw Error("Use a YouTube watch, Shorts or youtu.be link.");
  }else if(kind==="video")await CadMedia.video(video);
  const picture=kind==="photo"?await CadMedia.photo(photo):null;
  if(destination!==audience||destination!==$("room").value||e.target.hidden||!page.isConnected)throw Error("Confirm the audience and try again.");
  const folder=file?$("destination").value:null;
  if(kind!=="photo"&&!caption.trim())throw Error("Write a caption first.");
  const [clip]=await db("tour_clips","POST",{folder_id:folder||null,...(show&&!file?{show_tag:show.label}:{}),corps:corps.trim()||$("room").selectedOptions[0].textContent,caption:caption.trim(),group_id:audience||null,youtube,kind,ensemble},true);
  if(picture||file||kind==="video"&&!youtube)try{await api("/storage/v1/object/"+(picture?"cadence-photos/":file?"cadence-scores/":"cadence-clips/")+clip.id,"POST",picture||(file?music:video));}catch(error){await db("tour_clips?id=eq."+clip.id,"DELETE");throw error;}
  if(picture)await community.preview(picture,clip.id).catch(()=>{});
  try{sessionStorage.removeItem(draftKey());}catch{}
  e.target.reset();e.target.hidden=true;if(file&&!$("library").hidden)return library(audience,folder);category="all";$("ensemble").value="";$("team").value="";$("sort").value="new";await feed();
 });
 async function showPhoto(host,id,alt,preview=false){
  const img=document.createElement("img");img.alt=alt;img.className="sharedPhoto";host.append(img);
  try{
   const src=await community.url(preview?"previews":"photos",id);
   img.decoding="async";img.tabIndex=0;img.setAttribute("role","button");
   img.setAttribute("aria-label","View full photo · "+alt);
   img.onclick=()=>{
    const dialog=document.createElement("dialog"),close=document.createElement("button"),large=new Image();
    dialog.className="fullPhoto";dialog.setAttribute("aria-label","Full photo");
    close.type="button";close.textContent="×";close.setAttribute("aria-label","Close photo");
    large.alt=alt;large.src=img.src;if(preview)community.url("photos",id).then(s=>large.src=s).catch(()=>{});
    close.onclick=()=>dialog.close();
    dialog.onclick=e=>{if(e.target===dialog)dialog.close();};
    dialog.onclose=()=>dialog.remove();
    dialog.append(large,close);page.append(dialog);dialog.showModal();
   };
   img.onkeydown=e=>{if(["Enter"," "].includes(e.key)){e.preventDefault();img.click();}};
   img.loading="lazy";img.src=src;
  }catch{img.replaceWith("Photo unavailable");}
 }
 const deletePhotos=async prefixes=>{
  await api("/storage/v1/object/cadence-previews","DELETE",{prefixes});
  await api("/storage/v1/object/cadence-photos","DELETE",{prefixes});
 };
 function fileControl(viewer,c){
  viewer.className="music";
  button(viewer,c.kind==="pdf"?"Download PDF":"Play audio",async()=>{
   const result=await api("/storage/v1/object/sign/cadence-scores/"+c.id,"POST",{expiresIn:120});
   const url=base+"/storage/v1"+result.signedURL;
   if(c.kind==="pdf"){const a=document.createElement("a");a.target="_blank";a.rel="noopener";a.href=url+"&download="+encodeURIComponent(c.caption+".pdf");a.click();}
   else{const player=document.createElement("audio");player.controls=true;player.src=url;viewer.replaceChildren(player);await player.play();}
  });
 }
 async function library(room,folder=null){
  if(!page.isConnected||room!==$("room").value||!$("clubs").hidden)return;
  const panel=$("library"),stamp=++version;
  panel.hidden=false;panel.textContent="Loading files…";
  $("feed").hidden=$("more").hidden=$("postVideo").hidden=true;
  let dirs,files;
  try{[dirs,files]=await Promise.all([db("tour_folders?group_id=eq."+room+"&order=title"),db("rpc/group_library","POST",{room})]);}
  catch(error){if(stamp===version){panel.textContent="Files unavailable. ";button(panel,"Back to posts",()=>feed());}throw error;}
  if(!page.isConnected||stamp!==version||room!==$("room").value||panel.hidden)return;
  const current=dirs.find(d=>d.id===folder);
  if(!current)folder=null;
  panel.innerHTML='<div class="libHead"><h2></h2></div><div class="libGrid"></div><div class="fileRows"></div>';
  const header=panel.firstChild,grid=panel.children[1],list=panel.lastChild;
  header.firstChild.textContent=current?.title||"Group files";
  button(header,current?"All folders":"Posts",()=>current?library(room):feed());
  button(header,"＋ Upload",()=>{
   $("postVideo").hidden=true;$("postBtn").click();
   $("kind").value="pdf";types();
   $("destination").replaceChildren(new Option("Unfiled",""),...dirs.map(d=>new Option(d.title,d.id)));
   $("destination").value=folder||"";
   $("postVideo").scrollIntoView({block:"nearest"});
  });
  const owner=groups.some(g=>g.id===room&&g.owner_id===userId);
  if(!current||owner||current.creator===userId){
   const edit=document.createElement("details");
   edit.innerHTML='<summary>'+(current?"Manage folder":"＋ New folder")+'</summary><form><input required maxlength="60" placeholder="Folder name" aria-label="Folder name"><button>'+(current?"Rename":"Create")+'</button></form>';
   const input=edit.querySelector("input");input.value=current?.title||"";
   edit.querySelector("form").onsubmit=safe(async()=>{
    const title=input.value.trim();
    if(!title||dirs.some(d=>d.id!==folder&&d.title.toLowerCase()===title.toLowerCase()))throw Error("Choose a unique folder name.");
    if(current)await db("tour_folders?id=eq."+folder,"PATCH",{title});
    else await db("tour_folders","POST",{group_id:room,title});
    await library(room,folder);
   });
   if(current&&!files.some(f=>f.folder_id===folder))button(edit,"Delete empty folder",async()=>{
    if(confirm("Delete this empty folder?")){await db("tour_folders?id=eq."+folder,"DELETE");await library(room);}
   });
   grid.before(edit);
  }
  if(!current)for(const d of dirs){
   const n=files.filter(f=>f.folder_id===d.id).length;
   button(grid,d.title,()=>library(room,d.id));
   const count=document.createElement("small");count.textContent=n===1?"1 file":n+" files";grid.lastChild.append(count);
  }
  const visible=files.filter(f=>f.folder_id===folder);
  if(!visible.length)list.textContent=current?"No files yet. Upload a PDF or practice track.":dirs.length?"":"Create a folder or upload your first PDF or track.";
  else if(!current)list.innerHTML="<h3>Unfiled</h3>";
  for(const f of visible){
   const row=document.createElement("article");list.append(row);
   row.innerHTML="<strong>"+escape(f.caption)+"</strong><small>"+escape(f.nickname)+" · "+f.kind.toUpperCase()+"</small><div></div>";
   fileControl(row.lastChild,f);
   if(f.can_move)button(row.lastChild,"Rename",async()=>{
    const title=prompt("File title",f.caption)?.trim();if(!title||title===f.caption)return;
    await roomAction(room,"rename",JSON.stringify({id:f.id,title}));await library(room,folder);
   });
   if(f.can_move&&dirs.length){
    const move=document.createElement("select");move.setAttribute("aria-label","Move "+f.caption);
    move.add(new Option("Move to…","",true,true));move.options[0].disabled=true;
    if(folder)move.add(new Option("Unfiled","root"));
    for(const d of dirs)if(d.id!==folder)move.add(new Option(d.title,d.id));
    move.onchange=safe(async()=>{
     await db("tour_clips?id=eq."+f.id,"PATCH",{folder_id:move.value==="root"?null:move.value});
     await library(room,folder);
    });row.append(move);
   }
  }
 }
 async function feed(more=false,post=null){
  $("library").hidden=true;$("library").replaceChildren();
  $("feed").hidden=!$("clubs").hidden;
  if(!post&&location.hash.includes("?post="))history.replaceState(null,"","#/community");
  const stamp=++version;
  if(!more){offset=0;$("feed").replaceChildren();$("more").hidden=true;$("postVideo").hidden=true;}
  const shared=post?await db("rpc/shared_post","POST",{post_id:post}):null;
  if(stamp!==version||!page.isConnected)return;
  if(shared?.length)$("room").value=shared[0].group_id||"";
  const room=$("room").value||null;
  $("activeRoom").hidden=!room||!$("clubs").hidden;
  $("activeRoom").replaceChildren();
  if(room){
   const title=document.createElement("span");
   title.textContent=$("room").selectedOptions[0].text+" · "+(isOpen(room)?"Open":"Private");
   $("activeRoom").append(title);
  }
  const group=groups.find(g=>g.id===room);
  if(group?.pinned&&!post)button($("activeRoom"),"Pinned announcement",()=>feed(false,group.pinned));
  if(room&&!isOpen(room))button($("activeRoom"),"Files",()=>library(room));
  if(post){$("activeRoom").hidden=false;button($("activeRoom"),"Full feed",()=>feed());}
  if((!room||isOpen(room))&&["announcement","music"].includes(category))category="all";
  for(const chip of $("categories").children){chip.hidden=(!room||isOpen(room))&&["music","announcement"].includes(chip.dataset.kind);chip.classList.toggle("selected",chip.dataset.kind===category);}
  $("team").oninput();
  $("filters").open=false;
  const count=[$("room").value,$("sort").value!=="new",$("ensemble").value,$("team").value.trim(),category!=="all"].filter(Boolean).length;
  $("filterSummary").textContent=count?"Filters ("+count+")":"Filters";
  const clips=shared||await db("rpc/member_stream","POST",{ensemble_type:$("ensemble").value,room,team:$("team").value.trim(),ordering:$("sort").value,skip_rows:offset,follows:[...following],category});
  const ids=clips.map(c=>c.id).filter(id=>/^[0-9a-f-]{36}$/i.test(id));
  const tags=ids.length?db("tour_clips?select=id,show_tag&show_tag=not.is.null&id=in.("+ids.join(",")+")").catch(()=>[]):Promise.resolve([]);
  const reactions=clips.length?db("rpc/reactions","POST",{ids:clips.map(c=>c.id)}).catch(()=>[]):[];
  const [totals,tagRows,who]=await Promise.all([reactions,tags,ids.length?db("rpc/post_people","POST",{ids}).catch(()=>[]):[]]);
  const members=new Map((Array.isArray(who)?who:[]).map(r=>[r.post_id,r]));
  const showTags=new Map(tagRows.map(t=>[t.id,t.show_tag]));
  if(!page.isConnected||stamp!==version||token!==sessionStorage.getItem("cad-session"))return;
  if(!offset&&!clips.length)$("feed").innerHTML='<div class="card empty"><h2>No posts here yet</h2><p>Start a conversation or share a photo. Follow your favorite performers to build your feed.</p></div>';
  if(post&&!clips.length)$("feed").innerHTML='<div class="card empty">Post unavailable. Private posts require approved membership.</div>';
  offset+=clips.length;hasMore=clips.length===12;$("more").hidden=!hasMore||!$("clubs").hidden;
  for(const c of clips){
   const article=document.createElement("article");article.className="card clip";
   const file=["pdf","audio"].includes(c.kind);
   article.innerHTML='<div class="postHead">'+mark(c.corps,c.ensemble)+'<div><strong>'+escape(c.corps)+'</strong><small>'+escape(c.nickname)+' · '+escape(typeLabel(c.ensemble))+' · '+new Date(c.posted).toLocaleDateString()+'</small></div></div><div class="watch"></div><p>'+escape(c.caption)+'</p><div class="actions"></div><div class="replies" hidden></div>';
   const head=article.querySelector(".postHead"),viewer=article.querySelector(".watch"),actions=article.querySelector(".actions");
   const info=members.get(c.id)||{};
   const editorial=/^cb000000-0000-4000-8000-00000000000[1-6]$/.test(c.id);
   if(editorial){
    head.innerHTML='<img width="42" height="42" src="icons/icon-192.png" alt=""><div><strong>Cadence</strong><small>Team · '+new Date(c.posted).toLocaleDateString()+'</small></div>';
    if(!room){
     const welcome=c.id.endsWith("1");
     const banner=document.createElement("div");
     banner.className="launchArt"+(welcome?"":" feedbackArt");
     banner.textContent=welcome?"Welcome to the stands.":"What’s missing on show day?";
     viewer.before(banner);
    }
   }else if(c.ensemble!=="Other")button(head,following.has(c.corps)?"Following":"+ Follow",async e=>{
    if(following.has(c.corps))following.delete(c.corps);else following.add(c.corps);
    localStorage.setItem("cad-community-follow",JSON.stringify([...following]));await feed();
   });
   if(!editorial){
    byline(head.querySelector("strong"),c.nickname,c.id);
    if(info.photo){const face=head.querySelector(".face");face.classList.add("portrait");community.portrait(face,info.photo);}
    head.querySelector("small").textContent=[c.corps,c.ensemble==="Other"?"":typeLabel(c.ensemble),new Date(c.posted).toLocaleDateString()].filter(Boolean).join(" · ");
    head.querySelector(":scope > button")?.setAttribute("aria-label",(following.has(c.corps)?"Unfollow ":"Follow ")+c.corps);
   }
   const tagged=showTags.get(c.id);
   if(tagged){const line=document.createElement("div");line.className="eventTag";line.textContent=tagged;head.after(line);}
   if(!c.caption)article.querySelector(":scope > p")?.remove();
   if(c.kind==="announcement"){article.classList.add("announcement");viewer.textContent="GROUP OWNER · ANNOUNCEMENT";}
   if(c.kind==="post")viewer.remove();
   if(c.kind==="photo"){viewer.className="picture";showPhoto(viewer,c.id,c.caption||"Photo from "+c.nickname,info.preview);}
   if(file)fileControl(viewer,c);
   if(c.youtube)viewer.style.backgroundImage='linear-gradient(#0002,#0006),url(https://i.ytimg.com/vi/'+c.youtube+'/hqdefault.jpg)';
   if(c.kind==="video")button(viewer,"▶ Play video",async()=>{
    if(c.youtube){
     const frame=document.createElement("iframe");frame.src="https://www.youtube-nocookie.com/embed/"+c.youtube+"?autoplay=1";frame.title=c.caption;frame.allowFullscreen=true;frame.allow="autoplay; fullscreen";viewer.replaceChildren(frame);
    }else{
     const signed=await api("/storage/v1/object/sign/cadence-clips/"+c.id,"POST",{expiresIn:900});
     const video=document.createElement("video");video.controls=true;video.playsInline=true;video.src=base+"/storage/v1"+signed.signedURL;viewer.replaceChildren(video);await video.play();
    }
   });
   const symbols={heart:"❤️",clap:"👏",fire:"🔥",wow:"🥁",laugh:"😂",love:"🎺"};
   const labels={heart:"Love",clap:"Standing O",fire:"On fire",wow:"Clean beats",laugh:"Haha",love:"Encore"};
   const tally=totals.find(r=>r.id===c.id);
   let mine=tally?.mine||(c.liked?"heart":null);
   const counts=tally?.counts||{heart:c.likes||0};
   const tray=document.createElement("div");tray.className="reactionTray";tray.hidden=true;actions.before(tray);
   button(actions,"",()=>{tray.hidden=!tray.hidden;paint();});
   const trigger=actions.lastChild;
   function paint(){
    const total=Object.values(counts).reduce((a,b)=>a+b,0);
    const top=Object.keys(counts).filter(k=>counts[k]>0).sort((a,b)=>counts[b]-counts[a]).slice(0,2);
    trigger.textContent=(symbols[mine]||top.map(k=>symbols[k]).join("")||"♡")+" "+total;
    trigger.setAttribute("aria-label","React · "+total);
    trigger.setAttribute("aria-expanded",!tray.hidden);
    for(const b of tray.children){
     const k=b.dataset.key;
     b.textContent=symbols[k];
     b.setAttribute("aria-label",labels[k]+(counts[k]?" · "+counts[k]:""));b.setAttribute("aria-pressed",mine===k);
    }
   }
   let saving=false;
   for(const key of Object.keys(symbols)){
    button(tray,"",async()=>{
     if(saving)return;saving=true;
     try{
      const q="tour_likes?clip_id=eq."+c.id;
      const next=key===mine?null:key;
      if(!next)await db(q,"DELETE");
      else if(mine)await db(q,"PATCH",{reaction:key});
      else await db("tour_likes","POST",{clip_id:c.id,reaction:key});
      if(mine)counts[mine]=Math.max(0,(counts[mine]||1)-1);
      mine=next;if(mine)counts[mine]=(counts[mine]||0)+1;
      tray.hidden=true;paint();
     }finally{saving=false;}
    });
    tray.lastChild.dataset.key=key;
   }
   paint();
   button(actions,"Replies · "+c.comments,async event=>{
    const counter=event.currentTarget;
    if(!signed())return;
    const area=article.querySelector(".replies");area.hidden=!area.hidden;if(area.hidden)return;
    async function replies(){
     const rows=await db("tour_comments?clip_id=eq."+c.id+"&order=created_at.desc&limit=40");
     area.replaceChildren();
     for(const r of rows.reverse()){
      const reply=document.createElement("p");reply.innerHTML="<strong>"+escape(r.nickname)+"</strong> "+escape(r.body);area.append(reply);
      byline(reply.querySelector("strong"),r.nickname,r.id,true);
      if(userId!==r.author)button(reply,"Report",async()=>{
       if(!confirm("Report this reply and hide it?"))return;
       await db("reply_reports","POST",{reply_id:r.id});reply.remove();
       counter.textContent="Replies · "+Math.max(0,--c.comments);msg("Reply reported.");
      });
      if(r.photo)showPhoto(reply,r.id,"Photo from "+r.nickname);
      if(c.can_delete||userId===r.author)button(reply,"Remove",async()=>{if(r.photo)await deletePhotos([r.id]);await db("tour_comments?id=eq."+r.id,"DELETE");counter.textContent="Replies · "+(--c.comments);await replies();});
     }
     const form=document.createElement("form");
     form.innerHTML='<input name="body" aria-label="Reply" maxlength="240" placeholder="Write a reply…"><label>Attach a photo<input type="file" name="photo" accept="image/jpeg,image/png,image/webp"></label><button>Reply</button>';
     if(form.elements.photo)CadMedia.attachPreview(form.elements.photo);
     form.onsubmit=safe(async()=>{
      const body=form.elements.body.value.trim(),file=form.elements.photo.files[0];
      if(!body&&!file)throw Error("Write a reply or choose a photo.");
      const photo=file?await CadMedia.photo(file):null;
      const [row]=await db("tour_comments","POST",{clip_id:c.id,body,photo:!!photo},true);
      if(photo)try{await api("/storage/v1/object/cadence-photos/"+row.id,"POST",photo);}
      catch(err){await db("tour_comments?id=eq."+row.id,"DELETE");throw err;}
      counter.textContent="Replies · "+(++c.comments);await replies();
     });
     area.append(form);
    }
    await replies();
   });
   const menu=document.createElement("details");menu.className="postMenu";menu.innerHTML='<summary aria-label="Post options">•••</summary>';head.append(menu);
   const options=document.createElement("div");menu.append(options);
   if(group?.admin&&c.kind==="announcement")button(options,group.pinned===c.id?"Unpin":"Pin announcement",()=>updateRoom(room,"pin",group.pinned===c.id?"":c.id));
   if(group?.admin&&c.kind==="photo")button(options,"Use as group cover",()=>updateRoom(room,"cover",c.id));
   button(options,info.saved?"Unsave":"Save",async e=>{
    const target=e.currentTarget;
    await community.connect(info.saved?"unsave":"save",c.id);info.saved=!info.saved;
    target.textContent=info.saved?"Unsave":"Save";menu.open=false;
   });
   button(options,"Share",()=>{menu.open=false;return share(c.id);});
   button(options,"Report",async()=>{if(signed()&&confirm("Flag this post for review and hide it?")){await db("tour_reports","POST",{clip_id:c.id});article.remove();msg("Post reported.");}});
   if(c.can_delete)button(options,"Delete",async()=>{if(!confirm("Delete this post?"))return;
    const photos=(await db("tour_comments?clip_id=eq."+c.id+"&photo=eq.true&select=id")).map(r=>r.id);
    if(c.kind==="photo")photos.push(c.id);
    if(photos.length)await deletePhotos(photos);
    if(file||c.kind==="video"&&!c.youtube)await api("/storage/v1/object/"+(file?"cadence-scores":"cadence-clips"),"DELETE",{prefixes:[c.id]});
    await db("tour_clips?id=eq."+c.id,"DELETE");article.remove();
   });
   $("feed").append(article);
  }
 }
 for(const chip of $("categories").children)chip.onclick=safe(async()=>{category=chip.dataset.kind;await feed();});
 $("clearFilters").onclick=safe(async()=>{$("sort").value="new";$("ensemble").value="";$("team").value="";category="all";options("");await feed();});
 $("filters").ontoggle=()=>{if($("filters").open)options($("ensemble").value);};
 $("filterVideos").onsubmit=safe(()=>feed());$("room").onchange=$("sort").onchange=safe(()=>feed());$("more").onclick=safe(()=>feed(true));
 $("team").onsearch=safe(()=>feed());
 $("filterVideos").insertAdjacentHTML("afterend",'<button id="followTeam" hidden></button>');
 $("followTeam").onclick=safe(async()=>{const name=$("team").value.trim();if(!name)return;if(following.has(name))following.delete(name);else following.add(name);localStorage.setItem("cad-community-follow",JSON.stringify([...following]));await feed();});
 $("team").oninput=()=>{$("followTeam").hidden=!$("team").value.trim();$("followTeam").textContent=following.has($("team").value.trim())?"Unfollow":"+ Follow performer";};
 poll();
 const query=new URLSearchParams(location.hash.split("?")[1]),post=query.get("post"),profile=query.get("profile");
 if(/^[a-f0-9-]{36}$/i.test(profile||""))community.open("profile",profile);
 if(post)await safe(roster)();
 if(!page.isConnected)return;
 await safe(()=>feed(false,/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(post)?post:null))();
 if(!post&&page.isConnected)await safe(roster)();
 const [bands,dc,wgi]=await Promise.all([
  boa().catch(()=>({results:[]})),
  CadPublic("data/rankings.json",()=>fetch("data/rankings.json").then(r=>r.json())).catch(()=>({standings:{}})),
  CadPublic("data/wgi/rankings.json",()=>fetch("data/wgi/rankings.json").then(r=>r.json())).catch(()=>({standings:{}}))
 ]);
 if(!page.isConnected)return;
 function add(name,type){
  if(!rosterTypes.has(name))rosterTypes.set(name,new Set());
  rosterTypes.get(name).add(type);
 }
 for(const [group,{rows}] of Object.entries(dc.standings))for(const r of rows)
  add(r.corps,ensembleTypes.includes("DCI "+group)?"DCI "+group:"DCI Other");
 for(const event of bands.results)for(const r of event.classes[0].results)add(r.corps,"BOA");
 for(const [division,classes] of Object.entries(wgi.standings))for(const {rows} of Object.values(classes))
  for(const r of rows)add(r.corps,"WGI "+division);
 options($("ensemble").value);
};
})();

(()=>{
"use strict";
const escape=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const $=id=>document.getElementById(id);
const boa=()=>fetch("boa.json").then(r=>r.json());
window.boaView=async(app,view)=>{
 const {results,schedule}=await boa();
 if(!location.hash.startsWith("#/boa"))return;
 const shows=view==="shows",bands=view==="bands";
 const all=results.flatMap(e=>e.classes[0].results.map(r=>({...r,event:e})));
 const names=[...new Set(all.map(r=>r.corps))].sort();
 app.innerHTML='<div class="social"><div class="socialHero"><small>BANDS OF AMERICA</small><h1>'+
 (shows?'2027 schedule':bands?'Band finder':'2026 finals')+'</h1><p>'+
 (shows?schedule.length+' announced events · '+schedule.filter(e=>e.date).length+' with dates':results.length+' competitions · '+names.length+' finalists')+
 '</p></div><input id="findBand" type="search" placeholder="Find a band, city or show" aria-label="Find a band, city or show"><div id="boaRows"></div></div>';
 const score=(n,s)=>'<div class="line"><span>'+escape(n)+'</span><b>'+s.toFixed(3)+'</b></div>';
 function render(){
  const query=$("findBand").value.trim().toLowerCase(),match=s=>s.toLowerCase().includes(query);
  const cards=[];
  if(bands){
   for(const name of names.filter(match)){
    const entries=all.filter(r=>r.corps===name);
    cards.push('<details class="card"><summary>'+escape(name)+' · '+entries.length+'</summary>'+entries.map(r=>score(r.event.name,r.score)).join("")+'</details>');
   }
  }else for(const e of shows?schedule:results){
   const list=e.classes?.[0].results||[],info=[e.name,e.site,e.location].join(" ");
   const visible=match(info)?list:list.filter(r=>match(r.corps));
   if(!match(info)&&!visible.length)continue;
   cards.push('<article class="card"><small>'+escape(e.display||e.date)+'</small><h2>'+escape(e.name)+'</h2><p>'+escape([e.location,e.site].filter(Boolean).join(" · "))+'</p>'+
    (shows?'':'<details '+(query||!cards.length?'open':'')+'><summary>Finals · '+escape(list[0].corps)+' · '+list[0].score.toFixed(3)+'</summary>'+visible.map(r=>score(r.corps,r.score)).join("")+'</details>')+
    '<a class="source" href="'+escape(e.url)+'" target="_blank" rel="noopener">Official '+(shows?'schedule':'recap')+' ↗</a></article>');
  }
  $("boaRows").innerHTML=cards.join("")||"<p>No matches. Try a different name.</p>";
 }
 $("findBand").oninput=render;render();
};
const base="https://ggnjvgvtzmqqmzljpydp.supabase.co";
const apikey="sb_publishable_NWckeo2X0NXzmofvUM8kJw_XInASIgr";
async function api(path,method="GET",body,representation){
 const token=sessionStorage.getItem("cad-session");
 const headers={apikey};
 if(token)headers.Authorization="Bearer "+token;
 if(representation)headers.Prefer="return=representation";
 const file=body instanceof File;
 if(body)headers["Content-Type"]=file?body.type:"application/json";
 const r=await fetch(base+path,{method,headers,body:body?(file?body:JSON.stringify(body)):undefined,cache:"no-store"});
 if(!r.ok){
  if(r.status===401&&token){sessionStorage.removeItem("cad-session");throw Error("Session expired. Reload to sign in.");}
  if(r.status===429)throw Error("Email limit reached. Please wait before requesting another code.");
  if(path.includes("/auth/"))throw Error("Sign-in unavailable. Check your code or request a new one.");
  if(path.includes("/storage/"))throw Error("File unavailable or upload limit reached. Check file size and group access.");
  throw Error("Could not complete this action. Check your access or try again.");
 }
 const text=await r.text();return text?JSON.parse(text):null;
}
const db=(path,...args)=>api("/rest/v1/"+path,...args);
const following=new Set(JSON.parse(localStorage.getItem("cad-community-follow")||"[]"));
const mark=n=>{
 const url=window.CadMarks.url(n,"DCI");
 return '<i class="face">'+escape(window.CadMarks.code(n,"DCI"))+(url?'<img src="'+escape(url)+'" alt="" onerror="this.remove()">':'')+'</i>';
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
window.communityView=async app=>{
 const token=sessionStorage.getItem("cad-session");
 const page=document.createElement("div");page.className="social stream";app.replaceChildren(page);
 page.innerHTML=`<div class="socialHero"><small>CADENCE / COMMUNITY</small><h1>Community</h1>
 <p>Clips, show nights and updates from your groups.</p><div class="actions"><button id="postBtn">＋ Post</button><button id="groupsBtn">Groups</button><button id="inboxCount">Alerts</button><button id="authBtn">${token?"Sign out":"Sign in"}</button></div></div>
 <div id="circles" aria-label="Quick performer filters"></div>
 <div role="status" id="notice"></div>
 <section class="card" id="inbox" hidden><h2>Group alerts</h2><p>New announcements appear here while Cadence is open.</p><div id="updates"></div><button id="notify">Enable device alerts</button></section>
 <form id="signin" class="card" hidden><h2>Sign in to participate</h2><label>Email<input id="mail" type="email" autocomplete="email" required></label><label id="verify" hidden>Email code<input id="otp" autocomplete="one-time-code" inputmode="numeric"></label><button>Send email code</button></form>
 <section class="card" id="clubs" hidden><h2>Private groups</h2><p>Share the code privately. Owners approve each request. Only approved members can see group posts.</p><div id="myGroups"></div>
 <form id="create"><label>New group<input required maxlength="60" minlength="2" name="title" placeholder="Group name"></label><button>Create group</button></form>
 <form id="join"><label>Invite code<input required name="code"></label><label>Display name<input name="nickname" required minlength="2" maxlength="32"></label><button>Request access</button></form></section>
 <form class="card" id="postVideo" hidden><h2 id="audience"></h2><label>Display name<input name="nickname" required minlength="2" maxlength="32"></label><label>Corps or band<input name="corps" list="names" maxlength="110" required></label>
 <label>Post type<select name="kind" id="kind"><option value="video">Video</option><option value="post">Text update</option><option value="announcement">Owner announcement</option><option value="pdf">Sheet music · PDF</option><option value="audio">Practice audio · MP3 / M4A</option></select></label>
 <label>Caption or update<textarea name="caption" maxlength="240" required placeholder="What’s happening?" rows="3"></textarea></label>
 <div id="musicField" hidden><label>Group file · up to 10 MB<input type="file" name="music"></label><p>Six files per account while space is available. Members can download copies. Share only music you have permission to distribute.</p></div>
 <div id="videoField">
 <label>Upload a clip · MP4 or WebM, up to 20 MB<input name="video" type="file" accept="video/mp4,video/webm"></label>
 <label>Or share a YouTube link<input name="link" type="url" placeholder="https://youtu.be/…"></label>
 <p>Four uploads per account while storage is available. YouTube videos keep their original visibility. Use a direct upload for private clips.</p></div>
 <label><input type="checkbox" required> I have permission to share this post and any recording or music it contains.</label>
 <button>Publish post</button></form>
 <div class="feedbar"><select id="room" aria-label="Feed"><option value="">Public feed</option></select><select id="sort" aria-label="Sort"><option value="new">Recent</option><option value="hot">Popular · 30 days</option><option value="following">Following</option></select></div>
 <form class="feedbar" id="filterVideos"><input id="team" type="search" list="names" placeholder="All corps and bands" aria-label="Filter by corps or band"><datalist id="names"></datalist><button>Filter</button></form>
 <div class="feedbar" id="categories"><button data-kind="all" class="selected">All</button><button data-kind="video">Videos</button><button data-kind="post">Updates</button><button data-kind="announcement" hidden>Notices</button><button data-kind="music" hidden>Music</button></div>
 <section id="feed"></section><button hidden id="more">More posts</button>`;
 let offset=0,version=0,groups=[],audience="",category="all",userId="";
 const msg=text=>{if(page.isConnected){$("notice").textContent=text;if(text)$("notice").scrollIntoView({block:"nearest"});}};
 const safe=fn=>async e=>{e?.preventDefault();const target=e?.currentTarget;if(target?.dataset.busy)return;
  if(target)target.dataset.busy="1";
  try{msg("");await fn(e);}catch(err){msg(err.message);}finally{if(target)delete target.dataset.busy;}
 };
 function signed(){if(token)return true;$("signin").hidden=false;$("mail").focus();return false;}
 $("signin").onsubmit=safe(async()=>{
  const email=$("mail").value.trim();
  if($("verify").hidden){
   await api("/auth/v1/otp","POST",{email,create_user:true});$("verify").hidden=false;$("otp").required=true;$("signin").querySelector("button").textContent="Verify code";msg("Check your inbox for a sign-in code.");
  }else{
   const result=await api("/auth/v1/verify","POST",{email,type:"email",token:$("otp").value.trim()});
   sessionStorage.setItem("cad-session",result.access_token);location.reload();
  }
 });
 $("authBtn").onclick=safe(async()=>{if(!signed())return;try{await api("/auth/v1/logout","POST");}finally{sessionStorage.removeItem("cad-session");location.reload();}});
 const button=(root,label,fn)=>{const b=document.createElement("button");b.textContent=label;b.onclick=safe(fn);root.append(b);};
 async function roster(){
  const gs=await db("tour_groups?select=id,title,invite,owner_id");
  const user=await api("/auth/v1/user");
  const requests=await db("tour_members?select=group_id,user_id,nickname,approved");
  if(!page.isConnected)return;
  userId=user.id;groups=gs;const prev=$("room").value;
  $("room").replaceChildren(new Option("Public feed",""));$("myGroups").replaceChildren();
  for(const g of groups){
   $("room").add(new Option(g.title,g.id));
   const area=document.createElement("article");$("myGroups").append(area);
   area.innerHTML="<h3>"+escape(g.title)+"</h3>";
   button(area,"View group",async()=>{$("room").value=g.id;$("clubs").hidden=true;category="all";$("team").value="";await feed();});
   if(g.owner_id===user.id){
    const code=document.createElement("p");code.textContent="Invite · "+g.invite;area.append(code);
    for(const m of requests.filter(m=>m.group_id===g.id)){
     const row=document.createElement("div");area.append(row);row.textContent=m.nickname+" · "+m.user_id.slice(0,8)+" ";
     const q="tour_members?group_id=eq."+g.id+"&user_id=eq."+m.user_id;
     if(!m.approved)button(row,"Approve",async()=>{await db(q,"PATCH",{approved:true});await roster();});
     button(row,m.approved?"Remove":"Decline",async()=>{await db(q,"DELETE");await roster();});
    }
   }else button(area,"Leave group",async()=>{if(confirm("Leave this group?")){await db("tour_members?group_id=eq."+g.id+"&user_id=eq."+user.id,"DELETE");await roster();await feed();}});
  }
  if(groups.some(g=>g.id===prev))$("room").value=prev;
 }
 $("groupsBtn").onclick=safe(async()=>{if(signed()){$("clubs").hidden=!$("clubs").hidden;$("postVideo").hidden=true;if(!$("clubs").hidden)await roster();}});
 $("create").onsubmit=safe(async e=>{await db("tour_groups","POST",{title:e.target.elements.namedItem("title").value.trim()});e.target.reset();await roster();});
 $("join").onsubmit=safe(async e=>{const a=e.target.elements;await db("rpc/request_tour_group","POST",{code:a.code.value.trim(),alias_name:a.nickname.value.trim()});e.target.reset();msg("Request sent. Refresh Groups after approval.");});
 const mode=new URLSearchParams(location.hash.split("?")[1]).get("mode")||"dci";
 let featured=mode==="boa"||mode.startsWith("wgi")?[]:["Bluecoats","Boston Crusaders","Blue Devils","Carolina Crown","Phantom Regiment","Santa Clara Vanguard","Blue Stars","The Cavaliers","Mandarins","Troopers","Colts"];
 function circles(){
  $("circles").replaceChildren();
  for(const n of [...new Set([...following,...featured])].slice(0,32)){
   const chip=document.createElement("button");chip.innerHTML=mark(n)+"<span>"+escape(n)+"</span>";chip.title=n;
   chip.classList.toggle("picked",$("team").value===n);
   chip.onclick=safe(async()=>{$("team").value=$("team").value===n?"":n;$("sort").value="new";await feed();});
   $("circles").append(chip);
  }
 }
 function types(){
  const kind=$("kind").value;
  $("videoField").hidden=kind!=="video";
  $("musicField").hidden=!["pdf","audio"].includes(kind);
  $("postVideo").elements.music.accept=kind==="pdf"?"application/pdf":"audio/mpeg,audio/mp4";
 }
 $("kind").onchange=types;
 $("postBtn").onclick=()=>{
  if(!signed())return;
  $("clubs").hidden=$("inbox").hidden=true;audience=$("room").value;
  $("audience").textContent="Post to "+$("room").selectedOptions[0].textContent;
  for(const o of $("kind").options)o.disabled=(["pdf","audio","announcement"].includes(o.value)&&!audience)||(o.value==="announcement"&&!groups.some(g=>g.id===audience&&g.owner_id===userId));
  $("kind").value="video";types();$("postVideo").hidden=!$("postVideo").hidden;
 };
 $("inboxCount").onclick=safe(async()=>{
  if(!signed())return;
  $("inbox").hidden=!$("inbox").hidden;
  if($("inbox").hidden)return;
  await checkInbox();await roster();
  $("updates").textContent=inbox.length?"":"You’re caught up.";
  for(const r of inbox)button($("updates"),r.title+" · "+new Date(r.posted).toLocaleDateString(),async()=>{
   $("room").value=r.group_id;$("team").value="";category="announcement";$("sort").value="new";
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
  const {video,music,kind,link,nickname,corps,caption}=Object.fromEntries(new FormData(e.target));
  if(audience!==$("room").value)throw Error("Reopen the composer to confirm the audience.");
  if(kind==="video"&&!!video.size===!!link)throw Error("Choose one file or one YouTube link.");
  const file=["pdf","audio"].includes(kind);
  if(file&&(!audience||!music.size||music.size>10485760||!(kind==="pdf"?["application/pdf"]:["audio/mpeg","audio/mp4"]).includes(music.type)))throw Error("Use a matching PDF or audio file up to 10 MB in a private group.");
  let youtube=null;
  if(kind==="video"&&link){
   const u=new URL(link);
   if(u.protocol==="https:"&&["www.youtube.com","youtube.com","m.youtube.com","youtu.be"].includes(u.hostname))
    youtube=u.hostname==="youtu.be"?u.pathname.slice(1):u.pathname.startsWith("/shorts/")?u.pathname.split("/")[2]:u.searchParams.get("v");
   if(!/^[\w-]{11}$/.test(youtube||""))throw Error("Use a YouTube watch, Shorts or youtu.be link.");
  }else if(kind==="video"&&(video.size>20971520||!["video/mp4","video/webm"].includes(video.type)))throw Error("Choose an MP4 or WebM up to 20 MB.");
  const [clip]=await db("tour_clips","POST",{nickname:nickname.trim(),corps:corps.trim(),caption:caption.trim(),group_id:audience||null,youtube,kind},true);
  if(file||kind==="video"&&!youtube)try{await api("/storage/v1/object/"+(file?"cadence-scores/":"cadence-clips/")+clip.id,"POST",file?music:video);}catch(error){await db("tour_clips?id=eq."+clip.id,"DELETE");throw error;}
  e.target.reset();e.target.hidden=true;category="all";$("team").value="";$("sort").value="new";await feed();
 });
 async function feed(more=false){
  const stamp=++version;
  if(!more){offset=0;$("feed").replaceChildren();$("more").hidden=true;$("postVideo").hidden=true;}
  const room=$("room").value||null;
  if(!room&&["announcement","music"].includes(category))category="all";
  for(const chip of $("categories").children){chip.hidden=!room&&["music","announcement"].includes(chip.dataset.kind);chip.classList.toggle("selected",chip.dataset.kind===category);}
  circles();$("team").oninput();
  const clips=await db("rpc/tour_stream","POST",{room,team:$("team").value.trim(),ordering:$("sort").value,skip_rows:offset,follows:[...following],category});
  if(!page.isConnected||stamp!==version)return;
  if(!offset&&!clips.length)$("feed").innerHTML='<div class="card empty"><h2>No posts here yet</h2><p>Start a conversation or post a clip you recorded. Follow your favorite performers to build your feed.</p></div>';
  offset+=clips.length;$("more").hidden=clips.length<12;
  for(const c of clips){
   const article=document.createElement("article");article.className="card clip";
   const file=["pdf","audio"].includes(c.kind);
   article.innerHTML='<div class="postHead">'+mark(c.corps)+'<div><strong>'+escape(c.corps)+'</strong><small>'+escape(c.nickname)+' · '+new Date(c.posted).toLocaleDateString()+'</small></div></div><div class="watch"></div><p>'+escape(c.caption)+'</p><div class="actions"></div><div class="replies" hidden></div>';
   const head=article.querySelector(".postHead"),viewer=article.querySelector(".watch"),actions=article.querySelector(".actions");
   button(head,following.has(c.corps)?"Following":"+ Follow",async e=>{
    if(following.has(c.corps))following.delete(c.corps);else following.add(c.corps);
    localStorage.setItem("cad-community-follow",JSON.stringify([...following]));await feed();
   });
   if(c.kind==="announcement"){article.classList.add("announcement");viewer.textContent="GROUP OWNER · ANNOUNCEMENT";}
   if(c.kind==="post")viewer.remove();
   if(file){
    viewer.className="music";
    button(viewer,c.kind==="pdf"?"Download sheet music":"Play practice audio",async()=>{
     const result=await api("/storage/v1/object/sign/cadence-scores/"+c.id,"POST",{expiresIn:120});
     const url=base+"/storage/v1"+result.signedURL;
     if(c.kind==="pdf"){const a=document.createElement("a");a.target="_blank";a.rel="noopener";a.href=url+"&download=score.pdf";a.click();}
     else{const player=document.createElement("audio");player.controls=true;player.src=url;viewer.replaceChildren(player);await player.play();}
    });
   }
   if(c.youtube)viewer.style.backgroundImage='linear-gradient(#0002,#0006),url(https://i.ytimg.com/vi/'+c.youtube+'/hqdefault.jpg)';
   if(c.kind==="video")button(viewer,"▶ Play video",async()=>{
    if(c.youtube){
     const frame=document.createElement("iframe");frame.src="https://www.youtube-nocookie.com/embed/"+c.youtube+"?autoplay=1";frame.title=c.caption;frame.allowFullscreen=true;frame.allow="autoplay; fullscreen";viewer.replaceChildren(frame);
    }else{
     const signed=await api("/storage/v1/object/sign/cadence-clips/"+c.id,"POST",{expiresIn:120});
     const video=document.createElement("video");video.controls=true;video.playsInline=true;video.src=base+"/storage/v1"+signed.signedURL;viewer.replaceChildren(video);await video.play();
    }
   });
   button(actions,(c.liked?"♥ ":"♡ ")+c.likes,async e=>{
    if(!signed())return;const b=e.currentTarget;
    if(c.liked)await db("tour_likes?clip_id=eq."+c.id,"DELETE");else await db("tour_likes","POST",{clip_id:c.id});
    c.likes+=c.liked?-1:1;c.liked=!c.liked;b.textContent=(c.liked?"♥ ":"♡ ")+c.likes;
   });
   button(actions,"Replies · "+c.comments,async()=>{
    if(!signed())return;
    const area=article.querySelector(".replies");area.hidden=!area.hidden;if(area.hidden)return;
    async function replies(){
     const rows=await db("tour_comments?clip_id=eq."+c.id+"&order=created_at.desc&limit=40");
     area.replaceChildren();
     for(const r of rows.reverse()){
      const reply=document.createElement("p");reply.innerHTML="<strong>"+escape(r.nickname)+"</strong> "+escape(r.body);area.append(reply);
      if(c.can_delete||userId===r.author)button(reply,"Remove",async()=>{await db("tour_comments?id=eq."+r.id,"DELETE");await replies();});
     }
     const form=document.createElement("form");form.innerHTML='<input aria-label="Display name" required name="name" minlength="2" maxlength="32" placeholder="Display name"><input name="body" aria-label="Reply" required maxlength="240" placeholder="Reply to everyone in this feed"><button>Reply</button>';
     form.onsubmit=safe(async()=>{const v=new FormData(form);await db("tour_comments","POST",{clip_id:c.id,nickname:v.get("name"),body:v.get("body")});await replies();});
     area.append(form);
    }
    await replies();
   });
   button(actions,"Report",async()=>{if(signed()&&confirm("Flag this post for review and hide it?")){await db("tour_reports","POST",{clip_id:c.id});article.remove();}});
   if(c.can_delete)button(actions,"Delete",async()=>{if(!confirm("Delete this post?"))return;
    if(file||c.kind==="video"&&!c.youtube)await api("/storage/v1/object/"+(file?"cadence-scores":"cadence-clips"),"DELETE",{prefixes:[c.id]});
    await db("tour_clips?id=eq."+c.id,"DELETE");article.remove();
   });
   $("feed").append(article);
  }
 }
 for(const chip of $("categories").children)chip.onclick=safe(async()=>{category=chip.dataset.kind;await feed();});
 $("filterVideos").onsubmit=safe(()=>feed());$("room").onchange=$("sort").onchange=safe(()=>feed());$("more").onclick=safe(()=>feed(true));
 $("team").onsearch=safe(()=>feed());
 $("filterVideos").insertAdjacentHTML("afterend",'<button id="followTeam" hidden></button>');
 $("followTeam").onclick=safe(async()=>{const name=$("team").value.trim();if(!name)return;if(following.has(name))following.delete(name);else following.add(name);localStorage.setItem("cad-community-follow",JSON.stringify([...following]));await feed();});
 $("team").oninput=()=>{$("followTeam").hidden=!$("team").value.trim();$("followTeam").textContent=following.has($("team").value.trim())?"Unfollow":"+ Follow performer";};
 poll();
 await safe(()=>feed())();
 if(token)await safe(roster)();
 const [bands,dc,wgi]=await Promise.all([
  boa().catch(()=>({results:[]})),
  fetch("data/corps_index.json").then(r=>r.json()).catch(()=>[]),
  fetch("data/wgi/rankings.json").then(r=>r.json()).catch(()=>({standings:{}}))
 ]);
 if(!page.isConnected)return;
 const finalists=bands.results.flatMap(e=>e.classes[0].results.map(r=>r.corps));
 const winter=Object.entries(wgi.standings).flatMap(([division,classes])=>
  Object.entries(classes).flatMap(([group,{rows}])=>rows.map(r=>({...r,division,group}))));
 if(mode==="boa")featured=finalists.slice(0,14);
 if(mode.startsWith("wgi"))featured=winter.filter(r=>mode==="wgi"||mode==="wgi:"+r.division)
  .sort((a,b)=>Number(b.group.includes("World"))-Number(a.group.includes("World"))||a.rank-b.rank)
  .slice(0,18).map(r=>r.corps);
 circles();
 const names=new Set([...dc.filter(r=>r.last>=2025).map(r=>r.name),...finalists,...winter.map(r=>r.corps)]);
 $("names").innerHTML=[...names].sort().map(n=>'<option value="'+escape(n)+'"></option>').join("");
};
})();

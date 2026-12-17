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
  if(path.includes("/storage/"))throw Error("Video unavailable or upload limit reached. Try a smaller file or a YouTube link.");
  throw Error("Could not complete this action. Check your access or try again.");
 }
 const text=await r.text();return text?JSON.parse(text):null;
}
const db=(path,...args)=>api("/rest/v1/"+path,...args);
window.communityView=async app=>{
 const token=sessionStorage.getItem("cad-session");
 const page=document.createElement("div");page.className="social";app.replaceChildren(page);
 page.innerHTML=`<div class="socialHero"><small>CADENCE / COMMUNITY</small><h1>From the stands</h1>
 <p>Watch the season through fans’ eyes.</p><div class="actions"><button id="postBtn">＋ Post video</button><button id="groupsBtn">Groups</button><button id="authBtn">${token?"Sign out":"Sign in"}</button></div></div>
 <div role="status" id="notice"></div>
 <form id="signin" class="card" hidden><h2>Sign in to participate</h2><label>Email<input id="mail" type="email" autocomplete="email" required></label><label id="verify" hidden>Email code<input id="otp" autocomplete="one-time-code" inputmode="numeric"></label><button>Send email code</button></form>
 <section class="card" id="clubs" hidden><h2>Private groups</h2><p>Share the code privately. Owners approve each request. Only approved members can see group posts.</p><div id="myGroups"></div>
 <form id="create"><label>New group<input required maxlength="60" minlength="2" name="title" placeholder="Group name"></label><button>Create group</button></form>
 <form id="join"><label>Invite code<input required name="code"></label><label>Display name<input name="nickname" required minlength="2" maxlength="32"></label><button>Request access</button></form></section>
 <form class="card" id="postVideo" hidden><h2 id="audience"></h2><label>Display name<input name="nickname" required minlength="2" maxlength="32"></label><label>Corps or band<input name="corps" list="names" maxlength="110" required></label>
 <label>Caption<input name="caption" maxlength="240" required placeholder="What made this moment special?"></label>
 <label>Upload a clip · MP4 or WebM, up to 20 MB<input name="video" type="file" accept="video/mp4,video/webm"></label>
 <label>Or share a YouTube link<input name="link" type="url" placeholder="https://youtu.be/…"></label>
 <p>Four uploads per account while storage is available. YouTube videos keep their original visibility. Use a direct upload for private clips.</p>
 <label><input type="checkbox" required> I have permission to share this recording, including the music and people shown.</label>
 <button>Publish video</button></form>
 <div class="feedbar"><select id="room" aria-label="Feed"><option value="">Public feed</option></select><select id="sort" aria-label="Sort"><option value="new">Recent</option><option value="hot">Popular · 30 days</option></select></div>
 <form class="feedbar" id="filterVideos"><input id="team" type="search" list="names" placeholder="All corps and bands" aria-label="Filter by corps or band"><datalist id="names"></datalist><button>Filter</button></form>
 <section id="feed"></section><button hidden id="more">More videos</button>`;
 let offset=0,version=0,groups=[],audience="";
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
  groups=gs;const prev=$("room").value;
  $("room").replaceChildren(new Option("Public feed",""));$("myGroups").replaceChildren();
  for(const g of groups){
   $("room").add(new Option(g.title,g.id));
   const area=document.createElement("article");$("myGroups").append(area);
   area.innerHTML="<h3>"+escape(g.title)+"</h3>";
   button(area,"View group",async()=>{$("room").value=g.id;$("clubs").hidden=true;await feed();});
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
 $("postBtn").onclick=()=>{if(!signed())return;$("clubs").hidden=true;audience=$("room").value;$("audience").textContent="Post to "+$("room").selectedOptions[0].textContent;$("postVideo").hidden=!$("postVideo").hidden;};
 $("postVideo").onsubmit=safe(async e=>{
  const {video,link,nickname,corps,caption}=Object.fromEntries(new FormData(e.target));
  if(audience!==$("room").value)throw Error("Reopen the composer to confirm the audience.");
  if(!!video.size===!!link)throw Error("Choose one file or one YouTube link.");
  let youtube=null;
  if(link){
   const u=new URL(link);
   if(u.protocol==="https:"&&["www.youtube.com","youtube.com","m.youtube.com","youtu.be"].includes(u.hostname))
    youtube=u.hostname==="youtu.be"?u.pathname.slice(1):u.pathname.startsWith("/shorts/")?u.pathname.split("/")[2]:u.searchParams.get("v");
   if(!/^[\w-]{11}$/.test(youtube||""))throw Error("Use a YouTube watch, Shorts or youtu.be link.");
  }else if(video.size>20971520||!["video/mp4","video/webm"].includes(video.type))throw Error("Choose an MP4 or WebM up to 20 MB.");
  const [clip]=await db("tour_clips","POST",{nickname:nickname.trim(),corps:corps.trim(),caption:caption.trim(),group_id:audience||null,youtube},true);
  if(!youtube)try{await api("/storage/v1/object/cadence-clips/"+clip.id,"POST",video);}catch(error){await db("tour_clips?id=eq."+clip.id,"DELETE");throw error;}
  e.target.reset();e.target.hidden=true;$("team").value="";$("sort").value="new";await feed();
 });
 async function feed(more=false){
  const stamp=++version;
  if(!more){offset=0;$("feed").replaceChildren();$("more").hidden=true;$("postVideo").hidden=true;}
  const clips=await db("rpc/tour_feed","POST",{room:$("room").value||null,team:$("team").value.trim(),popular:$("sort").value==="hot",skip_rows:offset});
  if(!page.isConnected||stamp!==version)return;
  if(!offset&&!clips.length)$("feed").innerHTML='<div class="card empty"><h2>No videos here yet</h2><p>Share a performance you recorded, or try another filter.</p></div>';
  offset+=clips.length;$("more").hidden=clips.length<12;
  for(const c of clips){
   const article=document.createElement("article");article.className="card clip";
   article.innerHTML='<small>'+escape(c.nickname)+' · '+new Date(c.posted).toLocaleDateString()+'</small><h2>'+escape(c.corps)+'</h2><div class="watch"></div><p>'+escape(c.caption)+'</p><div class="actions"></div>';
   const viewer=article.querySelector(".watch"),actions=article.querySelector(".actions");
   if(c.youtube)viewer.style.backgroundImage='linear-gradient(#0002,#0006),url(https://i.ytimg.com/vi/'+c.youtube+'/hqdefault.jpg)';
   button(viewer,"▶ Play video",async()=>{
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
   button(actions,"Filter performer",async()=>{$("team").value=c.corps;await feed();});
   button(actions,"Report",async()=>{if(signed()&&confirm("Flag this video for review and hide it?")){await db("tour_reports","POST",{clip_id:c.id});article.remove();}});
   if(c.can_delete)button(actions,"Delete",async()=>{if(!confirm("Delete this post?"))return;
    if(!c.youtube)await api("/storage/v1/object/cadence-clips","DELETE",{prefixes:[c.id]});
    await db("tour_clips?id=eq."+c.id,"DELETE");article.remove();
   });
   $("feed").append(article);
  }
 }
 $("filterVideos").onsubmit=safe(()=>feed());$("room").onchange=$("sort").onchange=safe(()=>feed());$("more").onclick=safe(()=>feed(true));
 $("team").onsearch=safe(()=>feed());
 await safe(()=>feed())();
 if(token)await safe(roster)();
 const [bands,dc]=await Promise.all([boa(),fetch("data/corps_index.json").then(r=>r.json())]);
 if(page.isConnected)$("names").innerHTML=[...new Set([...dc.filter(r=>r.last>=2025).map(r=>r.name),...bands.results.flatMap(e=>e.classes[0].results.map(r=>r.corps))])].sort().map(n=>'<option value="'+escape(n)+'"></option>').join("");
};
})();

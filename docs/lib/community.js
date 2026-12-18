// Community navigation and profiles share the existing authenticated API.
window.CadCommunity=({page,api,db,base,escape:esc,rosters,feed,room,groups,discoverShow})=>{
 const rpc=(name,args={})=>db("rpc/"+name,"POST",args);
 const connect=(action,target)=>rpc("connect_member",{action,target});
 const url=async(bucket,id)=>{
  const {signedURL}=await api("/storage/v1/object/sign/cadence-"+bucket+"/"+id,"POST",{expiresIn:120});
  if(!signedURL?.startsWith("/"))throw Error("Photo unavailable");
  return base+"/storage/v1"+signedURL;
 };
 function portrait(host,id){
  if(!id||!host)return;
  url("portraits",id).then(src=>{
   const img=new Image();img.alt="";img.onload=()=>{if(host.isConnected)host.replaceChildren(img);};img.src=src;
  }).catch(()=>{});
 }
 async function preview(file,id){
  const img=await createImageBitmap(file);
  try{
   const scale=Math.min(1,720/Math.max(img.width,img.height)),canvas=document.createElement("canvas");
   canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
   canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);
   const blob=await new Promise(r=>canvas.toBlob(r,"image/jpeg",.80));
   if(blob?.size&&blob.size<=262144)await api("/storage/v1/object/cadence-previews/"+id,"POST",new File([blob],"small.jpg",{type:"image/jpeg"}));
  }finally{img.close();}
 }
 function open(mode="account",id=null){
  const dialog=document.createElement("dialog");dialog.className="peoplePanel memberPanel";
  dialog.setAttribute("aria-label","Community profiles");
  dialog.innerHTML='<div class="panelBar"><h2></h2><button aria-label="Close profiles">×</button></div><p role="status"></p><section></section>';
  const area=dialog.querySelector("section"),status=dialog.querySelector("p"),title=dialog.querySelector("h2");
  let generation=0;
  page.append(dialog);dialog.querySelector("button").onclick=()=>dialog.close();
  dialog.onclose=()=>{generation++;dialog.remove();};dialog.showModal();
  const run=async fn=>{
   status.textContent="";
   try{await fn();}catch(e){status.textContent=e.message||"Please try again.";dialog.scrollTop=0;}
  };
  function action(host,text,fn,cls=""){
   const b=document.createElement("button");b.type="button";b.textContent=text;b.className=cls;
   b.onclick=()=>run(async()=>{b.disabled=true;try{await fn(b);}finally{b.disabled=false;}});
   host.append(b);return b;
  }
  function start(label){
   title.textContent=label;area.replaceChildren();dialog.scrollTop=0;return ++generation;
  }
  function section(cls,parent=area){
   const el=document.createElement("div");el.className=cls;parent.append(el);return el;
  }
  function postLink(host,p,grid=false){
   const a=document.createElement("a");a.href="#/community?post="+encodeURIComponent(p.id);
   a.textContent=p.caption||p.name||"Photo";a.onclick=()=>dialog.close();host.append(a);
   if(grid){
    const img=new Image();img.alt=p.caption||"View photo";img.loading="lazy";
    url("previews",p.id).catch(()=>url("photos",p.id)).then(src=>{img.src=src;a.replaceChildren(img);}).catch(()=>{});
   }else if(p.name)a.prepend(Object.assign(document.createElement("small"),{textContent:p.name}));
  }
  async function network(){
   const seq=start("Connections"),n=await rpc("my_network");
   if(seq!==generation)return;
   action(area,"← Account",()=>profile());
   for(const [key,label,outgoing,buttons] of [
    ["requested","Requests",false,[["accept","Accept"],["remove","Decline"]]],
    ["following","Followers",false,[["remove","Remove"]]],
    ["following","Following",true,[["unfollow","Unfollow"]]],
    ["requested","Pending",true,[["unfollow","Cancel"]]],
    ["blocked","Blocked",true,[["unblock","Unblock"]]]
   ]){
    const rows=n.people.filter(r=>r.state===key&&r.outgoing===outgoing);
    if(!rows.length)continue;
    section("minor").textContent=label;
    for(const r of rows){
     const bar=section("memberActions");
     action(bar,r.name,()=>key==="blocked"?null:profile(r.id),"nameLink");
     for(const [cmd,label] of buttons)action(bar,label,async()=>{await connect(cmd,r.id);await network();});
    }
   }
   if(!n.people.length)section("minor").textContent="No connections yet. Find someone in Discover.";
  }
  function search(){
   start("Discover");
   const form=document.createElement("form");
   form.innerHTML='<input type="search" placeholder="Name, @handle or ensemble" aria-label="Search names" required minlength="2" maxlength="32"><button>Find</button>';
   area.before(form);
   const input=form.querySelector("input");
   const links=section("memberActions");
   action(links,"Popular posts",()=>{dialog.close();feed("hot");});
   action(links,"Groups",()=>{dialog.close();groups();});
   action(links,"Shows",()=>{dialog.close();discoverShow();});
   const results=section("searchResults");
   form.onsubmit=e=>{
    e.preventDefault();const seq=++generation,term=input.value.trim();
    run(async()=>{
     const rows=await rpc("find_people",{term});
     if(seq!==generation)return;
     results.replaceChildren();links.hidden=true;
     for(const row of rows)action(results,row.display_name,()=>{form.remove();return profile(row.profile_id);},"searchRow");
     for(const name of [...rosters.keys()].filter(n=>n.toLowerCase().includes(term.toLowerCase())).slice(0,12))
      action(results,name+" · Posts",()=>{dialog.close();feed("new",name);},"searchRow");
     if(!results.childElementCount)results.textContent="No matches yet.";
    });
   };
   input.focus();
  }
  async function crop(d,file){
   if(!file||file.size>40000000||!["image/jpeg","image/png","image/webp"].includes(file.type))throw Error("Choose a JPEG, PNG or WebP up to 40 MB.");
   const img=await createImageBitmap(file);
   start("Adjust photo");
   area.innerHTML='<canvas width="512" height="512"></canvas><label>Zoom<input type="range" min="1" max="4" step=".05" value="1"></label><label>Horizontal<input type="range" min="0" max="1" step=".01" value=".5"></label><label>Vertical<input type="range" min="0" max="1" step=".01" value=".5"></label>';
   const canvas=area.querySelector("canvas"),ctx=canvas.getContext("2d");
   const sliders=[...area.querySelectorAll("input")];
   function draw(){
    const [z,x,y]=sliders.map(v=>Number(v.value)),size=Math.min(img.width,img.height)/z;
    ctx.fillStyle="#fff";ctx.fillRect(0,0,512,512);
    ctx.drawImage(img,(img.width-size)*x,(img.height-size)*y,size,size,0,0,512,512);
   }
   sliders.forEach(el=>el.oninput=draw);draw();
   const bar=section("memberActions");
   action(bar,"Cancel",()=>{img.close();return profile();});
   action(bar,"Use photo",async()=>{
    const blob=await new Promise(r=>canvas.toBlob(r,"image/jpeg",.86));
    if(!blob||blob.size>196608)throw Error("Try a less detailed crop.");
    await api("/storage/v1/object/cadence-portraits/"+d.id,"POST",new File([blob],"portrait.jpg",{type:"image/jpeg"}),false,true);
    img.close();await profile();feed();
   },"primary");
  }
  function edit(d){
   start("Edit profile");
   const form=document.createElement("form");form.className="cardEditor";
   form.innerHTML='<label>Username<input name="handle" minlength="3" maxlength="24" pattern="[a-zA-Z][a-zA-Z0-9_]{2,23}" placeholder="Letters, numbers and underscores"></label><label>Bio<textarea name="bio" maxlength="180" rows="2"></textarea></label><label>Instruments<input name="instruments" placeholder="Trumpet, mellophone, piano"></label><label class="switchRow"><input type="checkbox" name="private">Private profile</label><small>Private profiles share photos, bio and history with approved followers. Names stay searchable. Groups and replies keep their own audience.</small><label class="switchRow"><input type="checkbox" name="notify">Show activity notifications</label><h3>Marching history</h3><div class="historyRows"></div><datalist id="ensembles"></datalist>';
   area.append(form);
   const fields=form.elements;
   fields.handle.value=d.handle||"";fields.bio.value=d.bio||"";fields.instruments.value=(d.instruments||[]).join(", ");
   fields.private.checked=!!d.private;fields.notify.checked=d.notify!==false;
   const choices=form.querySelector("datalist");
   for(const name of rosters.keys())choices.append(new Option(name,name));
   function entry(h={}){
    const box=section("historyEntry",form.querySelector(".historyRows"));
    box.innerHTML='<label>Ensemble<input list="ensembles" name="name" required maxlength="110" placeholder="Find or add a band"></label><label>Type<select name="type"></select></label><label>Role<select name="role"></select></label><label>Section or position<input maxlength="50" name="part" placeholder="Lead trumpet"></label><label>From<input type="number" name="start" min="1900" max="2099" required></label><label>Through<input type="number" name="end" min="1900" max="2099" placeholder="Present"></label><label>Visible to<select name="visibility"><option value="members">Profile viewers</option><option value="followers">Followers</option><option value="me">Only me</option></select></label>';
    const get=n=>box.querySelector('[name="'+n+'"]');
    for(const v of ["DCI","BOA","WGI","High school","College","Independent","Other"])get("type").add(new Option(v,v));
    for(const v of ["Performer","Alumni","Educator","Staff","Volunteer","Fan","Other"])get("role").add(new Option(v,v));
    for(const el of box.querySelectorAll("[name]"))if(h[el.name]!=null)el.value=h[el.name];
    get("name").onchange=()=>{const circuit=[...(rosters.get(get("name").value)||[])][0];if(circuit)get("type").value=circuit.split(" ")[0];};
    get("start").oninput=()=>get("end").min=get("start").value||1900;
    get("start").oninput();
    action(box,"Remove",()=>box.remove());
   }
   (d.history||[]).forEach(entry);
   action(form,"+ Add ensemble",()=>entry());
   const bar=section("memberActions",form);
   action(bar,"Cancel",()=>profile());
   bar.insertAdjacentHTML("beforeend",'<button class="primary" type="submit">Save profile</button>');
   form.onsubmit=e=>{
    e.preventDefault();run(async()=>{
     const history=[...form.querySelectorAll(".historyEntry")].map(row=>Object.fromEntries([...row.querySelectorAll("[name]")].map(el=>[el.name,el.value.trim()])));
     const card={handle:fields.handle.value.trim(),instruments:fields.instruments.value.split(",").map(v=>v.trim()).filter(Boolean),bio:fields.bio.value.trim(),private:fields.private.checked,notify:fields.notify.checked,history};
     try{await rpc("edit_card",{card});}catch{throw Error("Couldn’t save. Check the username, wording and years, then try again.");}
     await profile();feed();
    });
   };
  }
  async function profile(person=null){
   const seq=start(person?"Profile":"Account");
   const d=await rpc("public_profile",{person});
   if(seq!==generation)return;
   if(!d?.name){status.textContent="Profile unavailable.";return;}
   const top=section("memberTop");
   top.innerHTML='<span class="portrait"></span><div><h3>'+esc(d.name)+'</h3><small>'+esc(d.handle?"@"+d.handle:"")+'</small><p>'+Number(d.followers||0)+' followers · '+Number(d.following||0)+' following</p></div>';
   portrait(top.firstChild,d.photo);
   if(d.mine){
    const input=document.createElement("input");input.type="file";input.accept="image/jpeg,image/png,image/webp";input.hidden=true;
    input.onchange=()=>{if(input.files.length)run(()=>crop(d,input.files[0]));};
    top.firstChild.setAttribute("role","button");top.firstChild.tabIndex=0;top.firstChild.setAttribute("aria-label","Change profile photo");
    top.firstChild.onclick=()=>input.click();top.firstChild.onkeydown=e=>{if(["Enter"," "].includes(e.key))input.click();};
    top.append(input);
   }
   if(d.bio)section("memberBio").textContent=d.bio;
   if(d.instruments?.length)section("parts").textContent=d.instruments.join(" · ");
   const bar=section("memberActions");
   if(d.mine){
    action(bar,"Edit profile",()=>edit(d),"primary");
    action(bar,"Connections",network);
    if(d.notify!==false)action(bar,"Activity",async()=>{
     const seq=start("Activity"),updates=await rpc("activity");if(seq!==generation)return;
     action(area,"← Account",()=>profile());action(area,"Connections",network);
     if(!updates.length)section("minor").textContent="New followers, requests, replies and reactions will appear here.";
     for(const u of updates){
      const label=u.name+" "+u.action+" · "+new Date(u.at_time).toLocaleDateString();
      if(u.post)postLink(area,{id:u.post,caption:label});
      else action(area,label,()=>profile(u.person));
     }
    });
    action(bar,"Saved",async()=>{
     const seq=start("Saved posts"),n=await rpc("my_network");if(seq!==generation)return;
     action(area,"← Account",()=>profile());
     if(!n.saved.length)section("minor").textContent="Save a post from its ••• menu.";
     n.saved.forEach(p=>postLink(area,p));
    });
   }else if(d.id){
    const label={following:"Unfollow",requested:"Cancel request"}[d.state]||(d.private?"Request to follow":"Follow");
    action(bar,label,async()=>{await connect(d.state?"unfollow":"follow",d.id);await profile(d.id);feed();},"primary");
   }
   if(d.id)action(bar,"Share",async()=>{
    const link="https://cadencescores.com/#/community?profile="+d.id;
    if(navigator.share)await navigator.share({url:link});else{await navigator.clipboard.writeText(link);status.textContent="Profile link copied.";}
   });
   if(d.history?.length){
    const history=document.createElement("details");history.className="career";history.open=true;
    history.innerHTML="<summary>Marching history</summary>";area.append(history);
    for(const h of d.history){
     const row=section("seasonRow",history);
     row.innerHTML="<strong>"+esc(h.name)+"</strong><small>"+esc(h.start)+"–"+esc(h.end||"Present")+"</small><span>"+esc([h.type,h.role,h.part].filter(Boolean).join(" · "))+"</span>";
    }
   }
   if(d.visible===false)section("minor").textContent="Private profile · Request to follow to see more.";
   else{
    const tabs=section("memberActions"),list=section("memberPosts");
    const render=grid=>{
     list.replaceChildren();list.classList.toggle("photoGrid",grid);
     const posts=(d.posts||[]).filter(p=>!grid||p.kind==="photo");
     if(!posts.length)list.textContent="No posts shared yet.";
     posts.forEach(p=>postLink(list,p,grid));
     for(const b of tabs.children)b.setAttribute("aria-pressed",String((b.textContent==="Photos")===grid));
    };
    action(tabs,"Posts",()=>render(false));action(tabs,"Photos",()=>render(true));
    render(!!d.posts?.some(p=>p.kind==="photo"));
   }
   const more=section("memberActions");
   if(d.mine){
    action(more,"Settings",()=>{dialog.close();location.hash="#/settings";});
    if(d.photo)action(more,"Remove photo",async()=>{if(confirm("Remove profile photo?")){await api("/storage/v1/object/cadence-portraits","DELETE",{prefixes:[d.id]});await profile();feed();}});
    action(more,"Request account deletion",async()=>{if(confirm("Request account deletion? This sends a request for review. Deleting your account can remove groups you own and other members’ posts in them. Co-owners do not inherit ownership automatically."+(window.CadConfig?.COMMERCIAL?" Manage billing separately.":""))){await connect("delete_account",d.id);status.textContent="Request submitted for review.";dialog.scrollTop=0;}});
   }else if(d.id){
    action(more,"Report profile",async()=>{await connect("report",d.id);status.textContent="Reported for review.";dialog.scrollTop=0;});
    action(more,"Block",async()=>{if(confirm("Block this account and remove both follows?")){await connect("block",d.id);dialog.close();feed();}});
   }
  }
  run(()=>mode==="discover"?search():profile(id));
 }
 return {open,portrait,preview,connect,url};
};

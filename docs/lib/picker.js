// Preserve native form state and change handlers. A modal owns focus while open.
(()=>{
 if(!window.HTMLDialogElement?.prototype.showModal)return;
 let panel;
 function open(control){
  if(panel||!control.options.length)return;
  const title=control.getAttribute("aria-label")||control.labels?.[0]?.firstChild?.textContent.trim()||control.title||"Choose an option";
  const wgi=control.id==="wgDivisionClass";
  panel=document.createElement("dialog");
  const box=panel;
  box.className="cadPicker";
  box.setAttribute("aria-label",title);
  box.innerHTML='<header><div><small></small><strong></strong></div><button type="button" aria-label="Close menu">×</button></header><input type="search" placeholder="Search options" aria-label="Search options"><div class="choices"></div>';
  box.querySelector("small").textContent=wgi?(document.querySelector(".brand")?.textContent.trim()||"WGI"):"Cadence";
  box.querySelector("strong").textContent=title;
  const list=box.querySelector(".choices"),input=box.querySelector("input");
  input.hidden=control.options.length<12;
  const close=()=>{box.close();box.remove();panel=null;if(control.isConnected)control.focus({preventScroll:true});};
  box.oncancel=e=>{e.preventDefault();close();};
  box.querySelector("button").onclick=close;
  box.onclick=e=>{if(e.target===box) {
   const r=box.getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();
  }};
  function draw(){
   const fragment=document.createDocumentFragment();
   let group="",count=0;
   for(const o of control.options){
    if(o.hidden||o.parentElement.hidden||!(o.dataset.full||o.label).toLowerCase().includes(input.value.toLowerCase().trim()))continue;
    const level=wgi?(o.dataset.full||o.label).match(/(World|Open|Regional A|A)$/)?.[1]:o.closest("optgroup")?.label;
    if(level&&level!==group){
     const label=document.createElement("h3");label.textContent=level;fragment.append(label);group=level;
    }
    const b=document.createElement("button");b.type="button";
    b.disabled=o.matches(":disabled");b.textContent=(o.dataset.full||o.label)||"All";
    b.setAttribute("aria-pressed",o.selected);
    b.onclick=()=>{
     const changed=!o.selected;
     close();
     if(changed&&control.isConnected){
      control.selectedIndex=o.index;
      for(const key of ["input","change"])control.dispatchEvent(new Event(key,{bubbles:true}));
     }
    };
    fragment.append(b);count++;
   }
   if(!count)fragment.append("No matches");
   list.replaceChildren(fragment);
  }
  input.oninput=draw;
  box.onkeydown=e=>{
   if(!["ArrowDown","ArrowUp"].includes(e.key))return;
   e.preventDefault();const rows=[...list.querySelectorAll("button:enabled")],i=rows.indexOf(document.activeElement);
   rows[(i+(e.key==="ArrowDown"?1:-1)+rows.length)%rows.length]?.focus();
  };
  document.body.append(box);draw();box.showModal();
  (list.querySelector('[aria-pressed="true"]:enabled')||list.querySelector("button:enabled"))?.focus({preventScroll:true});
  const selected=list.querySelector('[aria-pressed="true"]');
  if(selected&&selected.offsetTop>list.clientHeight)selected.scrollIntoView({block:"center"});
 }
 function eligible(e){
  const s=e.target.closest("select");
  return s&&!s.multiple&&s.size<=1&&!s.matches(":disabled")?s:null;
 }
 document.addEventListener("mousedown",e=>{if(e.button===0&&eligible(e))e.preventDefault();},true);
 document.addEventListener("click",e=>{const s=eligible(e);if(s){e.preventDefault();open(s);}},true);
 document.addEventListener("keydown",e=>{
  const s=eligible(e);if(s&&[" ","Enter","ArrowDown","ArrowUp","F4"].includes(e.key)){e.preventDefault();open(s);}
 },true);
 window.addEventListener("hashchange",()=>{if(panel){panel.close();panel.remove();panel=null;}});
})();

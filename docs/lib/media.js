window.CadMedia=(()=>{
 const prepared=new WeakMap();
 function photo(file){
  if(!file?.size||file.size>40000000||!["image/jpeg","image/png","image/webp"].includes(file.type))
   throw Error("Choose a JPEG, PNG or WebP photo up to 40 MB.");
  if(!prepared.has(file))prepared.set(file,encode(file));
  return prepared.get(file);
 }
 async function encode(file){
  const image=await createImageBitmap(file).catch(()=>{throw Error("Couldn’t open this photo. Try another JPEG, PNG or WebP.");});
  const canvas=document.createElement("canvas");
  try{
   const ctx=canvas.getContext("2d");
   // Re-encode for orientation and metadata privacy. Reduce dimensions before sacrificing detail.
   for(const edge of [3840,3200,2560,2048]){
    const scale=Math.min(1,edge/Math.max(image.width,image.height));
    canvas.width=Math.max(1,Math.round(image.width*scale));
    canvas.height=Math.max(1,Math.round(image.height*scale));
    ctx.imageSmoothingQuality="high";
    ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    for(const quality of [.94,.90,.87]){
     const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",quality));
     if(blob?.size&&blob.size<=6291456)return new File([blob],"photo.jpg",{type:"image/jpeg"});
    }
   }
   throw Error("Choose a smaller photo.");
  }finally{image.close();canvas.width=canvas.height=0;}
 }
 function attachPreview(input){
  const label=input.parentElement,reply=!!input.closest(".replies");
  const output=document.createElement("div");
  label.classList.add("photoPicker");
  label.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="m3 17 5-4 3 2 4-5 6 6"/></svg><span><strong>Add photo</strong><small>JPEG, PNG or WebP · Up to 40 MB</small></span>';
  input.setAttribute("aria-label",reply?"Attach a photo":"Add photo");
  label.append(input);
  output.className="uploadPreview";output.setAttribute("role","status");
  label.after(output);
  const clear=()=>{output.replaceChildren();label.classList.remove("hasPhoto");};
  input.form.addEventListener("reset",clear);
  label.ondragover=e=>{e.preventDefault();label.classList.add("dragging");};
  label.ondragleave=()=>label.classList.remove("dragging");
  label.ondrop=e=>{
   e.preventDefault();label.classList.remove("dragging");
   const file=e.dataTransfer.files[0];if(!file)return;
   const files=new DataTransfer();files.items.add(file);input.files=files.files;
   input.dispatchEvent(new Event("change",{bubbles:true}));
  };
  input.onchange=async()=>{
   clear();
   const file=input.files[0];if(!file)return;
   output.textContent="Preparing photo…";
   try{
    const result=await photo(file);
    if(!input.isConnected||input.files[0]!==file)return;
    const img=new Image(),url=URL.createObjectURL(result),info=document.createElement("span");
    img.alt="Photo preview";
    img.onload=()=>{
     URL.revokeObjectURL(url);
     info.textContent=img.naturalWidth+" × "+img.naturalHeight+" · "+(result.size>=1000000?(result.size/1000000).toFixed(1)+" MB":Math.ceil(result.size/1000)+" KB");
    };
    img.onerror=()=>URL.revokeObjectURL(url);
    img.src=url;
    const remove=document.createElement("button");remove.type="button";remove.textContent="Remove";
    remove.setAttribute("aria-label","Remove photo");
    remove.onclick=()=>{input.value="";clear();input.focus();input.dispatchEvent(new Event("photoremoved"));};
    label.classList.add("hasPhoto");
    output.replaceChildren(img,info,remove);
   }catch(error){
    if(input.files[0]===file){input.value="";output.textContent=error.message;}
   }
  };
 }
 async function video(file){
  if(!file?.size||file.size>50000000||!["video/mp4","video/webm"].includes(file.type))throw Error("Use an MP4 or WebM up to 50 MB, or share a YouTube link.");
  const player=document.createElement("video"),url=URL.createObjectURL(file);
  try{
   await new Promise((resolve,reject)=>{
    const fail=()=>{clearTimeout(timer);reject(Error("Couldn’t check the video length. Try an exported MP4."));};
    const timer=setTimeout(fail,15000);
    player.preload="metadata";player.onerror=fail;
    player.onloadedmetadata=()=>{clearTimeout(timer);resolve();};player.src=url;
   });
   if(!player.videoWidth||!Number.isFinite(player.duration)||player.duration<=0||player.duration>600)throw Error("Choose a playable video up to 10 minutes long.");
  }finally{player.removeAttribute("src");player.load();URL.revokeObjectURL(url);}
 }
 return {photo,video,attachPreview};
})();

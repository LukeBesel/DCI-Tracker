window.CadMedia=(()=>{
 async function photo(file){
  if(!file?.size||file.size>20000000||!["image/jpeg","image/png","image/webp"].includes(file.type))
   throw Error("Choose a JPEG, PNG or WebP photo under 20 MB.");
  const image=await createImageBitmap(file);
  try{
   const canvas=document.createElement("canvas"),scale=Math.min(1,1600/Math.max(image.width,image.height));
   canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
   const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
   for(const quality of [.85,.65,.45]){
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",quality));
    if(blob&&blob.size<=2097152)return new File([blob],"photo.jpg",{type:"image/jpeg"});
   }
   throw Error("Choose a smaller photo.");
  }finally{image.close();}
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
 return {photo,video};
})();

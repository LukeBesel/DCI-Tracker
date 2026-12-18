// Public snapshots are deployed independently of the Cloudflare app shell.
window.CadPublic=async function(path,local){
 if(!["cadencescores.com","www.cadencescores.com","cadence-6mp.pages.dev"].includes(location.hostname)||
    !/^(?:boa\.json|data\/(?:wgi\/)?(?:news|meta|rankings|upcoming|seasons\/\d{4}|corps\/[a-z0-9_-]+)\.json)$/.test(path))return local();
 try{
  const r=await fetch("https://lukebesel.github.io/DCI-Tracker/"+path+"?v="+Math.floor(Date.now()/60000),{credentials:"omit",signal:AbortSignal.timeout(4500)});
  if(r.ok&&r.headers.get("content-type")?.includes("application/json"))return await r.json();
 }catch{/* Offline or Pages unavailable. Use the bundled copy. */}
 return local();
};

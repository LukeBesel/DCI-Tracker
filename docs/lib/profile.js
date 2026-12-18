// The server owns uniqueness, moderation and cooldown. No editable bylines.
window.CadProfile=async function(root,settings=false){
 const token=sessionStorage.getItem("cad-session");
 if(!token)return false;
 async function profile(proposed=null){
  const res=await fetch("https://ggnjvgvtzmqqmzljpydp.supabase.co/rest/v1/rpc/display_profile",{
   method:"POST",cache:"no-store",body:JSON.stringify({proposed}),
   headers:{"Content-Type":"application/json",apikey:"sb_publishable_NWckeo2X0NXzmofvUM8kJw_XInASIgr",Authorization:"Bearer "+token}});
  if(res.status===401){sessionStorage.removeItem("cad-session");location.reload();throw Error("Please sign in again.");}
  if(res.status===409)throw Error("That name is taken. Try another.");
  if(!res.ok)throw Error(proposed?"Choose another name. Avoid profanity, reserved names and impersonation.":"Couldn’t load your display name. Please reload.");
  const result=await res.json();
  if(!result||Array.isArray(result)||token!==sessionStorage.getItem("cad-session"))throw Error("Profile unavailable. Please reload.");
  return result;
 }
 try{
  const current=await profile();
  if(!root.isConnected)return false;
  if(current.name&&!settings)return true;
  root.innerHTML='<form class="card profileForm"><h2>Display name</h2><p></p><label>One name for all posts, groups and replies<input required minlength="3" maxlength="24" autocomplete="nickname" placeholder="Choose a name"></label><button class="tab">Save display name</button><div role="status"></div></form>';
  const form=root.querySelector("form"),input=form.querySelector("input"),status=form.querySelector("[role=status]"),button=form.querySelector("button");
  input.value=current.name||"";
  input.disabled=button.disabled=!current.editable;
  form.querySelector("p").textContent=current.editable?"Use 3–24 letters (A–Z), numbers, spaces or . _ ’ - . You can change it once every 30 days.":"You can change your name again on "+new Date(current.next_change).toLocaleString()+".";
  form.onsubmit=async e=>{
    e.preventDefault();button.disabled=true;
    try{await profile(input.value.trim());location.reload();}
    catch(err){status.textContent=err.message;button.disabled=false;}
  };
 }catch(error){root.textContent=error.message;}
 return false;
};

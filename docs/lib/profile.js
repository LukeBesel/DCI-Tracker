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
  if(current.name&&!settings){root.dataset.displayName=current.name;return true;}
  root.innerHTML=`<form class="card profileForm">
   <h2>${settings?"Your name":"What’s your name?"}</h2>
   <label>First name<input name="first" required maxlength="24" autocomplete="given-name"></label>
   <label>Last name (optional)<input name="last" maxlength="24" autocomplete="family-name"></label>
   <p>Searchable in Community<br><strong></strong></p>
   <small></small><button class="tab">Save name</button><div role="status"></div></form>`;
  const form=root.querySelector("form"),{first,last}=form.elements,status=form.querySelector("[role=status]"),button=form.querySelector("button");
  const parts=(current.name||"").split(" ");
  first.value=parts.shift();last.value=parts.join(" ");
  const name=()=>[first.value,last.value].join(" ").trim().replace(/\s+/g," ").replace(/[’‘]/g,"'");
  function preview(){form.querySelector("strong").textContent=name()||"Your name";}
  form.oninput=preview;preview();
  first.disabled=last.disabled=button.hidden=!current.editable;
  form.querySelector("small").textContent=current.editable?"Unique name · 3–24 characters · Change every 30 days":"Next change on "+new Date(current.next_change).toLocaleDateString()+".";
  form.onsubmit=async e=>{
    e.preventDefault();
    if(!current.editable||button.disabled)return;
    const proposed=name();
    if(!first.value.trim()||proposed.length<3||proposed.length>24){
      status.textContent="Enter a first name and use 3–24 characters in total.";return;
    }
    button.disabled=true;
    try{await profile(proposed);location.reload();}
    catch(err){status.textContent=err.message;button.disabled=false;}
  };
 }catch(error){root.textContent=error.message;}
 return false;
};

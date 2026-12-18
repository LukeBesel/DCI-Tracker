// Browser sign-in uses a single-use PKCE verifier in the originating tab.
// OAuth provider secrets stay in Supabase.
window.CadAuth = (() => {
  const root = new URL("../", document.currentScript.src);
  const base = "https://ggnjvgvtzmqqmzljpydp.supabase.co/auth/v1/";
  const apikey = "sb_publishable_NWckeo2X0NXzmofvUM8kJw_XInASIgr";
  const key = "cad-pkce";
  const encode = bytes => btoa(String.fromCharCode(...bytes)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
  async function begin(provider, account) {
    const verifier = encode(crypto.getRandomValues(new Uint8Array(48)));
    const standalone=matchMedia("(display-mode: standalone)").matches||navigator.standalone;
    const popup=standalone&&window.BroadcastChannel&&window.open("about:blank","_blank");
    const digest = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(verifier));
    const url = new URL("authorize",base);
    url.search = new URLSearchParams({provider,redirect_to:new URL("auth/callback/",root).href,
      code_challenge:encode(new Uint8Array(digest)),code_challenge_method:"s256"});
    const returnHash=location.hash.startsWith("#/community?")?location.hash:"#/community";
    const pending={verifier,account,returnHash,at:Date.now()};
    sessionStorage.setItem(key,JSON.stringify(pending));
    if(popup){
      // Only the original app can redeem the code. No tokens go through the channel.
      const channel=crypto.randomUUID(),bus=new BroadcastChannel(channel);
      const timer=setTimeout(()=>bus.close(),600000);
      bus.onmessage=async e=>{
        if(JSON.parse(sessionStorage.getItem(key)||"null")?.verifier!==verifier)return;
        clearTimeout(timer);
        sessionStorage.removeItem(key);
        try{
          await redeem(pending,e.data);
          bus.postMessage("ok");
          if(location.href===destination(pending).href)location.reload();
          else location.replace(destination(pending));
        }catch{bus.postMessage("error");}
        finally{bus.close();}
      };
      popup.sessionStorage.removeItem(key);
      popup.sessionStorage.setItem("cad-return",channel);
      popup.opener=null;
      popup.location.replace(url);
      return;
    }
    location.assign(url);
  }
  async function mount(form, account=false) {
    if (!form || window.Capacitor?.isNativePlatform?.() || sessionStorage.getItem("cad-session")) return;
    try {
      const res = await fetch(base+"settings",{headers:{apikey},cache:"no-store"});
      if(!res.ok)return;
      const {external} = await res.json();
      for (const [provider,label] of [["google","Google"],["apple","Apple"]]) {
        if (!external?.[provider]) continue;
        const b=document.createElement("button");
        b.type="button";b.className="provider";b.textContent="Continue with "+label;
        b.style.cssText="display:block;width:100%;margin:8px 0";
        b.onclick=()=>begin(provider,account).catch(()=>{b.textContent="Sign-in unavailable. Try email.";});
        form.prepend(b);
      }
    } catch { /* Email remains available when providers cannot be checked. */ }
  }
  // Supabase uses the confirmation template for new users and magic link for returning users.
  const emailPath = "/auth/v1/otp?redirect_to="+encodeURIComponent(new URL("auth/callback/",root).href);
  const instructions = "Enter the code from your email here. If you received a link instead, open it in this browser. A link signs in only the tab that opens it.";
  async function finish() {
    const fragment=new URLSearchParams(location.hash.slice(1));
    const code = new URL(location.href).searchParams.get("code");
    history.replaceState(null,"",location.pathname);
    // Verify emailed sessions with Auth before offering an explicit account choice.
    // A private tab and a regular tab cannot share sessionStorage.
    if(fragment.has("access_token")){
      const token=fragment.get("access_token");
      if(!token||fragment.has("error")||!["signup","magiclink","email",null].includes(fragment.get("type")))throw Error("Invalid link");
      const res=await fetch(base+"user",{headers:{apikey,Authorization:"Bearer "+token},cache:"no-store",redirect:"error"});
      if(!res.ok)throw Error("Expired");
      const user=await res.json();
      if(!user.id||!user.email||!user.email_confirmed_at)throw Error("Unconfirmed");
      document.getElementById("result").textContent="Continue as "+user.email+"? Only this tab will be signed in. If this isn’t your email, close this tab.";
      const actions=document.getElementById("emailActions");
      actions.hidden=false;
      for(const button of actions.querySelectorAll("button")){
        if(button.dataset.target==="account/"&&!window.CadConfig?.COMMERCIAL){button.hidden=true;continue;}
        button.onclick=()=>{
          sessionStorage.setItem("cad-session",token);
          location.replace(new URL(button.dataset.target,root));
        };
      }
      return;
    }
    const channel=sessionStorage.getItem("cad-return");
    if(channel){
      sessionStorage.removeItem("cad-return");
      const bus=new BroadcastChannel(channel),result=document.getElementById("result");
      result.textContent="Returning to Cadence…";
      const fail=()=>{bus.close();result.textContent="Return to the Cadence app and try signing in with an email code.";};
      const timer=setTimeout(fail,15000);
      bus.onmessage=e=>{
        clearTimeout(timer);
        if(e.data!=="ok")return fail();
        result.textContent="Signed in. You can close this window and return to Cadence.";
        bus.close();window.close();
      };
      bus.postMessage(code);
      return;
    }
    const pending=JSON.parse(sessionStorage.getItem(key)||"null");
    sessionStorage.removeItem(key);
    const target=destination(pending);
    document.getElementById("back").href=target;
    await redeem(pending,code);
    location.replace(target);
  }
  function destination(pending){
    const hash=pending?.returnHash;
    return new URL(pending?.account?"account/":hash?.startsWith("#/community?")?hash:"#/community",root);
  }
  async function redeem(pending,code){
    if(!pending?.verifier || !code || Date.now()-pending.at>600000)throw Error("Expired");
    const res=await fetch(base+"token?grant_type=pkce",{method:"POST",cache:"no-store",
      headers:{apikey,"Content-Type":"application/json"},
      body:JSON.stringify({auth_code:code,code_verifier:pending.verifier})});
    if(!res.ok)throw Error("Sign-in failed");
    const data=await res.json();
    if(!data.access_token || !data.user?.id)throw Error("Invalid session");
    sessionStorage.setItem("cad-session",data.access_token);
  }
  return {mount,finish,emailPath,instructions};
})();

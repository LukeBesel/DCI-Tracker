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
    if (!form || sessionStorage.getItem("cad-session")) return;
    const panel=document.createElement("div");
    panel.className="authChoices";
    const title=form.querySelector("h2");
    if(title)title.after(panel);else form.prepend(panel);
    const icons={
      google:'<svg aria-hidden="true" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"/></svg>',
      apple:'<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M17.1 1c.1 1.2-.5 2.6-1.3 3.6-.9 1-2.1 1.7-3.4 1.6-.2-1.3.5-2.7 1.3-3.6C14.5 1.8 15.9 1 17.1 1ZM21 8.7c-.2.1-2.8 1.6-2.8 4.8 0 3.8 3.3 5 3.4 5-.1.3-.6 1.8-1.8 3.4-1 1.4-2 2.1-3.4 2.1s-2.1-.9-3.9-.9-2.5.9-3.9.9c-1.4 0-2.5-1.1-3.5-2.6C3 18.5 1.5 13.3 3.6 9.6c1-1.9 2.9-3 5-3 1.5 0 2.8 1 3.8 1s2.8-1.2 4.6-1.1c.8 0 2.9.3 4 2.2Z"/></svg>'
    };
    const native=window.Capacitor?.isNativePlatform?.();
    for(const [provider,label] of [["google","Google"],["apple","Apple"]]){
      const b=document.createElement("button");
      b.type="button";b.className="provider "+provider;b.disabled=true;
      b.innerHTML=icons[provider]+"Continue with "+label+"<small>Checking…</small>";
      b.onclick=()=>begin(provider,account).catch(()=>{b.querySelector("small").textContent="Try email";});
      panel.append(b);
    }
    panel.insertAdjacentHTML("beforeend",'<div class="authOr">or</div>');
    let external;
    if(!native)try {
      const res=await fetch(base+"settings",{headers:{apikey},cache:"no-store",signal:AbortSignal.timeout(6500)});
      if(res.ok)external=(await res.json()).external;
    }catch{}
    for(const provider of ["google","apple"]){
      const b=panel.querySelector("."+provider);
      b.disabled=!external?.[provider];
      b.querySelector("small").textContent=!b.disabled?"":native?"Web only":!external?"Unavailable":"Coming soon";
    }
  }
  // Supabase uses the confirmation template for new users and magic link for returning users.
  const emailPath = "/auth/v1/otp?redirect_to="+encodeURIComponent(new URL("auth/callback/",root).href);
  const instructions = "Enter the code from your email here.";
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

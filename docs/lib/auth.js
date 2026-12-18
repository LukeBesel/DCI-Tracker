// Browser sign-in uses a single-use PKCE verifier in the originating tab.
// OAuth provider secrets stay in Supabase.
window.CadAuth = (() => {
  const root = new URL("../", document.currentScript.src);
  const base = "https://ggnjvgvtzmqqmzljpydp.supabase.co/auth/v1/";
  const apikey = "sb_publishable_NWckeo2X0NXzmofvUM8kJw_XInASIgr";
  const key = "cad-pkce";
  const encode = bytes => btoa(String.fromCharCode(...bytes)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
  // An installed app may be frozen while Chrome is showing the provider.
  // Android can recover a pending verifier for five minutes after process eviction.
  const handoff="cad-handoff:"+root.pathname;
  // Chrome hands off external navigation to a Custom Tab on Android.
  // Its in-scope redirect can reopen a fresh standalone instance.
  const androidApp=()=>/Android/i.test(navigator.userAgent)&&matchMedia("(display-mode: standalone)").matches;
  const read=()=>{try{return JSON.parse(localStorage.getItem(handoff));}catch{return null;}};
  function active(){
    const state=read();
    if(state&&Date.now()-state.at<300000)return state;
    if(state)localStorage.removeItem(handoff);
    return null;
  }
  function restorePending(){
    const state=androidApp()&&active();
    if(state?.pending&&state.pending.channel===state.channel&&!sessionStorage.getItem(key)){
      sessionStorage.setItem(key,JSON.stringify(state.pending));
    }
  }
  const listening=new Set();
  function waitForCode(pending){
    const channel=pending.channel;
    if(listening.has(channel))return;
    listening.add(channel);
    const bus=window.BroadcastChannel?new BroadcastChannel(channel):null;
    const events=new AbortController();
    const timeout=setTimeout(stop,300000);
    function stop(){
      listening.delete(channel);clearTimeout(timeout);events.abort();bus?.close();
      if(read()?.channel===channel)localStorage.removeItem(handoff);
    }
    function resume(){
      const data=active();
      if(data?.channel===channel&&data.code)receive(data.code);
    }
    let busy=false;
    async function receive(code){
      if(busy)return;
      if(JSON.parse(sessionStorage.getItem(key)||"null")?.verifier!==pending.verifier||sessionStorage.getItem("cad-session"))return stop();
      busy=true;
      try{
        await redeem(pending,code);
        sessionStorage.removeItem(key);
        bus?.postMessage("ok");
        if(location.href===destination(pending).href)location.reload();
        else location.replace(destination(pending));
      }catch{
        sessionStorage.removeItem(key);
        bus?.postMessage("error");
        const notice=document.getElementById("notice")||document.getElementById("message");
        if(notice)notice.textContent="Sign-in didn’t finish. Try again or use email.";
      }finally{stop();}
    }
    if(androidApp()&&pending?.channel){
      const sync=async()=>{
        if(document.hidden||active()||!localStorage.getItem(refreshKey))return;
        await resume();
        if(!sessionStorage.getItem("cad-session"))return;
        stop();sessionStorage.removeItem(key);
        if(location.href===destination(pending).href)location.reload();
        else location.replace(destination(pending));
      };
      document.addEventListener("visibilitychange",sync,{signal:events.signal});
      window.addEventListener("pageshow",sync,{signal:events.signal});
    }
    if(bus)bus.onmessage=e=>receive(e.data);
    for(const event of ["storage","focus","pageshow","visibilitychange"])window.addEventListener(event,resume,{signal:events.signal});
    resume();
  }
  function sendToApp(channel,code){
    const result=document.getElementById("result");
    const bus=window.BroadcastChannel?new BroadcastChannel(channel):null;
    const state=active();
    const done=()=>{
      result.textContent="Close this tab to return to Cadence.";
      const back=document.getElementById("back");
      back.href=destination(state?.pending);back.textContent="Return to Cadence";back.hidden=false;
      bus?.close();window.close();
    };
    if(bus)bus.onmessage=e=>{
      if(e.data==="error")result.textContent="Sign-in failed. Try email in the app.";
      else done();
    };
    if(state?.channel===channel&&code){
      localStorage.setItem(handoff,JSON.stringify({...state,code}));
      // A suspended app can only resume once the custom tab is dismissed.
      setTimeout(done,350);
    }else setTimeout(done,3000);
    result.textContent="Returning to Cadence…";
    bus?.postMessage(code);
  }
  const returnable=hash=>/^#\/(?:community|(?:wgi\/)?(?:captions|judges|breakdown))(?:\?|$)/.test(hash);
  async function begin(provider, account) {
    const verifier = encode(crypto.getRandomValues(new Uint8Array(48)));
    const standalone=matchMedia("(display-mode: standalone)").matches||navigator.standalone;
    const popup=standalone&&!androidApp()&&window.BroadcastChannel&&window.open("about:blank","_blank");
    const digest = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(verifier));
    const url = new URL("authorize",base);
    url.search = new URLSearchParams({provider,redirect_to:new URL("auth/callback/",root).href,
      code_challenge:encode(new Uint8Array(digest)),code_challenge_method:"s256"});
    const returnHash=returnable(location.hash)?location.hash:"#/community";
    const pending={verifier,account,returnHash,at:Date.now()};
    if(standalone){
      pending.channel=crypto.randomUUID();
      try{localStorage.setItem(handoff,JSON.stringify({channel:pending.channel,at:pending.at,pending:androidApp()?pending:undefined}));}catch{}
    }
    sessionStorage.setItem(key,JSON.stringify(pending));
    if(popup){
      waitForCode(pending);
      popup.sessionStorage.removeItem(key);
      popup.sessionStorage.setItem("cad-return",pending.channel);
      popup.opener=null;
      popup.location.replace(url);
      return;
    }
    if(standalone)waitForCode(pending);
    location.assign(url);
  }
  async function mount(form, account=false) {
    if (!form || sessionStorage.getItem("cad-session")) return;
    restorePending();
    const previous=JSON.parse(sessionStorage.getItem(key)||"null");
    if(previous?.channel&&Date.now()-previous.at<300000)waitForCode(previous);
    const panel=document.createElement("div");
    panel.className="authChoices";
    const title=form.querySelector("h2");
    if(title)title.after(panel);else form.prepend(panel);
    const icons={
      google:'<svg aria-hidden="true" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"/></svg>',
      apple:'<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M17.1 1c.1 1.2-.5 2.6-1.3 3.6-.9 1-2.1 1.7-3.4 1.6-.2-1.3.5-2.7 1.3-3.6C14.5 1.8 15.9 1 17.1 1ZM21 8.7c-.2.1-2.8 1.6-2.8 4.8 0 3.8 3.3 5 3.4 5-.1.3-.6 1.8-1.8 3.4-1 1.4-2 2.1-3.4 2.1s-2.1-.9-3.9-.9-2.5.9-3.9.9c-1.4 0-2.5-1.1-3.5-2.6C3 18.5 1.5 13.3 3.6 9.6c1-1.9 2.9-3 5-3 1.5 0 2.8 1 3.8 1s2.8-1.2 4.6-1.1c.8 0 2.9.3 4 2.2Z"/></svg>'
    };
    const native=window.Capacitor?.isNativePlatform?.();
    const privacy=document.createElement("a");
    privacy.href=new URL(native?"privacy/index.html":"privacy/",root).href;
    privacy.className="authPrivacy";
    privacy.textContent="Privacy Policy";
    form.append(privacy);
    if(native){panel.remove();return;}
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
    restorePending();
    const pending=JSON.parse(sessionStorage.getItem(key)||"null");
    const channel=sessionStorage.getItem("cad-return")||((!pending||(!androidApp()&&active()?.pending))&&code&&active()?.channel);
    if(channel){
      sessionStorage.removeItem("cad-return");
      sendToApp(channel,code);
      return;
    }
    if(pending?.channel&&read()?.channel===pending.channel)localStorage.removeItem(handoff);
    sessionStorage.removeItem(key);
    const target=destination(pending);
    document.getElementById("back").href=target;
    await redeem(pending,code);
    location.replace(target);
  }
  function destination(pending){
    const hash=pending?.returnHash;
    return new URL(pending?.account?"account/":returnable(hash)?hash:"#/community",root);
  }
  async function redeem(pending,code){
    if(!pending?.verifier || !code || Date.now()-pending.at>600000)throw Error("Expired");
    const res=await fetch(base+"token?grant_type=pkce",{method:"POST",cache:"no-store",
      headers:{apikey,"Content-Type":"application/json"},
      body:JSON.stringify({auth_code:code,code_verifier:pending.verifier})});
    if(!res.ok)throw Error("Sign-in failed");
    const data=await res.json();
    if(!data.access_token || !data.user?.id)throw Error("Invalid session");
    await save(data);
  }
  // Only installed apps remember their refresh token between launches.
  // Browser tabs keep their own session, including the OAuth callback.
  const refreshKey="cad-refresh:"+root.pathname;
  const installed=()=>window.Capacitor?.isNativePlatform?.()||
    (location.hostname==="cadencescores.com"&&(navigator.standalone||matchMedia("(display-mode: standalone)").matches));
  const storage=()=>installed()?localStorage:sessionStorage;
  let timer,pendingRefresh;
  function clear(){
    clearTimeout(timer);
    sessionStorage.removeItem("cad-session");
    sessionStorage.removeItem("cad-expiry");
    storage().removeItem(refreshKey);
  }
  function schedule(expiry){
    clearTimeout(timer);
    timer=setTimeout(()=>resume(),Math.max(1000,expiry-Date.now()-60000));
  }
  async function save(data){
    if(!data?.access_token)throw Error("Sign-in did not finish. Please try again.");
    clear();
    sessionStorage.setItem("cad-session",data.access_token);
    if(!data.refresh_token)return;
    const expiry=data.expires_at*1000||Date.now()+(Number(data.expires_in)||3600)*1000;
    sessionStorage.setItem("cad-expiry",String(expiry));
    storage().setItem(refreshKey,data.refresh_token);
    schedule(expiry);
  }
  async function refresh(){
    const store=storage(),token=store.getItem(refreshKey);
    if(!token)return;
    const expiry=Number(sessionStorage.getItem("cad-expiry"));
    if(sessionStorage.getItem("cad-session")&&expiry>Date.now()+60000){schedule(expiry);return;}
    try{
      const res=await fetch(base+"token?grant_type=refresh_token",{method:"POST",cache:"no-store",
        headers:{apikey,"Content-Type":"application/json"},body:JSON.stringify({refresh_token:token}),signal:AbortSignal.timeout(8000)});
      const data=await res.json();
      if(store.getItem(refreshKey)!==token)return;
      if(res.ok&&data.access_token&&data.refresh_token)await save(data);
      else if([400,401,403].includes(res.status))clear();
      else throw Error("Offline");
    }catch{
      if(store.getItem(refreshKey)===token)timer=setTimeout(()=>resume(),30000);
    }
  }
  function resume(){
    if(!pendingRefresh)pendingRefresh=refresh().finally(()=>{pendingRefresh=null;});
    return pendingRefresh;
  }
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)resume();});
  return {mount,finish,emailPath,instructions,save,clear,resume};
})();

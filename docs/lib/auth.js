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
    const digest = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(verifier));
    const url = new URL("authorize",base);
    url.search = new URLSearchParams({provider,redirect_to:new URL("auth/callback/",root).href,
      code_challenge:encode(new Uint8Array(digest)),code_challenge_method:"s256"});
    sessionStorage.setItem(key,JSON.stringify({verifier,account,at:Date.now()}));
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
  async function finish() {
    const code = new URL(location.href).searchParams.get("code");
    history.replaceState(null,"",location.pathname);
    const pending=JSON.parse(sessionStorage.getItem(key)||"null");
    sessionStorage.removeItem(key);
    const target=new URL(pending?.account?"account/":"#/community",root);
    document.getElementById("back").href=target;
    if(!pending?.verifier || !code || Date.now()-pending.at>600000)throw Error("Expired");
    const res=await fetch(base+"token?grant_type=pkce",{method:"POST",cache:"no-store",
      headers:{apikey,"Content-Type":"application/json"},
      body:JSON.stringify({auth_code:code,code_verifier:pending.verifier})});
    if(!res.ok)throw Error("Sign-in failed");
    const data=await res.json();
    if(!data.access_token || !data.user?.id)throw Error("Invalid session");
    sessionStorage.setItem("cad-session",data.access_token);
    location.replace(target);
  }
  return {mount,finish};
})();

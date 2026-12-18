// The server checks the caller and subscription on every protected request.
(() => {
  const url = "https://ggnjvgvtzmqqmzljpydp.supabase.co/functions/v1/cadence-live";
  const apikey = "sb_publishable_NWckeo2X0NXzmofvUM8kJw_XInASIgr";
  async function request(path) {
    const token = sessionStorage.getItem("cad-session");
    if (!token) throw Error("Sign in required");
    const res = await fetch(url, {
      method:"POST", cache:"no-store",
      headers:{apikey, Authorization:"Bearer "+token, "Content-Type":"application/json"},
      body:JSON.stringify({action:"captions",path})
    });
    if (!res.ok || sessionStorage.getItem("cad-session") !== token) throw Error("Caption access unavailable");
    return res.json();
  }
  window.CadPlus = {
    protected: path => /^(?:wgi\/)?(?:captions|judges|recaps|caption_titles)(?:\/|\.)/.test(path),
    read: request,
    async active() {
      try { return (await request("access")).active === true; }
      catch { return false; }
    },
    card() {
      const account = window.CadConfig?.COMMERCIAL && !window.Capacitor?.isNativePlatform?.();
      return '<section class="card cardgap plusGate"><div class="kicker">CADENCE PLUS</div>'+
        '<h2>Caption scores and judge sheets</h2><p>See how music, visual and general effect shaped the final score. Overall scores and the tour map stay free.</p>'+
        (account ? '<a class="tab on" href="account/">Sign in or view Plus · $4.99/year</a>' :
        '<p>Detailed scoring requires an active membership. Access is unavailable in this edition.</p>')+
        '</section>';
    }
  };
})();

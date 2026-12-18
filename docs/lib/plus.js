// The server checks the caller and subscription on every protected request.
(() => {
  const url = "https://ggnjvgvtzmqqmzljpydp.supabase.co/functions/v1/cadence-reports";
  const apikey = "sb_publishable_NWckeo2X0NXzmofvUM8kJw_XInASIgr";
  async function request(path) {
    const token = sessionStorage.getItem("cad-session");
    if (!token) throw Error("Sign in required");
    const res = await fetch(url, {
      method:"POST", cache:"no-store",
      headers:{apikey, Authorization:"Bearer "+token, "Content-Type":"application/json"},
      body:JSON.stringify({action:"captions",path})
    });
    if (res.status===401 && sessionStorage.getItem("cad-session")===token) CadAuth.clear();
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
      if(!window.CadConfig?.COMMERCIAL){
        return '<section class="card cardgap plusGate"><h2>Caption scores</h2><p>Browse show recaps by season and ensemble.</p><a class="tab on" href="#/'+(location.hash.startsWith("#/wgi")?"wgi/":"")+'captions">Browse recaps</a></section>';
      }
      const account = window.CadConfig?.COMMERCIAL && !window.Capacitor?.isNativePlatform?.();
      return '<section class="card cardgap plusGate"><div class="kicker">CADENCE PLUS</div>'+
        '<h2>Caption scores and judge sheets</h2>'+
        '<p>See where a show was won. Compare music, visual and general effect scores side by side.</p>'+
        '<figure class="gapExample"><figcaption>Example · 0.35 point lead</figcaption>'+
        '<div><span>General effect</span><i style="--w:100%"></i><b>+0.30</b></div>'+
        '<div><span>Visual</span><i class="behind" style="--w:50%"></i><b>−0.15</b></div>'+
        '<div><span>Music</span><i style="--w:67%"></i><b>+0.20</b></div></figure>'+
        (account ? '<a class="tab on" href="account/" aria-label="Cadence Plus, $4.99 a year">$4.99 a year</a><small>Overall scores and the tour map stay free.</small>' :
        '<p>Reports are unavailable for this account. Try again later.</p>')+
        '</section>';
    }
  };
})();

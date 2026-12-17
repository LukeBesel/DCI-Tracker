// Exact name matches only. Never substitute a parent corps or a profile photo.
// These six candidate images were visually checked. Keep remote marks off
// in the standalone map and until rights to each asset have been reviewed.
(() => {
  const urls = new Map(Object.entries({
    "Blue Devils": "https://upload.wikimedia.org/wikipedia/en/a/a9/Blue_devils_logo.jpg",
    "Bluecoats": "https://upload.wikimedia.org/wikipedia/commons/thumb/8/81/Bluecoats_Drum_%26_Bugle_Corps_Shield_Logo.svg/330px-Bluecoats_Drum_%26_Bugle_Corps_Shield_Logo.svg.png",
    "Boston Crusaders": "https://upload.wikimedia.org/wikipedia/en/thumb/f/f7/Boston_Crusaders_Logo.svg/330px-Boston_Crusaders_Logo.svg.png",
    "Carolina Crown": "https://upload.wikimedia.org/wikipedia/commons/4/4e/Carolina_Crown_Drum_and_Bugle_Corps_Crown_Logo.png",
    "Columbus Saints": "https://upload.wikimedia.org/wikipedia/commons/a/a2/Columbus_saints_logo.png",
    "Carolina Gold": "https://upload.wikimedia.org/wikipedia/commons/thumb/d/dc/Logo_with_Back-1.jpg/330px-Logo_with_Back-1.jpg"
}));
  const codes = new Map(Object.entries({
    "7th Regiment": "7R",
    "Arsenal": "AR",
    "Atlanta CV": "CV",
    "Blue Devils": "BD",
    "Blue Devils B": "BDB",
    "Blue Devils C": "BDC",
    "Blue Knights": "BK",
    "Blue Stars": "BS",
    "Bluecoats": "BLO",
    "Boston Crusaders": "BAC",
    "Bushwackers": "BU",
    "Carolina Crown": "CC",
    "Cincinnati Tradition": "CT",
    "Colt Cadets": "CCd",
    "Colts": "COL",
    "Columbians": "CLB",
    "Columbus Saints": "CS",
    "Connecticut Hurricanes": "HUR",
    "Crossmen": "X",
    "Eclipse": "EC",
    "Fusion Core": "FC",
    "Gems": "GEM",
    "Genesis": "GEN",
    "Gold": "GLD",
    "Golden Empire": "GE",
    "Govenaires": "GO",
    "Hawthorne Caballeros": "CAB",
    "Heat Wave": "HW",
    "Impulse": "IM",
    "Les Stentors": "LS",
    "Madison Scouts": "MS",
    "Memphis Blues": "MB",
    "Mercedes Marching Band": "MMB",
    "Minnesota Brass": "MN",
    "Music City": "MC",
    "Northern Lights Drum & Bugle Corps": "NL",
    "Pacific Crest": "PC",
    "Phantom Regiment": "PR",
    "Raiders": "RA",
    "Reading Buccaneers": "BUC",
    "River City Rhythm": "RCR",
    "Rogues Hollow Regiment": "RHR",
    "Santa Clara Vanguard": "SCV",
    "Seattle Cascades": "CAS",
    "Spartans": "SP",
    "Spirit of Atlanta": "SOA",
    "Sunrisers": "SUN",
    "The Academy": "AC",
    "The Battalion": "BAT",
    "The Cavaliers": "CAV",
    "Troopers": "TR",
    "White Sabers": "WS",
    "Zephyrus": "ZEP"
}));
  window.CadMarks = {
    code(name, circuit) {
      const words = name.trim().split(/\s+/);
      const fallback = words.length === 1 ? name.slice(0, 2) : words.map(s => s[0]).join("").slice(0, 3);
      return (circuit === "DCI" && codes.get(name)) || fallback.toUpperCase();
    },
    url(name, circuit) {
      return circuit === "DCI" && window.CadConfig?.APPROVED_MARKS?.includes(name)
        ? urls.get(name) : null;
    },
  };
})();

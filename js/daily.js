/* ============================================================
   daily.js — small things that make Passages worth coming back to,
   without nagging:

   - Passage of the day: the first card of the day's first visit.
     Everyone with the same settings gets the same one. On dates in
     data/calendar.csv (a writer's birthday, Halloween...) it comes
     from that writer or those works, with a line saying why.
   - Coming back: "Tomorrow's passage arrives at midnight" with a hint,
     and a way to put Passages on the home screen (one tap on Android,
     two steps on iPhone, "open it in your browser first" inside
     Instagram and other apps).
   - Return visits: counted (anonymously) when someone comes back
     after 12+ hours, so we can see whether people return.
   - Home-screen tip: shown once, on a return visit, explaining how
     to add Passages to the phone's home screen.
   - "Would you come back?": one tap, asked once, at the first pause.
   ============================================================ */

const Daily = {
  // "2026-11-23" in the reader's own time zone (or for another day, if given)
  today(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  },

  // The same passage all day: the date picks one from the list, in a fixed order
  passageOfTheDay(pool, date = new Date()) {
    const strong = pool.filter(p => p.status !== "maybe");   // the day's passage is never a "maybe"
    if (strong.length) pool = strong;
    if (!pool.length) return null;
    const sorted = [...pool].sort((a, b) => a.id.localeCompare(b.id));
    let h = 0;
    for (const c of Daily.today(date)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return sorted[h % sorted.length];
  },

  // The calendar entry for a date ("12-10" → Emily Dickinson's birthday), or null
  calendarEntry(calendar, date = new Date()) {
    const md = Daily.today(date).slice(5);
    return (calendar || []).find(c => c.date === md) || null;
  },

  // Does a passage belong to a calendar entry? (that writer, or one of those works)
  matchesEntry(p, entry) {
    if (entry.author) return p.bookInfo.author === entry.author;
    return entry.books.split(/\s+/).includes(p.book);
  },

  // Show it only on the first visit of the day (not every time the feed reloads)
  shouldShowToday() {
    if (Store.get("dailyShown", "") === Daily.today()) return false;
    Store.set("dailyShown", Daily.today());
    return true;
  },

  // ---------- return visits ----------
  // Called once per page load. Records `return/<days away>` when someone
  // comes back after 12 hours or more, and notes if they opened Passages
  // from the home screen.
  noteVisit() {
    const last = Store.get("lastVisit", 0);
    const now = Date.now();
    Store.set("lastVisit", now);
    if (Daily.fromHomeScreen()) track("open", "home-screen");
    if (!last) return false;                                   // first visit ever
    const hours = (now - last) / 36e5;
    if (hours < 12) return false;
    const days = Math.round(hours / 24);
    track("return", days <= 1 ? "1-day" : days <= 7 ? "within-week" : "later");
    return true;
  },

  fromHomeScreen() {
    return window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  },

  // ---------- home screen ----------
  // Android Chrome offers a one-tap install. It sends this event when the
  // site qualifies; we keep it for our own "Add to home screen" button.
  installEvent: null,

  // Inside Instagram, Facebook, TikTok and similar apps, the page runs in the
  // app's own browser: saves made there stay there, and there is no way to
  // add it to the home screen. (WhatsApp usually opens the real browser.)
  inAppBrowser() {
    const ua = navigator.userAgent;
    if (/Instagram/i.test(ua)) return "Instagram";
    if (/FBAN|FBAV|FB_IAB/i.test(ua)) return "Facebook";
    if (/musical_ly|Bytedance|TikTok/i.test(ua)) return "TikTok";
    if (/\bLine\//i.test(ua)) return "LINE";
    if (/Snapchat/i.test(ua)) return "Snapchat";
    return null;
  },

  isIPhone() { return /iPhone|iPad|iPod/.test(navigator.userAgent); },
  isAndroid() { return /Android/.test(navigator.userAgent); },

  // Shows Chrome's install box. Resolves to true if they added it.
  async install(where) {
    const e = Daily.installEvent;
    if (!e) return false;
    Daily.installEvent = null;                 // each event can be used once
    e.prompt();
    const { outcome } = await e.userChoice;
    track("install", `${outcome}/${where}`);
    return outcome === "accepted";
  },
};

// Catch Chrome's install offer early (it can arrive before the feed is drawn)
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();                          // no automatic banner; we offer it ourselves, at a calm moment
  Daily.installEvent = e;
  document.dispatchEvent(new Event("install-ready"));
});
window.addEventListener("appinstalled", () => track("install", "installed"));

import { TRACKING_VERSION, VIEW_SECONDS, burstReason } from "./traffic-policy";
import { ADMIN_EMAIL, CV_DOC, FB_PROJECT_ID, FB_API_KEY } from "./firebase-meta";
import { SITE_CONFIG_DOC_ID } from "./sectors";
import { getCachedVideos } from "./dataCache";
import { isLikelyBot, sendPhonePush } from "./pushNotify";
import { initGa4, ga4Event, ga4PageView, disableGa4 } from "./ga4";

const PROD_HOST = "mohamedkbany.vercel.app";

// ?testpush=1 lets the owner run a one-time end-to-end live test from his own phone/PC
// WITHOUT removing his permanent mk_optout exclusion or saved ownerIps!
let liveTestMode = false;
try {
  const q0 = new URLSearchParams(window.location.search);
  if (q0.get("testpush") === "1") {
    liveTestMode = true;
    sessionStorage.removeItem("mk_visited");
    sessionStorage.removeItem("mk_visit_at");
    sessionStorage.removeItem("mk_optout_session");
    q0.delete("testpush");
    const clean = window.location.pathname + (q0.toString() ? "?" + q0.toString() : "") + window.location.hash;
    window.history.replaceState(null, "", clean);
  }
} catch {}

function readOptOutCookie() {
  try {
    return /(?:^|;\s*)mk_optout=1(?:;|$)/.test(document.cookie || "");
  } catch {
    return false;
  }
}

function writeOptOutCookie(on) {
  try {
    if (on) {
      document.cookie = "mk_optout=1; path=/; max-age=315360000; SameSite=Lax";
    } else {
      document.cookie = "mk_optout=; path=/; max-age=0; SameSite=Lax";
    }
  } catch {}
}

let pushConfigMem = null;
let pushConfigPromise = null;

function getPushConfig() {
  if (pushConfigMem) return Promise.resolve(pushConfigMem);
  try {
    const cached = getCachedVideos();
    const found = Array.isArray(cached) ? cached.find((d) => d.id === SITE_CONFIG_DOC_ID) : null;
    if (found) {
      pushConfigMem = found;
      return Promise.resolve(found);
    }
  } catch {}
  if (!pushConfigPromise) {
    pushConfigPromise = getFbReady()
      .then(({ db, fs }) => fs.getDoc(fs.doc(db, "videos", SITE_CONFIG_DOC_ID)))
      .then((snap) => {
        pushConfigMem = snap.exists() ? snap.data() : {};
        return pushConfigMem;
      })
      .catch(() => ({}));
  }
  return pushConfigPromise;
}

function triggerPhonePush(payload) {
  if (trackingDisabled() || (!liveTestMode && isOwnerSession())) return;
  getPushConfig()
    .then((cfg) => {
      if (trackingDisabled() || (!liveTestMode && isOwnerSession())) return;
      sendPhonePush(cfg, payload);
    })
    .catch(() => {});
}

// Honor ?notrack=1 / ?from=admin / ?track=1 at module load, before any component effect runs,
// so even the very first page view of a notrack link is never recorded.
try {
  const q = new URLSearchParams(window.location.search);
  if (q.get("notrack") === "1" || q.get("from") === "admin") {
    localStorage.setItem("mk_optout", "1");
    writeOptOutCookie(true);
  }
  if (q.get("track") === "1") {
    localStorage.removeItem("mk_optout");
    sessionStorage.removeItem("mk_optout_session");
    writeOptOutCookie(false);
  }
} catch {}

let cachedAuthRef = null;
let fbReadyPromise = null;

function getFbReady() {
  if (!fbReadyPromise) {
    fbReadyPromise = import("./firebase-client").then(async (fb) => {
      cachedAuthRef = fb.auth;
      await fb.auth.authStateReady().catch(() => {});
      return { db: fb.db, auth: fb.auth, fs: fb };
    });
  }
  return fbReadyPromise;
}

// The owner's own visits are kept out of the visitor numbers by design. This
// switch (off unless he turns it on in the admin panel) records them anyway,
// tagged ownerDevice, so he can see tracking working without polluting stats.
export function ownVisitsEnabled() {
  try { return localStorage.getItem("mk_owner_track") === "1"; } catch { return false; }
}
export function setOwnVisitsEnabled(on) {
  try {
    if (on) localStorage.setItem("mk_owner_track", "1"); else localStorage.removeItem("mk_owner_track");
  } catch {}
}
export function isOwnerSession() {
  try {
    const u = cachedAuthRef?.currentUser;
    return !!(u?.emailVerified && u.email?.toLowerCase() === ADMIN_EMAIL);
  } catch {
    return false;
  }
}

export function trackingDisabled() {
  try {
    if (typeof window === "undefined") return true;
    const host = window.location.hostname || "";
    if (window.location.pathname === "/owner-access" || host === "mk-admin-7f3a9c.vercel.app") return true;
    if (liveTestMode) return false;
    // Never count or notify on localhost, local IPs, or Vercel preview branches (-git-).
    if (host !== PROD_HOST && !ownVisitsEnabled()) return true;
    // Never count automated browsers, AI agents, headless crawlers, or link-preview bots.
    if (isLikelyBot()) return true;
    if (isOwnerSession()) return !ownVisitsEnabled();
    if (sessionStorage.getItem("mk_optout_session") === "1") return true;
    if (localStorage.getItem("mk_optout") === "1" || readOptOutCookie()) return true;
    return false;
  } catch {
    return false;
  }
}

export function setTrackingOptOut(on) {
  try {
    if (on) {
      localStorage.setItem("mk_optout", "1");
      writeOptOutCookie(true);
      disableGa4();
    } else {
      localStorage.removeItem("mk_optout");
      sessionStorage.removeItem("mk_optout_session");
      writeOptOutCookie(false);
    }
  } catch {}
}

export function trackRouteChange(fullPath, title = "") {
  try {
    const pathname = String(fullPath || window.location.pathname).split("?")[0];
    if (pathname) sessionLog.pages.add(pathname);
  } catch {}
  if (trackingDisabled() || isOwnerSession()) return;
  ga4PageView(fullPath || window.location.pathname + window.location.search, title);
}

let memVisitorId = null;
export function visitorId() {
  // Cached in memory first: some in-app browsers do not persist storage, which
  // used to hand out a new id on every event (one visit counted as two people).
  if (memVisitorId) return memVisitorId;
  let id = null;
  try { id = localStorage.getItem("mk_visitor_id"); } catch {}
  if (!id) { try { id = sessionStorage.getItem("mk_visitor_id"); } catch {} }
  if (!id) id = "v_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
  try { localStorage.setItem("mk_visitor_id", id); } catch {}
  try { sessionStorage.setItem("mk_visitor_id", id); } catch {}
  memVisitorId = id;
  return id;
}

// Session state stays in this tab and expires after 30 minutes of inactivity.
function trafficState() {
  let state;
  try { state = JSON.parse(sessionStorage.getItem("mk_traffic_v2") || "null"); } catch {}
  if (!state || Date.now() - state.lastAt > 1800000) state = { id: crypto.randomUUID(), lastAt: Date.now(), opens: [], quarantined: false };
  return state;
}
function saveTraffic(state) {
  state.lastAt = Date.now();
  try { sessionStorage.setItem("mk_traffic_v2", JSON.stringify(state)); } catch {}
}
function trafficFields() {
  const state = trafficState(); saveTraffic(state);
  return { sessionId: state.id, trackingVersion: TRACKING_VERSION, trafficStatus: state.quarantined ? "quarantined" : "normal", ...(isOwnerSession() ? { ownerDevice: true } : {}), ...campaignFields() };
}
export function trackVideoOpen(v) {
  if (trackingDisabled()) return;
  const state = trafficState(), now = Date.now();
  state.opens = [...state.opens.filter(t => now - t <= 60000), now];
  const reason = burstReason(state.opens, now);
  const newlyQuarantined = !!reason && !state.quarantined;
  if (reason) state.quarantined = true;
  saveTraffic(state);
  if (newlyQuarantined) logEvent("session_quarantine", { reason, reviewStatus: "pending", openingsIn60s: state.opens.length });
  recordSessionVideo(v.title || v.id || "", 0, false);
  logEvent("video_open", { videoId: v.id || v.url || "", title: v.title || "", category: v.category || "", format: v.type || "" });
  ga4Event("video_start", { video_id: v.id || v.url || "", video_title: v.title || "", video_category: v.category || "", video_format: v.type || "" });
}
export function trackMeasuredView(v, seconds, playbackId) {
  if (trackingDisabled() || seconds < VIEW_SECONDS || !v.id) return;
  recordSessionVideo(v.title || v.id || "", seconds, false);
  logEvent("video_view", { videoId: v.id, title: v.title || "", category: v.category || "", measuredSeconds: Math.floor(seconds), playbackId });
  ga4Event("video_engaged_view", { video_id: v.id, video_title: v.title || "", video_category: v.category || "", watch_seconds: Math.floor(seconds) });
  if (!trafficState().quarantined) {
    notify("video_view", "Video viewed", `Measured playback: ${v.title || "video"}`, "▶", { videoId: v.id, title: v.title || "" });
    triggerPhonePush({
      kind: "video_view",
      title: `▶ مشاهدة فيديو: ${v.title || "فيديو"}`,
      message: `تمت مشاهدة أكثر من 5 ثوانٍ في قسم ${v.category || "الأعمال"}`,
      priority: 3,
      tags: ["arrow_forward"],
    });
  }
}

// Device type and traffic source, read from the browser. No network needed.
function deviceInfo() {
  const ua = navigator.userAgent || "";
  const touch = (navigator.maxTouchPoints || 0) > 1;
  const device = /iPad|Tablet/i.test(ua) || (/Macintosh/.test(ua) && touch) ? "tablet" : /Mobi|iPhone|Android/i.test(ua) ? "mobile" : "desktop";
  const os = /iPhone|iPad|iOS/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "other";
  const inApp = /FBAN|FBAV|Instagram|WhatsApp|Line\/|TikTok|LinkedInApp|Snapchat|Telegram/i.test(ua) ? (ua.match(/Instagram|WhatsApp|TikTok|LinkedInApp|Snapchat|Telegram|FBAN|FBAV/i) || ["app"])[0].replace(/FBAN|FBAV/i, "Facebook") : "";
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "other";
  return { device, os, browser, inApp, screenW: window.screen?.width || 0, lang: (navigator.language || "").slice(0, 12), tz: (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { return ""; } })() };
}
// UTM tags on the landing link are what make traffic from each place he posts
// attributable. The first visit of a session reads them and remembers them, so
// every later event in that session (a video opened from a LinkedIn post, say)
// carries the same campaign instead of looking like plain direct traffic.
function readCampaign() {
  let q = null;
  try { q = new URLSearchParams(window.location.search); } catch {}
  const out = {};
  if (!q) return out;
  const cut = (v) => String(v || "").trim().slice(0, 80);
  if (q.get("utm_source")) out.utmSource = cut(q.get("utm_source"));
  if (q.get("utm_medium")) out.utmMedium = cut(q.get("utm_medium"));
  if (q.get("utm_campaign")) out.utmCampaign = cut(q.get("utm_campaign"));
  if (q.get("utm_content")) out.utmContent = cut(q.get("utm_content"));
  if (q.get("utm_term")) out.utmTerm = cut(q.get("utm_term"));
  const clientTag = cut(q.get("client") || q.get("ref") || "");
  if (clientTag) {
    out.clientTag = clientTag;
    if (!out.utmCampaign) out.utmCampaign = clientTag;
  }
  return out;
}
export function getActiveCampaign() {
  return { ...campaignFields(), ...readCampaign() };
}
function rememberCampaign() {
  try {
    const found = readCampaign();
    if (Object.keys(found).length) sessionStorage.setItem("mk_campaign", JSON.stringify(found));
  } catch {}
}
function campaignFields() {
  try { return JSON.parse(sessionStorage.getItem("mk_campaign") || "{}"); } catch { return {}; }
}
function trafficSource() {
  let host = "";
  try { host = new URL(document.referrer).hostname.replace(/^www\./, ""); } catch {}
  if (host === window.location.hostname) host = "";
  const found = { ...campaignFields(), ...readCampaign() };
  const source = found.utmSource || host || "direct";
  return { referrer: host.slice(0, 80), source: source.slice(0, 80), ...found };
}

// Country-level geo. Three free lookups, each with a 1.5 s limit. Resolved
// BEFORE the visit is written so country goes into the same create call (the
// old code tried a second update write, which the database rules can refuse).
async function fetchJson(url, ms = 1500, text = false) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(url, { signal: c.signal }); return text ? await r.text() : await r.json(); } finally { clearTimeout(t); }
}
export async function resolveGeo() {
  try {
    const j = await fetchJson("https://ipwho.is/");
    if (j && j.success !== false && j.country) {
      return { country: String(j.country), countryCode: String(j.country_code || ""), city: String(j.city || ""), ip: String(j.ip || "") };
    }
  } catch {}
  try {
    const j = await fetchJson("https://ipapi.co/json/");
    if (j && j.country_name) {
      return { country: String(j.country_name), countryCode: String(j.country_code || ""), city: String(j.city || ""), ip: String(j.ip || "") };
    }
  } catch {}
  try {
    const t = await fetchJson("https://www.cloudflare.com/cdn-cgi/trace", 1500, true);
    const m = /loc=([A-Z]{2})/.exec(t);
    const ipMatch = /ip=([^\s]+)/.exec(t);
    if (m) {
      let name = m[1];
      try { name = new Intl.DisplayNames(["en"], { type: "region" }).of(m[1]) || m[1]; } catch {}
      return { country: name, countryCode: m[1], city: "", ip: ipMatch ? ipMatch[1] : "" };
    }
    if (ipMatch) return { ip: ipMatch[1] };
  } catch {}
  return {};
}

export function logEvent(type, extra = {}) {
  if (trackingDisabled()) return;
  const page = window.location.pathname;
  const vid = visitorId();
  getFbReady().then(({ db, fs }) => {
    if (trackingDisabled()) return;
    return fs.addDoc(fs.collection(db, "analytics"), {
      type,
      visitorId: vid,
      page,
      createdAt: fs.serverTimestamp(),
      ...trafficFields(),
      ...extra,
    });
  }).catch(() => {});
}

// Persist an admin Notifications entry for alert-worthy events. Written by the
// visitor's browser so the record exists even when the admin panel is closed.
// Burst visits are hidden in the panel (same bot filter as Analytics) and
// purged by the sweep, so they never accumulate as visible noise.
export function notify(type, title, message, icon, extra = {}) {
  if (trackingDisabled()) return;
  const page = window.location.pathname;
  const vid = visitorId();
  getFbReady().then(({ db, fs }) => {
    if (trackingDisabled() || (!liveTestMode && isOwnerSession())) return;
    return fs.addDoc(fs.collection(db, "notifications"), {
      type,
      title,
      message,
      icon,
      read: false,
      visitorId: vid,
      page,
      createdAt: fs.serverTimestamp(),
      ...trafficFields(),
      ...extra,
    });
  }).catch(() => {});
}

// --- In-memory Session Activity Ledger (powers rich Exit Summary Push Reports) ---
const RETURN_GAP_MS = 3 * 60 * 1000; // Re-opening a backgrounded tab after 3+ minutes counts as a returning visit.
const sessionLog = {
  geo: {},
  device: "",
  os: "",
  source: "direct",
  clientTag: "",
  visitNumber: 1,
  pages: new Set(),
  sectors: new Set(),
  videos: new Map(),
  brands: new Set(),
  packages: new Set(),
  waClicks: [],
  briefs: [],
  cv: 0,
  email: 0,
  maxScroll: 0,
  reelUnmuted: false,
  reelMax: 0,
  pushCfg: null,
};

function resetSessionActivity() {
  sessionLog.pages = new Set([window.location.pathname]);
  sessionLog.sectors = new Set();
  sessionLog.videos = new Map();
  sessionLog.brands = new Set();
  sessionLog.packages = new Set();
  sessionLog.waClicks = [];
  sessionLog.briefs = [];
  sessionLog.cv = 0;
  sessionLog.email = 0;
  sessionLog.maxScroll = 0;
  sessionLog.reelUnmuted = false;
  sessionLog.reelMax = 0;
}

function recordSessionVideo(title, seconds = 0, completed = false) {
  const clean = String(title || "").trim();
  if (!clean) return;
  const cur = sessionLog.videos.get(clean) || { secs: 0, completed: false };
  cur.secs = Math.max(cur.secs, Math.round(seconds || 0));
  if (completed) cur.completed = true;
  sessionLog.videos.set(clean, cur);
}

function formatDurationAr(secs) {
  const s = Math.max(1, Math.round(secs || 0));
  if (s < 60) return `${s} ثانية`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  if (rem === 0) return m === 1 ? "دقيقة" : `${m} دقائق`;
  return `${m} د و ${rem} ث`;
}

function bumpVisitCount() {
  try {
    const prev = parseInt(localStorage.getItem("mk_visit_count") || "0", 10) || 0;
    const next = prev + 1;
    localStorage.setItem("mk_visit_count", String(next));
    return next;
  } catch {
    return 1;
  }
}

function buildExitSummary(secs) {
  const geo = sessionLog.geo || {};
  const loc = geo.country ? `${geo.country}${geo.city ? ` · ${geo.city}` : ""}` : "زائر";
  const prefix = sessionLog.clientTag
    ? `🎯 تقرير خروج ${sessionLog.clientTag}`
    : `📋 تقرير خروج (${loc})`;
  const title = `${prefix} — ${formatDurationAr(secs)}`;

  const lines = [];
  const devParts = [];
  if (sessionLog.device) devParts.push(`${sessionLog.device}${sessionLog.os ? ` (${sessionLog.os})` : ""}`);
  if (sessionLog.visitNumber >= 2) devParts.push(`الزيارة #${sessionLog.visitNumber} 🔄`);
  if (sessionLog.source && sessionLog.source !== "direct") devParts.push(`من ${sessionLog.source}`);
  if (devParts.length) lines.push(`• ${devParts.join(" · ")}`);

  const pagesArr = [...sessionLog.pages].slice(0, 4);
  if (pagesArr.length) lines.push(`• الصفحات: ${pagesArr.join(" ← ")}`);

  if (sessionLog.sectors.size > 0) {
    lines.push(`• المجالات: ${[...sessionLog.sectors].slice(0, 4).join("، ")}`);
  }

  if (sessionLog.videos.size > 0) {
    const vList = [...sessionLog.videos.entries()]
      .slice(0, 4)
      .map(([name, st]) => `${name.slice(0, 34)}${st.secs ? ` (${st.secs}ث${st.completed ? "✓" : ""})` : ""}`);
    const extra = sessionLog.videos.size > 4 ? ` +${sessionLog.videos.size - 4}` : "";
    lines.push(`• شاهد ${sessionLog.videos.size} فيديو: ${vList.join("، ")}${extra}`);
  }

  if (sessionLog.brands.size > 0) {
    lines.push(`• براندات: ${[...sessionLog.brands].slice(0, 3).join("، ")}`);
  }

  const engParts = [];
  if (sessionLog.reelUnmuted) engParts.push("شغّل صوت الشوريل");
  if (sessionLog.reelMax > 0) engParts.push(`شوريل ${sessionLog.reelMax}%`);
  if (sessionLog.maxScroll > 0) engParts.push(`سكرول ${sessionLog.maxScroll}%`);
  if (engParts.length) lines.push(`• التصفح: ${engParts.join(" · ")}`);

  const actions = [];
  if (sessionLog.briefs.length) actions.push(`🔥 بريف (${sessionLog.briefs[0]})`);
  if (sessionLog.waClicks.length) actions.push(`💬 واتساب (${sessionLog.waClicks[0]})`);
  if (sessionLog.packages.size) actions.push(`📦 باقة (${[...sessionLog.packages][0]})`);
  if (sessionLog.cv > 0) actions.push("📄 حمّل CV");
  if (sessionLog.email > 0) actions.push("✉️ الإيميل");
  if (actions.length) {
    lines.push(`• تفاعل مهم: ${actions.join(" · ")}`);
  } else if (sessionLog.videos.size === 0 && sessionLog.sectors.size === 0) {
    lines.push("• تصفح سريع بدون فتح فيديوهات أو مجالات.");
  }

  const hasHighIntent = actions.length > 0 || sessionLog.videos.size >= 2 || sessionLog.visitNumber >= 2;
  return { title, message: lines.join("\n"), priority: hasHighIntent ? 4 : 3 };
}

export function trackVisit(opts = {}) {
  if (trackingDisabled()) return;
  try { sessionLog.pages.add(window.location.pathname); } catch {}
  const forceReturn = Boolean(opts && opts.forceReturn);
  const lastVisitAt = Number(sessionStorage.getItem("mk_visit_at") || "0");
  if (!forceReturn && lastVisitAt && Date.now() - lastVisitAt < RETURN_GAP_MS) {
    // Same active browsing session (just navigating between internal pages or reloading);
    // keep GA4 initialized after a hard reload without re-alerting the phone.
    getPushConfig()
      .then((cfg) => {
        if (!trackingDisabled() && !isOwnerSession()) {
          const camp = getActiveCampaign();
          initGa4(cfg?.ga4Id, {
            lang: document.documentElement.lang === "ar" ? "ar" : "en",
            client: camp.clientTag || camp.utmCampaign || "",
          });
        }
      })
      .catch(() => {});
    return;
  }
  sessionStorage.setItem("mk_visit_at", String(Date.now()));
  const visitNumber = bumpVisitCount();
  const isReturning = visitNumber >= 2;

  rememberCampaign();
  const base = { ...deviceInfo(), ...trafficSource() };
  sessionLog.device = base.device || "";
  sessionLog.os = base.os || "";
  sessionLog.source = base.source || "direct";
  sessionLog.clientTag = base.clientTag || base.utmCampaign || "";
  sessionLog.visitNumber = visitNumber;

  // Wait for auth restoration + geo in background so owner sessions are never tracked
  // while the page itself paints immediately on frame 0.
  Promise.all([
    getFbReady().catch(() => null),
    resolveGeo().catch(() => ({})),
    getPushConfig().catch(() => ({})),
  ]).then(([fb, geo, pushCfg]) => {
    if (!fb || trackingDisabled()) return;
    // Auto-exclude owner's registered IPs (home Wi-Fi, phone, PC) even in Incognito or WhatsApp browser.
    const ownerIps = Array.isArray(pushCfg?.ownerIps) ? pushCfg.ownerIps : [];
    const ipGuardOn = pushCfg?.excludeOwnerIps !== false;
    if (!liveTestMode && ipGuardOn && geo.ip && ownerIps.includes(geo.ip) && !ownVisitsEnabled()) {
      try { sessionStorage.setItem("mk_optout_session", "1"); } catch {}
      disableGa4();
      return;
    }
    const safeGeo = {
      ...(geo.country ? { country: geo.country } : {}),
      ...(geo.countryCode ? { countryCode: geo.countryCode } : {}),
      ...(geo.city ? { city: geo.city } : {}),
    };
    sessionLog.geo = safeGeo;
    sessionLog.pushCfg = pushCfg;
    const clientName = base.clientTag || base.utmCampaign || "";
    initGa4(pushCfg?.ga4Id, {
      lang: document.documentElement.lang === "ar" ? "ar" : "en",
      client: clientName,
    });
    if (clientName) {
      ga4Event("client_link_open", { client_tag: clientName, visit_number: visitNumber, returning: isReturning });
    } else if (isReturning) {
      ga4Event("returning_visitor", { visit_number: visitNumber });
    }
    logEvent("visit", { ...base, ...safeGeo, visitNumber, returning: isReturning });
    const where = safeGeo.country ? ` · ${safeGeo.country}${safeGeo.city ? ` (${safeGeo.city})` : ""}` : "";
    const srcText = base.source && base.source !== "direct" ? ` · من ${base.source}` : "";
    if (clientName) {
      const returnBadge = isReturning ? ` (المرة #${visitNumber} 🔄)` : "";
      notify(
        "client_visit",
        `Client opened link: ${clientName}`,
        `🎯 ${clientName}${returnBadge} opened ${window.location.pathname}${where} · ${base.device}`,
        "🎯",
        { clientTag: clientName, country: safeGeo.country || "", city: safeGeo.city || "", device: base.device || "", visitNumber }
      );
      sendPhonePush(pushCfg, {
        kind: "client_visit",
        title: isReturning
          ? `🎯 عودة العميل ${clientName} (المرة #${visitNumber})!`
          : `🎯 العميل ${clientName} فتح البورتفوليو!`,
        message: `${window.location.pathname}${where} · ${base.device}${base.os ? ` (${base.os})` : ""}${srcText}`,
        priority: 4,
        tags: isReturning ? ["dart", "repeat"] : ["dart"],
      });
    } else if (isReturning) {
      notify(
        "visit",
        `Returning visitor (#${visitNumber})`,
        `🔄 Returning visitor (#${visitNumber}) on ${window.location.pathname}${where} · ${base.device}`,
        "🔄",
        { visitNumber, returning: true }
      );
      sendPhonePush(pushCfg, {
        kind: "visit",
        title: `🔄 عودة زائر (المرة #${visitNumber})${safeGeo.country ? ` · ${safeGeo.country}` : ""}`,
        message: `رجع يفتح ${window.location.pathname}${safeGeo.city ? ` (${safeGeo.city})` : ""} · ${base.device}${base.os ? ` (${base.os})` : ""}${srcText}`,
        priority: 4,
        tags: ["repeat", "eyes"],
      });
    } else {
      notify("visit", "New visit", `New visit on ${window.location.pathname}${where} · ${base.device}`, "👁");
      sendPhonePush(pushCfg, {
        kind: "visit",
        title: `👁 زيارة جديدة${safeGeo.country ? ` · ${safeGeo.country}` : ""}`,
        message: `${window.location.pathname}${safeGeo.city ? ` (${safeGeo.city})` : ""} · ${base.device}${base.os ? ` (${base.os})` : ""}${srcText}`,
        priority: 3,
        tags: ["eyes"],
      });
    }
  });
}

let hbStarted = false;
export function startHeartbeat() {
  if (trackingDisabled()) return;
  if (hbStarted) return;
  hbStarted = true;
  setInterval(() => {
    if (document.visibilityState === "visible") logEvent("heartbeat");
  }, 120000);
}

// --- Session duration + tab-close flush (REST beacon, survives pagehide) ---
const REST_BASE = `https://firestore.googleapis.com/v1/projects/${FB_PROJECT_ID}/databases/(default)/documents`;

function toField(v) {
  if (typeof v === "number") return { integerValue: String(Math.round(v)) };
  if (typeof v === "boolean") return { booleanValue: v };
  return { stringValue: String(v ?? "") };
}

// Fire-and-forget write that outlives the page (keepalive). Used for events
// fired while the tab is hiding/closing, where the Firestore SDK may not flush.
export function beaconEvent(type, extra = {}) {
  if (trackingDisabled()) return;
  if (type === "video_watch" && extra && (extra.title || extra.videoId)) {
    recordSessionVideo(extra.title || extra.videoId, extra.seconds || 0, !!extra.completed);
  }
  const fields = {
    ...Object.fromEntries(Object.entries(trafficFields()).map(([k, v]) => [k, toField(v)])),
    type: toField(type),
    visitorId: toField(visitorId()),
    page: toField(window.location.pathname),
    createdAt: { timestampValue: new Date().toISOString() },
  };
  for (const [k, v] of Object.entries(extra)) fields[k] = toField(v);
  try {
    fetch(`${REST_BASE}/analytics?key=${FB_API_KEY}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fields }),
      keepalive: true,
    }).catch(() => {});
  } catch {}
}

let watchFlush = null;
export function setWatchFlush(fn) {
  watchFlush = fn;
}

let sessionStarted = false;
let visStart = null;
let hiddenAt = 0;

function flushSession(reason) {
  if (visStart == null) return;
  const secs = (Date.now() - visStart) / 1000;
  visStart = null;
  hiddenAt = Date.now();
  // Flush any in-progress video watch first, so watch depth survives a tab close.
  try { if (watchFlush) watchFlush(); } catch {}
  if (secs >= 1) beaconEvent("session_end", { seconds: secs, reason });

  // Send a concise Exit Summary Report to the owner's phone via sendBeacon (/api/notify)
  // whenever the visitor stayed >= 5s OR interacted with anything meaningful.
  const hadActivity =
    sessionLog.sectors.size > 0 ||
    sessionLog.videos.size > 0 ||
    sessionLog.brands.size > 0 ||
    sessionLog.packages.size > 0 ||
    sessionLog.waClicks.length > 0 ||
    sessionLog.briefs.length > 0 ||
    sessionLog.cv > 0 ||
    sessionLog.email > 0 ||
    sessionLog.reelUnmuted ||
    sessionLog.maxScroll >= 50 ||
    sessionLog.pages.size > 1;

  if (!trackingDisabled() && (secs >= 5 || hadActivity)) {
    const cfg = sessionLog.pushCfg || pushConfigMem;
    if (cfg && cfg.pushEnabled) {
      const report = buildExitSummary(secs);
      sendPhonePush(cfg, {
        kind: "exit_summary",
        title: report.title,
        message: report.message,
        priority: report.priority,
        tags: ["clipboard"],
      });
      resetSessionActivity();
    }
  }
}

export function startSessionClock() {
  if (trackingDisabled()) return;
  if (sessionStarted) return;
  sessionStarted = true;
  if (document.visibilityState === "visible") visStart = Date.now();
  document.addEventListener("visibilitychange", () => {
    if (trackingDisabled()) return;
    if (document.visibilityState === "hidden") {
      flushSession("hidden");
    } else if (visStart == null) {
      visStart = Date.now();
      // If the visitor returns to a backgrounded tab after 3+ minutes, count & notify as a return visit!
      if (hiddenAt && Date.now() - hiddenAt >= RETURN_GAP_MS) {
        trackVisit({ forceReturn: true });
      }
    }
  });
  window.addEventListener("pagehide", () => {
    if (trackingDisabled()) return;
    flushSession("pagehide");
  });
}

// Existing callers now record openings, never counter increments.
export function trackVideoPlay(v) { trackVideoOpen(v); }

export function bumpLogoViews(logoId) {
  if (trackingDisabled()) return;
  getFbReady().then(({ db, fs }) => {
    if (trackingDisabled()) return;
    return fs.setDoc(fs.doc(db, "Logos", logoId), { views: fs.increment(1) }, { merge: true });
  }).catch(() => {});
}

export function trackLogoOpen(l) {
  bumpLogoViews(l.id);
  if (l && l.name) sessionLog.brands.add(String(l.name));
  logEvent("brand_open", { logoId: l.id, name: l.name || "" });
  ga4Event("brand_open", { brand_id: l.id || "", brand_name: l.name || "" });
  notify("brand_open", "Brand opened", `Opened ${l.name || "a brand logo"}`, "\u{1F3E2}");
}

export function trackCvDownload() {
  if (trackingDisabled()) return;
  sessionLog.cv += 1;
  getFbReady().then(({ db, fs }) => {
    if (trackingDisabled()) return;
    return fs.setDoc(fs.doc(db, "Cv", CV_DOC), { views: fs.increment(1) }, { merge: true });
  }).catch(() => {});
  logEvent("cv_download");
  ga4Event("cv_download", { file_name: "Mohamed_Kbany_CV.pdf" });
  notify("cv", "CV Download", "Someone downloaded your CV.", "\u{1F4C4}");
  triggerPhonePush({
    kind: "cv",
    title: "📄 تحميل السيرة الذاتية (CV)",
    message: `شخص حمّل ملف الـ CV من صفحة ${window.location.pathname}`,
    priority: 4,
    tags: ["page_facing_up"],
  });
}

export function trackWatch(v, seconds, completed, followed) {
  if (trackingDisabled()) return;
  recordSessionVideo(v.title || v.id || "", seconds, completed);
  logEvent("video_watch", {
    videoId: v.id || v.url || "",
    title: v.title || "",
    category: v.category || "",
    seconds: Math.round(seconds),
    completed: !!completed,
    followed: !!followed,
  });
  ga4Event("video_watch_progress", {
    video_id: v.id || v.url || "",
    video_title: v.title || "",
    video_category: v.category || "",
    watch_seconds: Math.round(seconds),
    completed: !!completed,
  });
}

// --- Lead Intent & Conversion Tracking v3 ---

export function trackSectorOpen(sectorKey, sectorLabel = "") {
  if (trackingDisabled() || !sectorKey) return;
  sessionLog.sectors.add(String(sectorLabel || sectorKey));
  logEvent("sector_open", { sector: String(sectorKey), sectorLabel: String(sectorLabel || sectorKey) });
  ga4Event("sector_open", { sector: String(sectorKey), sector_label: String(sectorLabel || sectorKey) });
}

export function trackWhatsappClick(source, meta = {}) {
  if (trackingDisabled()) return;
  const cleanMeta = {
    source: String(source || "unknown"),
    ...(meta.videoId ? { videoId: String(meta.videoId) } : {}),
    ...(meta.title ? { title: String(meta.title).slice(0, 120) } : {}),
    ...(meta.sector ? { sector: String(meta.sector) } : {}),
    ...(meta.packageKey ? { packageKey: String(meta.packageKey) } : {}),
    ...(meta.brandName ? { brandName: String(meta.brandName).slice(0, 80) } : {}),
    ...(meta.label ? { label: String(meta.label).slice(0, 120) } : {}),
  };
  // Use Firebase JS SDK (immune to REST API 429s; target="_blank" keeps tab open).
  logEvent("whatsapp_click", cleanMeta);
  ga4Event("whatsapp_click", {
    source: cleanMeta.source,
    sector: cleanMeta.sector || "",
    video_title: cleanMeta.title || "",
    package_key: cleanMeta.packageKey || "",
    brand_name: cleanMeta.brandName || "",
    label: cleanMeta.label || "",
  });
  const detail = cleanMeta.title || cleanMeta.label || cleanMeta.brandName || cleanMeta.sector || cleanMeta.packageKey || cleanMeta.source;
  sessionLog.waClicks.push(detail);
  notify("whatsapp", "WhatsApp Click", `Clicked WhatsApp (${detail})`, "💬", cleanMeta);
  triggerPhonePush({
    kind: "whatsapp",
    title: "💬 عميل ضغط على واتساب!",
    message: `المصدر: ${detail} · صفحة ${window.location.pathname}`,
    priority: 4,
    tags: ["speech_balloon"],
  });
}

export function trackPackageClick(packageKey, title = "") {
  if (trackingDisabled()) return;
  sessionLog.packages.add(String(title || packageKey || "باقة"));
  logEvent("package_click", { packageKey: String(packageKey || ""), title: String(title || "") });
  ga4Event("select_promotion", { promotion_id: String(packageKey || ""), promotion_name: String(title || packageKey || "") });
  trackWhatsappClick("package", { packageKey, label: title || packageKey });
}

export function trackEmailAction(action = "copy") {
  if (trackingDisabled()) return;
  sessionLog.email += 1;
  logEvent("email_action", { action: String(action) });
  ga4Event("email_contact", { action: String(action) });
  notify("email", "Email Contact", action === "copy" ? "Visitor copied your email" : "Visitor clicked Email link", "✉️", { action });
}

const reelMilestones = new Set();
export function trackShowreelEvent(action, extra = {}) {
  if (trackingDisabled() || !action) return;
  const key = String(action);
  if (reelMilestones.has(key)) return;
  reelMilestones.add(key);
  if (key === "unmute") sessionLog.reelUnmuted = true;
  if (key === "progress_25") sessionLog.reelMax = Math.max(sessionLog.reelMax, 25);
  if (key === "progress_50") sessionLog.reelMax = Math.max(sessionLog.reelMax, 50);
  if (key === "progress_100") sessionLog.reelMax = 100;
  logEvent("showreel_event", { action: key, ...extra });
  ga4Event("showreel_interaction", { action: key });
}

export function trackBriefSubmit(brief) {
  if (trackingDisabled() || !brief) return;
  const payload = {
    industry: String(brief.industry || "").slice(0, 60),
    industryLabel: String(brief.industryLabel || "").slice(0, 80),
    service: String(brief.service || "").slice(0, 60),
    serviceLabel: String(brief.serviceLabel || "").slice(0, 80),
    market: String(brief.market || "").slice(0, 60),
    marketLabel: String(brief.marketLabel || "").slice(0, 80),
    brandName: String(brief.brandName || "").slice(0, 100),
    notes: String(brief.notes || "").slice(0, 300),
    lang: String(brief.lang || "ar"),
  };
  // Use Firebase JS SDK (immune to REST API 429s) + notify owner immediately.
  logEvent("brief_submitted", payload);
  ga4Event("generate_lead", {
    lead_source: "quick_brief_15s",
    industry: payload.industry,
    industry_label: payload.industryLabel,
    service: payload.service,
    service_label: payload.serviceLabel,
    market: payload.market,
    market_label: payload.marketLabel,
    brand_name: payload.brandName,
  });
  const summary = `${payload.industryLabel || payload.industry} · ${payload.serviceLabel || payload.service} · ${payload.marketLabel || payload.market}${payload.brandName ? ` (${payload.brandName})` : ""}`;
  sessionLog.briefs.push(summary);
  notify("brief", "🔥 New Project Brief", summary, "🔥", payload);
  triggerPhonePush({
    kind: "brief",
    title: "🔥 بريف مشروع جديد!",
    message: `${summary}${payload.notes ? `\nملاحظة: ${payload.notes}` : ""}`,
    priority: 5,
    tags: ["fire"],
  });
}

let scrollWatcherAttached = false;
const scrollSent = new Set();
export function startScrollTracking() {
  if (trackingDisabled() || scrollWatcherAttached) return;
  scrollWatcherAttached = true;
  let ticking = false;
  const check = () => {
    ticking = false;
    if (trackingDisabled()) return;
    const doc = document.documentElement;
    const max = Math.max(1, doc.scrollHeight - window.innerHeight);
    const pct = Math.min(100, Math.round((window.scrollY / max) * 100));
    const path = window.location.pathname;
    for (const mark of [50, 75, 95]) {
      const k = `${path}:${mark}`;
      if (pct >= mark && !scrollSent.has(k)) {
        scrollSent.add(k);
        sessionLog.maxScroll = Math.max(sessionLog.maxScroll, mark);
        logEvent("scroll_depth", { depth: mark });
        ga4Event("portfolio_scroll", { percent_scrolled: mark });
      }
    }
  };
  window.addEventListener(
    "scroll",
    () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(check);
      }
    },
    { passive: true }
  );
}

import { acceptedEvents, countedVideos, eventSession, quarantinedSessions, VIEW_SECONDS } from "../traffic-policy";
import { OwnerBellView } from "../OwnerNotifications";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { db, auth, googleProvider, ADMIN_EMAIL, CV_DOC } from "../firebase";
import { signInWithPopup, signInWithCredential, GoogleAuthProvider, signOut, onAuthStateChanged } from "firebase/auth";
import {
  collection, getDocs, addDoc, updateDoc, deleteDoc, doc, serverTimestamp, setDoc, deleteField, writeBatch,
} from "firebase/firestore";
import { thumb, ytId, thumbFallback } from "../youtube";
import { setTrackingOptOut, setOwnVisitsEnabled } from "../analytics";
import { setOwnerToolsEnabled } from "../ownerTools";
import { INDUSTRIES, ORDER_DOC_ID, SUGGESTED_OCCASION_RE, industryOrder, sectorList } from "../sectors";
import { invalidateVideosCache } from "../dataCache";


function getAudioCtx() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    const ctx = playDing.ctx || (playDing.ctx = new Ctx());
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  } catch (e) { return null; }
}

// Called on the user's first tap so later timer-triggered sounds are allowed to play.
function unlockAudio() {
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    g.gain.value = 0.0001;
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + 0.03);
  } catch (e) {}
}

function playDing() {
  try {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    // Two alert phrases, three notes each, louder than before.
    const seq = [880, 1174.66, 1468.33, 0, 880, 1174.66, 1468.33];
    seq.forEach((f, i) => {
      if (!f) return;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = f;
      const start = t + i * 0.16;
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(0.55, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.5);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(start);
      o.stop(start + 0.55);
    });
  } catch (e) {}
}

const CATS = ["home", "ai", "motion", "editing", "tv"];
const CLOUDINARY_URL = "https://api.cloudinary.com/v1_1/vgnnxs1g/image/upload";
const CLOUDINARY_PRESET = "kbany_uploads";

const tsOf = (e) => (e.createdAt && e.createdAt.toMillis ? e.createdAt.toMillis() : 0);
const dayKey = (ms) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const DAY = 86400000;

// Today's numbers use Cairo time (midnight in Africa/Cairo), real visitors only:
// owner devices, quarantined sessions and instant paired loads with no real
// engagement (bots, link previews) are left out. Read from the raw events,
// never from the old counters.
const CAIRO_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" });
const cairoDay = (ms) => CAIRO_DAY.format(new Date(ms));
const OWNER_VISITORS = new Set(["v_twr65nxgfxhmxdzhpeo", "v_z8g8zooahomxe0vihi"]);
const REAL_ENGAGEMENT = new Set(["video_open", "video_view", "video_watch", "video_play", "brand_open", "cv_download"]);
function todayNumbers(events, now) {
  const key = cairoDay(now);
  const accepted = acceptedEvents(events).filter((e) => e.createdAt && !e.ownerDevice && !OWNER_VISITORS.has(e.visitorId));
  const engaged = new Set(accepted.filter((e) => REAL_ENGAGEMENT.has(e.type)).map((e) => e.visitorId));
  const allVisits = accepted.filter((e) => e.type === "visit");
  const bots = new Set();
  for (const v of allVisits) {
    const t = tsOf(v);
    const near = new Set(allVisits.filter((x) => Math.abs(tsOf(x) - t) <= 15000).map((x) => x.visitorId));
    if (near.size >= 2) near.forEach((id) => { if (!engaged.has(id)) bots.add(id); });
  }
  const real = accepted.filter((e) => !bots.has(e.visitorId) && cairoDay(tsOf(e)) === key);
  const seen = new Set();
  let views = 0;
  real.filter((e) => e.type === "video_view" && e.trackingVersion === 2 && e.measuredSeconds >= VIEW_SECONDS).forEach((e) => {
    const k = `${eventSession(e)}:${e.playbackId || e.id}`;
    if (seen.has(k)) return;
    seen.add(k);
    views += 1;
  });
  return {
    views,
    visits: real.filter((e) => e.type === "visit").length,
    cv: real.filter((e) => e.type === "cv_download").length,
  };
}
function relTime(ms) {
  if (!ms) return "";
  const s = Math.max(1, Math.floor((Date.now() - ms) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}


const OAUTH_CLIENT_ID = "341838685083-r2tvhqlr82mqnhtlqg0a5tr2apgv2nlf.apps.googleusercontent.com";

function manualGoogleRedirect() {
  const state = Math.random().toString(36).slice(2) + Date.now().toString(36);
  const nonce = Math.random().toString(36).slice(2);
  try {
    localStorage.setItem("mk_oauth_state", state);
    localStorage.setItem("mk_oauth_nonce", nonce);
  } catch (e) {}
  const p = new URLSearchParams({
    client_id: OAUTH_CLIENT_ID,
    redirect_uri: location.origin + "/",
    response_type: "id_token",
    scope: "openid email profile",
    state, nonce,
    prompt: "select_account",
  });
  location.href = "https://accounts.google.com/o/oauth2/v2/auth?" + p.toString();
}

function consumeGoogleRedirect(setMsg) {
  if (!location.hash.includes("id_token=")) return;
  const params = new URLSearchParams(location.hash.slice(1));
  const idToken = params.get("id_token");
  const state = params.get("state");
  let savedState = null, savedNonce = null;
  try {
    savedState = localStorage.getItem("mk_oauth_state");
    savedNonce = localStorage.getItem("mk_oauth_nonce");
    localStorage.removeItem("mk_oauth_state");
    localStorage.removeItem("mk_oauth_nonce");
  } catch (e) {}
  history.replaceState(null, "", location.pathname);
  if (!idToken) return;
  if (savedState && state !== savedState) { setMsg("Sign-in could not be verified. Please try again."); return; }
  try {
    const payload = JSON.parse(atob(idToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    if (savedNonce && payload.nonce !== savedNonce) { setMsg("Sign-in could not be verified. Please try again."); return; }
  } catch (e) { setMsg("Sign-in could not be verified. Please try again."); return; }
  signInWithCredential(auth, GoogleAuthProvider.credential(idToken)).catch((e) => setMsg(friendlyAuthError(e)));
}

function friendlyAuthError(e) {
  if (e && (e.code === "auth/missing-initial-state" || (e.message || "").includes("missing initial state"))) {
    return "Sign-in was interrupted by this browser. Please tap the three dots menu and open this page in Chrome, then sign in again.";
  }
  return (e && e.message) || "Sign-in failed. Please try again.";
}

function Icn({ d }) {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}
const ICONS = {
  analytics: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  logos: "M4 5h16v12H4zM4 13l4-4 5 5 3-3 4 4",
  videos: "M3 5h13v14H3zM16 10l5-3v10l-5-3",
  vanalytics: "M3 17l5-5 4 4 6-7 3 3",
  home: "M3 11l9-8 9 8M5 10v10h14V10",
  bell: "M18 8a6 6 0 10-12 0c0 7-3 8-3 8h18s-3-1-3-8M10 21a2 2 0 004 0",
  refresh: "M21 12a9 9 0 11-2.6-6.4M21 4v5h-5",
  sound: "M11 5L6 9H3v6h3l5 4zM15 9a4 4 0 010 6M18 6a8 8 0 010 12",
  logout: "M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9",
  cv: "M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8zM14 2v6h6M12 18v-6M9 15l3 3 3-3",
  tools: "M14 6l4 4-9 9H5v-4zM13 3l8 8",
  order: "M4 7h10M4 12h7M4 17h4M17 15l3 3 3-3",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6",
};

function BarChart({ data, label }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="chart">
      <p className="chart-label">{label}</p>
      <div className="bars">
        {data.map((d) => (
          <div key={d.key} className="bar-col" title={`${d.key}: ${d.value}`}>
            <span className="bar-val">{d.value || ""}</span>
            <div className="bar" style={{ height: `${Math.max(2, (d.value / max) * 100)}%` }} />
            <span className="bar-day">{d.key.slice(5)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function LineChart({ data, label }) {
  const W = 700, H = 180, P = 8;
  const max = Math.max(1, ...data.map((d) => d.value));
  const pts = data.map((d, i) => [P + (i * (W - 2 * P)) / (data.length - 1), H - P - (d.value / max) * (H - 2 * P - 20)]);
  const line = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
  const area = line + ` L${pts[pts.length - 1][0].toFixed(1)} ${H - P} L${pts[0][0].toFixed(1)} ${H - P} Z`;
  return (
    <div className="chart">
      <p className="chart-label">{label}</p>
      <svg viewBox={`0 0 ${W} ${H + 18}`} className="line-chart" preserveAspectRatio="none">
        <defs>
          <linearGradient id="lc-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2dd4bf" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#2dd4bf" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={area} fill="url(#lc-fill)" stroke="none" />
        <path d={line} fill="none" stroke="#2dd4bf" strokeWidth="2.5" />
        {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="3.5" fill="#0b0b13" stroke="#2dd4bf" strokeWidth="2" />)}
        {data.map((d, i) => <text key={d.key} x={pts[i][0]} y={H + 12} textAnchor="middle" className="lc-day">{d.key.slice(5)}</text>)}
      </svg>
    </div>
  );
}

function last14(events, type) {
  const out = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (let i = 13; i >= 0; i--) {
    const start = today.getTime() - i * DAY;
    const key = dayKey(start);
    const value = events.filter((e) => e.type === type && tsOf(e) >= start && tsOf(e) < start + DAY).length;
    out.push({ key, value });
  }
  return out;
}

// Bot-burst visitorIds: >=2 distinct visitorIds with visits inside a +/-15s
// window and zero engagement events anywhere. Shared by Analytics and the
// Notifications panel so bursts are invisible everywhere.
function computeBotIds(events) {
  const vs = events.filter((e) => e.type === "visit" && e.createdAt);
  const engaged = new Set(events.filter((e) => e.type && e.type !== "visit").map((e) => e.visitorId));
  const bots = new Set();
  for (const v of vs) {
    const t = tsOf(v);
    const near = new Set(vs.filter((x) => Math.abs(tsOf(x) - t) <= 15000).map((x) => x.visitorId));
    if (near.size >= 2) near.forEach((id) => { if (!engaged.has(id)) bots.add(id); });
  }
  return bots;
}

function AnalyticsView({ events, videos, logos, cvViews, refreshedAt }) {
  const now = Date.now();
  // Bot bursts (>=2 fresh visitor IDs within 15s, no engagement anywhere) are
  // hidden from every number and from the feed, even before the 30-min sweep
  // deletes them from Firestore. A visitor with ANY engagement is never a bot.
  const botIds = computeBotIds(events);
  const quarantined = quarantinedSessions(events);
  const shown = acceptedEvents(events).filter((e) => !botIds.has(e.visitorId) && !e.ownerDevice);
  const ownEvents = events.filter((e) => e.ownerDevice).sort((a, b) => tsOf(b) - tsOf(a)).slice(0, 12);
  const visits = shown.filter((e) => e.type === "visit");
  const todayKey = dayKey(now);
  const monthKey = todayKey.slice(0, 7);
  const month = visits.filter((e) => dayKey(tsOf(e)).startsWith(monthKey)).length;
  const videoViews = videos.reduce((a, v) => a + (v.views || 0), 0);
  const brandOpens = logos.reduce((a, l) => a + (l.views || 0), 0);
  const online = new Set(shown.filter((e) => now - tsOf(e) < 5 * 60000).map((e) => eventSession(e))).size;
  // Today's numbers live in one place only: the "Today (Cairo time)" panel.
  const todayNums = todayNumbers(events, now);
  const yNums = todayNumbers(events, now - DAY);

  // Where a visit came from: the utm_source on the link he posted, else the
  // referring site, else direct. Totals cover the last 30 days of real visits.
  const sourceOf = (e) => String(e.source || "direct").trim() || "direct";
  const SOURCE_NAMES = { linkedin: "LinkedIn", whatsapp: "WhatsApp", cv: "CV / résumé", x: "X (Twitter)", twitter: "X (Twitter)", instagram: "Instagram", behance: "Behance", email: "Email signature" };
  const sourceLabel = (e) => SOURCE_NAMES[sourceOf(e).toLowerCase()] || sourceOf(e);
  const visitRows = visits.slice().sort((a, b) => tsOf(b) - tsOf(a)).slice(0, 20);
  const sourceMap = {};
  visits.filter((e) => now - tsOf(e) <= 30 * DAY).forEach((e) => {
    const k = sourceOf(e).toLowerCase();
    const s = (sourceMap[k] = sourceMap[k] || { key: k, label: sourceLabel(e), count: 0, last: 0 });
    s.count += 1;
    s.last = Math.max(s.last, tsOf(e));
  });
  const sourceRows = Object.values(sourceMap).sort((a, b) => b.count - a.count);
  const feed = [...shown].sort((a, b) => tsOf(b) - tsOf(a)).slice(0, 25);
  const icon = { visit: "👁", video_play: "▶", brand_open: "🏢", cv_download: "📄", heartbeat: "💓" };
  const text = (e) => {
    if (e.type === "visit") return `Visit on ${e.page || "/"}${e.country ? ` · ${e.country}` : ""}${e.device ? ` · ${e.device}` : ""}${e.source && e.source !== "direct" ? ` · from ${e.source}` : ""}${e.utmCampaign ? ` · ${e.utmCampaign}` : ""}`;
    if (e.type === "video_view") return `Measured view: ${e.title || e.videoId}`;
    if (e.type === "video_open") return `Opened "${e.title || e.videoId}" (not a counted view)`;
    if (e.type === "video_play") return `Played "${e.title || e.videoId}" (${e.category || "?"} ${e.format || ""})`;
    if (e.type === "brand_open") return `Opened brand "${e.name || "?"}"`;
    if (e.type === "cv_download") return "CV downloaded";
    if (e.type === "heartbeat") return "Visitor still browsing";
    if (e.type === "session_end") return `Left after ${Math.round(e.seconds || 0)}s on ${e.page || "/"}`;
    return e.type;
  };

  return (
    <div>
      <div className="view-head"><h3><span className="head-icon"><Icn d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></span>Analytics</h3><span className="muted">Updated {refreshedAt}</span></div>
      <p className="muted">Website traffic overview</p>
      <div className="panel today-panel">
        <h4>Today (Cairo time)</h4>
        <div className="cards">
          <div className="card today-main" style={{ borderColor: "#9900fa" }}><span>Video views today</span><strong style={{ fontSize: 40 }}>{todayNums.views}</strong></div>
          <div className="card"><span>Visits today</span><strong>{todayNums.visits}</strong></div>
          <div className="card"><span>CV downloads today</span><strong>{todayNums.cv}</strong></div>
        </div>
        <p className="muted">Real visitors only (your own visits and bots excluded). Resets at midnight Cairo time.</p>
        <p className="muted">Yesterday: {yNums.visits} visits · {yNums.views} views · {yNums.cv} CV.</p>
      </div>
      <div className="cards">
        <div className="card"><span>Total Visits</span><strong>{visits.length}</strong></div>
        <div className="card"><span>This Month</span><strong>{month}</strong></div>
        <div className="card"><span>CV Downloads</span><strong>{cvViews}</strong></div>
        <div className="card"><span>Video Views</span><strong>{videoViews}</strong></div>
        <div className="card"><span>Brand Opens</span><strong>{brandOpens}</strong></div>
        <div className="card live"><span>Online Now</span><strong>{online}</strong><em>LIVE</em></div>
      </div>

      <div className="panel">
        <h4>Daily visits</h4>
        <LineChart data={last14(shown, "visit")} label="Last 14 days" />
      </div>

      <div className="panel">
        <h4>Traffic by source</h4>
        <p className="muted">Where each visit came from: the tag on the link he posted, or the site that referred it. Untagged links count as direct. Last 30 days.</p>
        {sourceRows.length === 0 && <p className="muted">No visits yet.</p>}
        {sourceRows.map((s) => (
          <div key={s.key} className="top-row">
            <div className="top-info">
              <strong>{s.label}</strong>
              <span className="muted">last visit {relTime(s.last)}</span>
            </div>
            <span className="top-views">{s.count} {s.count === 1 ? "visit" : "visits"}</span>
          </div>
        ))}
      </div>

      <div className="panel">
        <h4>Recent visits</h4>
        {visitRows.length === 0 && <p className="muted">No visits yet.</p>}
        {visitRows.map((e) => (
          <div key={e.id} className="feed-row">
            <span className="feed-icon">👁</span>
            <span className="feed-text">{e.page || "/"}{e.country ? ` · ${e.country}` : ""}{e.device ? ` · ${e.device}` : ""}{e.os ? ` · ${e.os}` : ""} · from {sourceLabel(e)}</span>
            <span className="feed-time">{relTime(tsOf(e))}</span>
          </div>
        ))}
      </div>
      <div className="panel">
        <h4>Traffic review queue ({quarantined.size})</h4>
        <p className="muted">Flagged sessions are retained, excluded from traffic and measured-view totals, and never automatically deleted. Threshold: 6 openings in 10 seconds or 15 in 60 seconds. New views require 5 seconds of active visible playback. Existing counters are unchanged.</p>
        {[...quarantined].map(id => {
          const rows = events.filter(e => eventSession(e) === id);
          const flag = rows.find(e => e.type === "session_quarantine");
          const opens = rows.filter(e => e.type === "video_open");
          return <details key={id}><summary>{flag?.visitorId || rows[0]?.visitorId} · {opens.length} openings · {flag?.reason || "Fast opening burst"} · pending review</summary><p className="muted">Session {id}</p>{opens.map(e => <p key={e.id}>{new Date(tsOf(e)).toLocaleString()} · {e.title || e.videoId}</p>)}</details>;
        })}
        {!quarantined.size && <p className="muted">No flagged sessions.</p>}
      </div>
      <div className="panel">
        <h4>Your own visits (not counted)</h4>
        <p className="muted">Recorded only while "Count my visits" is On in the menu, and always left out of the visitor numbers.</p>
        {ownEvents.length === 0 && <p className="muted">Nothing recorded. Turn on "Count my visits", then open the site in this browser.</p>}
        {ownEvents.map((e) => (
          <div key={e.id} className="feed-row">
            <span className="feed-icon">{icon[e.type] || "•"}</span>
            <span className="feed-text">{text(e)}</span>
            <span className="feed-time">{relTime(tsOf(e))}</span>
          </div>
        ))}
      </div>
      <div className="panel">
        <h4>Recent activity</h4>
        <div className="feed">
          {feed.length === 0 && <p className="muted">No events yet.</p>}
          {feed.map((e) => (
            <div key={e.id} className="feed-row">
              <span className="feed-icon">{icon[e.type] || "•"}</span>
              <span className="feed-text">{text(e)}</span>
              <span className="feed-time">{relTime(tsOf(e))}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function VideoAnalytics({ videos, events, refreshedAt }) {
  const total = videos.length;
  const totalViews = videos.reduce((a, v) => a + (v.views || 0), 0);
  const top = [...videos].sort((a, b) => (b.views || 0) - (a.views || 0));
  const topViews = top[0] ? top[0].views || 0 : 0;
  const cats = new Set(videos.map((v) => v.category)).size;
  const byCat = CATS.map((c) => ({ key: c, value: videos.filter((v) => v.category === c).length }));
  const shorts = videos.filter((v) => v.type === "short").length;
  const longs = videos.filter((v) => v.type !== "short").length;

  const watchEvents = events.filter((e) => e.type === "video_watch");
  const watchByVideo = {};
  watchEvents.forEach((e) => {
    const k = e.videoId || "?";
    const w = (watchByVideo[k] = watchByVideo[k] || { title: e.title || k, n: 0, secs: 0, done: 0, cont: 0 });
    w.n += 1;
    w.secs += e.seconds || 0;
    if (e.completed) w.done += 1;
    if (e.followed) w.cont += 1;
  });
  const watchRows = Object.values(watchByVideo).sort((a, b) => b.n - a.n);
  const sessions = watchEvents
    .slice()
    .sort((a, b) => tsOf(b) - tsOf(a))
    .slice(0, 50);

  return (
    <div>
      <div className="view-head"><h3><span className="head-icon"><Icn d="M3 17l5-5 4 4 6-7 3 3" /></span>Video Performance</h3><span className="muted">Updated {refreshedAt}</span></div>
      <p className="muted">Track your portfolio videos and discover which ones attract the most attention.</p>

      <div className="cards">
        <div className="card"><span>Total Videos</span><strong>{total}</strong></div>
        <div className="card"><span>Total Views</span><strong>{totalViews}</strong></div>
        <div className="card"><span>Top Video Views</span><strong>{topViews}</strong></div>
        <div className="card"><span>Categories</span><strong>{cats}</strong></div>
      </div>

      <div className="panel">
        <h4>Top 5 Videos</h4>
        {top.slice(0, 5).map((v, i) => (
          <div key={v.id} className="top-row">
            <span className="rank">#{i + 1}</span>
            {thumb(v.url) && <img src={thumb(v.url)} onError={thumbFallback} alt="" />}
            <div className="top-info">
              <strong>{v.title || ytId(v.url)}</strong>
              <span className="muted">{v.category} · {v.type}</span>
            </div>
            <span className="top-views">{v.views || 0} views</span>
          </div>
        ))}
      </div>

      <div className="panel">
        <h4>Measured views per day (new tracking)</h4>
        <BarChart data={last14(events, "video_view")} label="Last 14 days" />
      </div>

      <div className="panel">
        <h4>Watch depth per video</h4>
        {watchRows.length === 0 && <p className="muted">No watch data yet.</p>}
        {watchRows.map((w) => (
          <div key={w.title} className="top-row">
            <div className="top-info">
              <strong>{w.title}</strong>
              <span className="muted">{w.n} watches · avg {Math.round(w.secs / w.n)}s</span>
            </div>
            <span className="top-views">{Math.round((w.done / w.n) * 100)}% finished · {Math.round((w.cont / w.n) * 100)}% continued</span>
          </div>
        ))}
      </div>

      <div className="panel">
        <h4>Visitor watch sessions</h4>
        {sessions.length === 0 && <p className="muted">No sessions yet.</p>}
        {sessions.map((e) => (
          <div key={e.id} className="feed-row">
            <span className="feed-icon">{e.completed ? "✅" : "⏱"}</span>
            <span className="feed-text">{e.title || e.videoId} — {e.seconds}s{e.completed ? " (finished)" : ""}{e.followed ? " → kept watching" : ""}</span>
            <span className="feed-time">{relTime(tsOf(e))}</span>
          </div>
        ))}
      </div>

      <div className="panel">
        <h4>Content Distribution</h4>
        <BarChart data={byCat} label="Videos by category" />
        <p className="muted">Short: {shorts} · Long: {longs}</p>
      </div>

      <div className="panel">
        <h4>All videos by views</h4>
        <table className="vtable">
          <thead><tr><th>#</th><th></th><th>Title</th><th>Category</th><th>Format</th><th>Views</th></tr></thead>
          <tbody>
            {top.map((v, i) => (
              <tr key={v.id}>
                <td>{i + 1}</td>
                <td>{thumb(v.url) && <img className="tthumb" src={thumb(v.url)} onError={thumbFallback} alt="" />}</td>
                <td>{v.title || ytId(v.url)}</td>
                <td>{v.category}</td>
                <td>{v.type}</td>
                <td>{v.views || 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function LogosManager({ logos, reload, setMsg, msg }) {
  const [form, setForm] = useState({ name: "", logoUrl: "" });
  const [file, setFile] = useState(null);
  const [newVids, setNewVids] = useState([""]);
  const [busy, setBusy] = useState(false);
  const [editId, setEditId] = useState(null);
  const [editVids, setEditVids] = useState([]);

  async function uploadLogo() {
    if (file) {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("upload_preset", CLOUDINARY_PRESET);
      const r = await fetch(CLOUDINARY_URL, { method: "POST", body: fd });
      const j = await r.json();
      if (!j.secure_url) throw new Error("Logo upload failed");
      return j.secure_url;
    }
    return form.logoUrl.trim();
  }

  async function addCompany(e) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      const logo = await uploadLogo();
      if (!logo) { setMsg("Add a logo file or URL."); setBusy(false); return; }
      const urls = newVids.map((u) => u.trim()).filter((u) => ytId(u));
      const maxOrder = logos.length ? Math.max(...logos.map((l) => l.order ?? 0)) : 0;
      await addDoc(collection(db, "Logos"), {
        name: form.name.trim(), logo, videos: urls, order: maxOrder + 1, views: 0, createdAt: serverTimestamp(),
      });
      setForm({ name: "", logoUrl: "" });
      setFile(null);
      setNewVids([""]);
      setMsg("Company added.");
      reload();
    } catch (err) { setMsg(err.message); }
    setBusy(false);
  }

  async function saveName(l) {
    await updateDoc(doc(db, "Logos", l.id), { name: l.name ?? "" });
    setMsg("Saved.");
  }

  async function remove(l) {
    if (!window.confirm(`Delete "${l.name || "company"}"?`)) return;
    await deleteDoc(doc(db, "Logos", l.id));
    reload();
  }

  async function move(i, dir) {
    const j = i + dir;
    if (j < 0 || j >= logos.length) return;
    const a = logos[i], b = logos[j];
    await updateDoc(doc(db, "Logos", a.id), { order: b.order ?? 0 });
    await updateDoc(doc(db, "Logos", b.id), { order: a.order ?? 0 });
    reload();
  }

  function startEdit(l) {
    setEditId(l.id);
    setEditVids([...(l.videos || [])]);
  }

  async function saveVids(l) {
    const urls = editVids.map((u) => u.trim()).filter((u) => ytId(u));
    await updateDoc(doc(db, "Logos", l.id), { videos: urls });
    setEditId(null);
    setMsg("Videos saved.");
    reload();
  }

  return (
    <div>
      <div className="view-head"><h3>Add company</h3></div>
      <p className="muted">Manage companies, logos and YouTube projects</p>
      <form className="add-form" onSubmit={addCompany}>
        <input placeholder="Company name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files[0] || null)} />
        <input placeholder="…or logo image URL" value={form.logoUrl} onChange={(e) => setForm({ ...form, logoUrl: e.target.value })} />
        {newVids.map((u, i) => (
          <div key={i} className="vid-input-row">
            <input placeholder="YouTube video URL" value={u} onChange={(e) => setNewVids(newVids.map((x, xi) => xi === i ? e.target.value : x))} />
            <button type="button" className="btn" onClick={() => setNewVids(newVids.filter((_, xi) => xi !== i))} disabled={newVids.length === 1}>✕</button>
          </div>
        ))}
        <button type="button" className="btn" onClick={() => setNewVids([...newVids, ""])}>+ Add video</button>
        <button className="btn primary" type="submit" disabled={busy}>{busy ? "Uploading…" : "Add company"}</button>
      </form>
      {msg && <p className="msg">{msg}</p>}

      <div className="view-head"><h3>Companies</h3><span className="muted">{logos.length}</span></div>
      <div className="admin-list">
        {logos.map((l, i) => (
          <div key={l.id} className="admin-block">
            <div className="logo-admin-row">
              <span className="lar-ord">{i + 1}</span>
              <img className="lar-img" src={l.logo} alt="" />
              <input className="lar-name" value={l.name ?? ""} onChange={(e) => reload({ ...l, name: e.target.value })} />
              <span className="lar-stats"><b>{(l.videos || []).length}</b> videos · 👁 <b>{l.views || 0}</b></span>
              <div className="lar-btns">
                <button className="btn" onClick={() => saveName(l)}>Save</button>
                <button className="btn" onClick={() => (editId === l.id ? setEditId(null) : startEdit(l))}>Videos</button>
                <button className="btn" onClick={() => move(i, -1)} disabled={i === 0}>↑</button>
                <button className="btn" onClick={() => move(i, 1)} disabled={i === logos.length - 1}>↓</button>
                <button className="btn danger" onClick={() => remove(l)}>Delete</button>
              </div>
            </div>
            {editId === l.id && (
              <div className="edit-vids">
                {editVids.map((u, vi) => (
                  <div key={vi} className="vid-input-row">
                    {thumb(u) && <img src={thumb(u)} onError={thumbFallback} alt="" />}
                    <input value={u} onChange={(e) => setEditVids(editVids.map((x, xi) => xi === vi ? e.target.value : x))} />
                    <button className="btn" onClick={() => setEditVids(moveIn(editVids, vi, -1))} disabled={vi === 0} aria-label="Move up">↑</button>
                    <button className="btn" onClick={() => setEditVids(moveIn(editVids, vi, 1))} disabled={vi === editVids.length - 1} aria-label="Move down">↓</button>
                    <button className="btn" onClick={() => setEditVids(editVids.filter((_, xi) => xi !== vi))}>✕</button>
                  </div>
                ))}
                <button className="btn" onClick={() => setEditVids([...editVids, ""])}>+ Add video</button>
                <button className="btn primary" onClick={() => saveVids(l)}>Save videos</button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

const isDirectVideoUrl = (u) => /^https?:\/\/.+\.(mp4|webm|mov)(\?.*)?$/i.test(String(u || "").trim());

function VideoManager({ videos, reload, setMsg, msg }) {
  const [cat, setCat] = useState("ai");
  const [fmt, setFmt] = useState("all");
  const [form, setForm] = useState({ url: "", title: "", type: "short", category: "ai", sectors: [] });
  const [tagEditId, setTagEditId] = useState(null);
  const [savingTag, setSavingTag] = useState(false);

  const shown = videos
    .filter((v) => !v.id.startsWith("_") && !v.deleted && v.category === cat && (fmt === "all" || v.type === fmt))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  function toggleFormSector(key) {
    setForm((f) => ({
      ...f,
      sectors: f.sectors.includes(key) ? f.sectors.filter((k) => k !== key) : [...f.sectors, key],
    }));
  }

  async function addVideo(e) {
    e.preventDefault();
    const url = form.url.trim();
    if (!ytId(url) && !isDirectVideoUrl(url)) {
      setMsg("Enter a valid YouTube URL or direct .mp4 video link.");
      return;
    }
    const catDocs = videos.filter((v) => v.category === form.category);
    const minOrder = catDocs.length ? Math.min(...catDocs.map((v) => v.order ?? 0)) : 0;
    await addDoc(collection(db, "videos"), {
      url,
      title: form.title.trim(),
      type: form.type,
      category: form.category,
      ...(form.sectors.length ? { sectors: form.sectors } : {}),
      order: minOrder - 1,
      views: 0,
      createdAt: serverTimestamp(),
    });
    invalidateVideosCache();
    setForm({ url: "", title: "", type: "short", category: form.category, sectors: [] });
    setMsg("Added to library.");
    reload();
  }

  async function saveTitle(v) {
    await updateDoc(doc(db, "videos", v.id), { title: v.title ?? "" });
    invalidateVideosCache();
    setMsg("Saved.");
  }

  async function toggleVideoSector(v, key) {
    if (savingTag) return;
    setSavingTag(true);
    try {
      const cur = Array.isArray(v.sectors) ? v.sectors : [];
      const next = cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key];
      await updateDoc(doc(db, "videos", v.id), { sectors: next });
      invalidateVideosCache();
      reload({ ...v, sectors: next });
      setMsg("Industries updated.");
    } catch (e) {
      setMsg("Could not update industries: " + (e.message || "unknown error"));
    } finally {
      setSavingTag(false);
    }
  }

  async function remove(v) {
    if (!window.confirm(`Delete "${v.title || v.url}"?`)) return;
    await deleteDoc(doc(db, "videos", v.id));
    invalidateVideosCache();
    reload();
  }

  async function move(i, dir) {
    const j = i + dir;
    if (j < 0 || j >= shown.length) return;
    const a = shown[i], b = shown[j];
    const ao = a.order ?? 0, bo = b.order ?? 0;
    await updateDoc(doc(db, "videos", a.id), { order: bo });
    await updateDoc(doc(db, "videos", b.id), { order: ao });
    invalidateVideosCache();
    reload();
  }

  return (
    <div>
      <div className="view-head">
        <h3>Video Manager</h3>
        <span className="muted">Total: {videos.filter((v) => !v.id.startsWith("_") && !v.deleted).length} · On home strip: {videos.filter((v) => v.category === "home" && !v.deleted).length}</span>
      </div>
      <form className="add-form" onSubmit={addVideo}>
        <input placeholder="YouTube URL or .mp4 link" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} required />
        <input placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
          <option value="short">Short</option>
          <option value="long">Long</option>
        </select>
        <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
          {CATS.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <button className="btn primary" type="submit">Add to Library</button>
        <div className="admin-sector-picker">
          <span className="muted">Industries (المجالات):</span>
          {INDUSTRIES.map((ind) => (
            <button
              key={ind.key}
              type="button"
              className={form.sectors.includes(ind.key) ? "sector-chip active" : "sector-chip"}
              onClick={() => toggleFormSector(ind.key)}
            >
              {ind.en} · {ind.ar}
            </button>
          ))}
        </div>
      </form>
      {msg && <p className="msg">{msg}</p>}

      <div className="cat-tabs">
        {CATS.map((c) => (
          <button key={c} className={c === cat ? "tab active" : "tab"} onClick={() => setCat(c)}>
            {c} ({videos.filter((v) => !v.id.startsWith("_") && !v.deleted && v.category === c).length})
          </button>
        ))}
        <select value={fmt} onChange={(e) => setFmt(e.target.value)}>
          <option value="all">All Formats</option>
          <option value="short">Shorts</option>
          <option value="long">Long Videos</option>
        </select>
      </div>

      <div className="admin-list">
        {shown.map((v, i) => {
          const vSectors = Array.isArray(v.sectors) ? v.sectors : [];
          return (
            <div key={v.id} className="admin-row-wrap">
              <div className="admin-row">
                {thumb(v.url) && <img src={thumb(v.url)} onError={thumbFallback} alt="" />}
                <input value={v.title ?? ""} onChange={(e) => reload({ ...v, title: e.target.value })} />
                <span className="muted">👁 {v.views || 0}</span>
                <button className="btn" type="button" onClick={() => setTagEditId(tagEditId === v.id ? null : v.id)}>
                  Tags ({vSectors.length})
                </button>
                <button className="btn" onClick={() => saveTitle(v)}>Save</button>
                <button className="btn" onClick={() => move(i, -1)} disabled={i === 0}>↑</button>
                <button className="btn" onClick={() => move(i, 1)} disabled={i === shown.length - 1}>↓</button>
                <button className="btn danger" onClick={() => remove(v)}>Delete</button>
              </div>
              {tagEditId === v.id && (
                <div className="admin-sector-picker">
                  {INDUSTRIES.map((ind) => (
                    <button
                      key={ind.key}
                      type="button"
                      disabled={savingTag}
                      className={vSectors.includes(ind.key) ? "sector-chip active" : "sector-chip"}
                      onClick={() => toggleVideoSector(v, ind.key)}
                    >
                      {vSectors.includes(ind.key) ? "✓ " : "+ "}{ind.en} · {ind.ar}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const CV_MAX_BYTES = 700 * 1024;

function CvManager({ cv, reload, msg, setMsg }) {
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const stored = !!(cv && cv.fileData);

  async function save(e) {
    e.preventDefault();
    setMsg("");
    if (!file) { setMsg("Choose a PDF file first."); return; }
    const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name || "");
    if (!isPdf) { setMsg("That file is not a PDF. Choose the PDF version of the CV."); return; }
    if (file.size > CV_MAX_BYTES) { setMsg("That PDF is " + Math.round(file.size / 1024) + " KB. Keep it under 700 KB so it opens fast on a phone."); return; }
    setBusy(true);
    try {
      const dataUrl = await new Promise((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(String(r.result || ""));
        r.onerror = () => rej(r.error || new Error("Could not read the file"));
        r.readAsDataURL(file);
      });
      const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
      if (!base64) throw new Error("Could not read the file");
      await setDoc(doc(db, "Cv", CV_DOC), {
        fileData: base64,
        fileName: file.name || "Mohamed_Kbany_CV.pdf",
        fileSize: file.size,
        fileType: "application/pdf",
        updatedAt: serverTimestamp(),
      }, { merge: true });
      setFile(null);
      setMsg("CV saved. The Download CV button on the site serves this file now, with no deploy.");
      reload();
    } catch (err) {
      setMsg("Upload failed: " + (err.message || "could not save"));
    }
    setBusy(false);
  }

  async function removeStored() {
    if (!window.confirm("Remove the stored CV and go back to the original file in the site?")) return;
    setBusy(true);
    setMsg("");
    try {
      await setDoc(doc(db, "Cv", CV_DOC), {
        fileData: deleteField(), fileName: deleteField(), fileSize: deleteField(), fileType: deleteField(), updatedAt: deleteField(),
      }, { merge: true });
      setMsg("Stored CV removed. The site serves the original file again.");
      reload();
    } catch (err) {
      setMsg("Could not remove: " + (err.message || "unknown error"));
    }
    setBusy(false);
  }

  function preview() {
    if (!stored) return;
    const bin = atob(cv.fileData);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([bytes], { type: cv.fileType || "application/pdf" }));
    window.open(url, "_blank", "noopener");
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  return (
    <div>
      <div className="view-head"><h3><span className="head-icon"><Icn d={ICONS.cv} /></span>CV</h3><span className="muted">{stored ? "Stored CV" : "Original file"}</span></div>
      <p className="muted">Pick the PDF on your phone or computer and save it. The Download CV button on the site serves whatever is stored here, with no deploy.</p>
      <div className="panel">
        <h4>{stored ? "Live now" : "Nothing uploaded yet"}</h4>
        {stored ? (
          <p className="muted">
            {cv.fileName || "Mohamed_Kbany_CV.pdf"} · {Math.round((cv.fileSize || 0) / 1024)} KB
            {cv.updatedAt && cv.updatedAt.toDate ? " · updated " + cv.updatedAt.toDate().toLocaleString() : ""}
          </p>
        ) : (
          <p className="muted">The site is serving the original file (mohamed_kbany.pdf) that came with the site.</p>
        )}
        <form className="add-form" onSubmit={save}>
          <label className="btn" style={{ display: "inline-flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
            {file ? "Choose a different PDF" : "Choose PDF"}
            <input type="file" accept="application/pdf,.pdf" onChange={(e) => { setFile(e.target.files[0] || null); setMsg(""); }} style={{ position: "absolute", width: 1, height: 1, opacity: 0, pointerEvents: "none" }} />
          </label>
          <button className="btn primary" type="submit" disabled={busy || !file}>{busy ? "Saving…" : stored ? "Replace CV" : "Upload CV"}</button>
        </form>
        <p className="muted" style={{ margin: "8px 0 0", wordBreak: "break-word" }}>
          {file ? file.name + " · " + Math.round(file.size / 1024) + " KB" : "No file chosen yet."}
        </p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
          <button className="btn" type="button" onClick={preview} disabled={!stored}>Open current CV</button>
          <button className="btn danger" type="button" onClick={removeStored} disabled={!stored || busy}>Remove stored CV</button>
        </div>
        <p className="muted">PDF only, up to 700 KB. The original file stays in the site as the fallback, so removing a stored CV always returns to a working download.</p>
        {msg && <p className="msg">{msg}</p>}
      </div>
    </div>
  );
}

// Ordering: every list that shows videos on the site, the industry buttons, and
// the videos inside each industry. The arrows change a draft; Save writes it.
// What is saved is what a visitor sees, and it survives a reload.
const ORDER_SECTIONS = [
  { key: "home", label: "Home — A Selection of My Work", cat: "home" },
  { key: "ai:short", label: "AI — Short videos", cat: "ai", type: "short" },
  { key: "ai:long", label: "AI — Long videos", cat: "ai", type: "long" },
  { key: "motion", label: "Motion", cat: "motion" },
  { key: "editing", label: "Video Editing", cat: "editing" },
  { key: "tv", label: "TV & Broadcast", cat: "tv" },
];
// The home page keeps this one card first for every visitor, so it is not movable here.
const PINNED_YT = "po4fm-j5pt8";

const orderNum = (v) => (typeof v.order === "number" ? v.order : Number(v.order) || 0);

function sectionList(videos, s) {
  return videos
    .filter((v) => !v.id.startsWith("_") && !v.deleted && v.category === s.cat && (!s.type || (v.type || "short") === s.type))
    .sort((a, b) => orderNum(a) - orderNum(b));
}

function moveIn(list, index, dir) {
  const j = index + dir;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[index], next[j]] = [next[j], next[index]];
  return next;
}

function moveTop(list, index) {
  if (index <= 0 || index >= list.length) return list;
  const next = [...list];
  const [picked] = next.splice(index, 1);
  next.unshift(picked);
  return next;
}

function OrderManager({ videos, reload, setMsg, msg }) {
  const [tab, setTab] = useState("industries");
  const [sect, setSect] = useState("home");
  const [drafts, setDrafts] = useState({});
  const [sectorKey, setSectorKey] = useState(INDUSTRIES[0].key);
  const [sectorDraft, setSectorDraft] = useState(null);
  const [indDraft, setIndDraft] = useState(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQ, setPickerQ] = useState("");
  const [untaggedOnly, setUntaggedOnly] = useState(false);
  const [busy, setBusy] = useState(false);

  const orderDoc = videos.find((v) => v.id === ORDER_DOC_ID) || {};
  const def = ORDER_SECTIONS.find((s) => s.key === sect) || ORDER_SECTIONS[0];
  const full = sectionList(videos, def);
  const pinned = def.key === "home" ? full.find((v) => ytId(v.url) === PINNED_YT) : null;
  const autoList = pinned ? full.filter((v) => v !== pinned) : full;
  const list = drafts[def.key] || autoList;
  const dirty = !!drafts[def.key];
  const sectors = orderDoc.sectors || {};
  const sectorItems = sectorDraft || sectorList(videos, sectorKey, sectors[sectorKey]);
  const industries = indDraft || industryOrder(orderDoc.industries);
  const sectorDirty = !!sectorDraft;
  const indDirty = !!indDraft;
  const sectorObj = (k) => INDUSTRIES.find((x) => x.key === k) || { key: k, en: k, ar: k };
  const sectorName = (k) => { const o = sectorObj(k); return o.en === o.ar ? o.en : `${o.en} · ${o.ar}`; };

  const activeLibrary = videos.filter((v) => !v.id.startsWith("_") && !v.deleted && v.category !== "home");
  const currentIds = new Set(sectorItems.map((v) => v.id));
  const addCandidates = activeLibrary.filter((v) => {
    if (currentIds.has(v.id)) return false;
    if (untaggedOnly && Array.isArray(v.sectors) && v.sectors.length > 0) return false;
    if (!pickerQ.trim()) return true;
    const q = pickerQ.trim().toLowerCase();
    return (v.title || "").toLowerCase().includes(q) || (v.category || "").toLowerCase().includes(q);
  });
  const suggestedOccasions = sectorKey === "occasions"
    ? activeLibrary.filter((v) => !currentIds.has(v.id) && SUGGESTED_OCCASION_RE.test(v.title || ""))
    : [];

  function setList(next) { setDrafts((d) => ({ ...d, [def.key]: next })); setMsg(""); }
  function discardSection() { setDrafts((d) => { const n = { ...d }; delete n[def.key]; return n; }); setMsg(""); }

  async function saveSection() {
    if (busy) return;
    setBusy(true); setMsg("");
    try {
      const values = list.map(orderNum).sort((a, b) => a - b);
      const distinct = new Set(values).size === values.length;
      const targets = distinct ? values : values.map((_, i) => (values[0] || 0) + i);
      const ops = list.map((v, i) => ({ v, order: targets[i] })).filter(({ v, order }) => orderNum(v) !== order);
      if (!ops.length) { setMsg("Nothing to save yet — move a video first."); setBusy(false); return; }
      const batch = writeBatch(db);
      ops.forEach(({ v, order }) => batch.update(doc(db, "videos", v.id), { order }));
      await batch.commit();
      invalidateVideosCache();
      setDrafts({});
      setMsg("Saved. Visitors see this order now.");
      reload();
    } catch (e) { setMsg("Could not save: " + (e.message || "unknown error")); }
    setBusy(false);
  }

  async function saveSector() {
    if (busy) return;
    setBusy(true); setMsg("");
    try {
      const next = { ...sectors, [sectorKey]: sectorItems.map((v) => v.id) };
      await setDoc(doc(db, "videos", ORDER_DOC_ID), { category: "_order", sectors: next }, { merge: true });
      invalidateVideosCache();
      setSectorDraft(null);
      setMsg("Saved. " + sectorName(sectorKey) + " shows this order to visitors now.");
      reload();
    } catch (e) { setMsg("Could not save: " + (e.message || "unknown error")); }
    setBusy(false);
  }

  async function addVideoToSector(v) {
    if (busy) return;
    setBusy(true); setMsg("");
    try {
      const cur = Array.isArray(v.sectors) ? v.sectors : [];
      const nextSectors = cur.includes(sectorKey) ? cur : [...cur, sectorKey];
      const nextIds = [v.id, ...sectorItems.map((x) => x.id).filter((id) => id !== v.id)];
      const batch = writeBatch(db);
      batch.update(doc(db, "videos", v.id), { sectors: nextSectors });
      batch.set(doc(db, "videos", ORDER_DOC_ID), { category: "_order", sectors: { ...sectors, [sectorKey]: nextIds } }, { merge: true });
      await batch.commit();
      invalidateVideosCache();
      setSectorDraft(null);
      setMsg(`Added "${v.title || v.id}" to top of ${sectorName(sectorKey)}.`);
      reload();
    } catch (e) { setMsg("Could not add: " + (e.message || "unknown error")); }
    setBusy(false);
  }

  async function removeVideoFromSector(v) {
    if (busy || String(v.id).startsWith("sector-")) return;
    setBusy(true); setMsg("");
    try {
      const cur = Array.isArray(v.sectors) ? v.sectors : [];
      const nextSectors = cur.filter((k) => k !== sectorKey);
      const nextIds = sectorItems.map((x) => x.id).filter((id) => id !== v.id);
      const batch = writeBatch(db);
      batch.update(doc(db, "videos", v.id), { sectors: nextSectors });
      batch.set(doc(db, "videos", ORDER_DOC_ID), { category: "_order", sectors: { ...sectors, [sectorKey]: nextIds } }, { merge: true });
      await batch.commit();
      invalidateVideosCache();
      setSectorDraft(null);
      setMsg(`Removed "${v.title || v.id}" from ${sectorName(sectorKey)} (video stays in library).`);
      reload();
    } catch (e) { setMsg("Could not remove: " + (e.message || "unknown error")); }
    setBusy(false);
  }

  async function autoAddOccasions() {
    if (busy || !suggestedOccasions.length) return;
    setBusy(true); setMsg("");
    try {
      const batch = writeBatch(db);
      suggestedOccasions.forEach((v) => {
        const cur = Array.isArray(v.sectors) ? v.sectors : [];
        if (!cur.includes("occasions")) {
          batch.update(doc(db, "videos", v.id), { sectors: [...cur, "occasions"] });
        }
      });
      await batch.commit();
      invalidateVideosCache();
      setSectorDraft(null);
      setMsg(`Added ${suggestedOccasions.length} Gulf National Day / Ramadan / Eid videos to Holidays & Events.`);
      reload();
    } catch (e) { setMsg("Could not auto-add: " + (e.message || "unknown error")); }
    setBusy(false);
  }

  async function saveIndustries() {
    if (busy) return;
    setBusy(true); setMsg("");
    try {
      await setDoc(doc(db, "videos", ORDER_DOC_ID), { category: "_order", industries }, { merge: true });
      invalidateVideosCache();
      setIndDraft(null);
      setMsg("Saved. The industry buttons show this order to visitors now.");
      reload();
    } catch (e) { setMsg("Could not save: " + (e.message || "unknown error")); }
    setBusy(false);
  }

  return (
    <div>
      <div className="view-head"><h3><span className="head-icon"><Icn d={ICONS.order} /></span>Order &amp; Industries</h3><span className="muted">Use Top / ↑ / ↓ · Save makes it live</span></div>
      <p className="muted">Arrange industry buttons, pin your strongest work to #1, or add/remove videos inside any industry.</p>
      <div className="cat-tabs">
        <button className={tab === "industries" ? "tab active" : "tab"} onClick={() => { setTab("industries"); setMsg(""); }}>Industries</button>
        <button className={tab === "sections" ? "tab active" : "tab"} onClick={() => { setTab("sections"); setMsg(""); }}>Sections</button>
      </div>

      {tab === "sections" && (
        <div>
          <div className="cat-tabs">
            {ORDER_SECTIONS.map((s) => (
              <button key={s.key} className={s.key === sect ? "tab active" : "tab"} onClick={() => { setSect(s.key); setMsg(""); }}>{s.label} ({sectionList(videos, s).length})</button>
            ))}
          </div>
          {pinned && (
            <div className="order-row">
              {thumb(pinned.url) && <img src={thumb(pinned.url)} onError={thumbFallback} alt="" />}
              <span className="order-num">1</span>
              <span className="order-title">{pinned.title || "Fixed first card"}</span>
              <span className="order-pinned">Fixed first card on home · not movable</span>
            </div>
          )}
          {list.map((v, i) => (
            <div key={v.id} className="order-row">
              {thumb(v.url) && <img src={thumb(v.url)} onError={thumbFallback} alt="" />}
              <span className="order-num">{i + 1}</span>
              <span className="order-title">{v.title || ytId(v.url) || v.id}</span>
              <span className="order-tools">
                <button className="btn" onClick={() => setList(moveTop(list, i))} disabled={i === 0} aria-label="Move to top">Top</button>
                <button className="btn" onClick={() => setList(moveIn(list, i, -1))} disabled={i === 0} aria-label="Move up">↑</button>
                <button className="btn" onClick={() => setList(moveIn(list, i, 1))} disabled={i === list.length - 1} aria-label="Move down">↓</button>
              </span>
            </div>
          ))}
          {list.length === 0 && <p className="muted">No videos in this section yet.</p>}
          <div className="order-actions">
            <button className="btn primary" onClick={saveSection} disabled={busy || !dirty}>{busy ? "Saving…" : "Save order"}</button>
            <button className="btn" onClick={discardSection} disabled={!dirty}>Discard changes</button>
            {msg && <span className="muted">{msg}</span>}
          </div>
        </div>
      )}

      {tab === "industries" && (
        <div>
          <div className="panel">
            <h4>The industry buttons (the “What do you sell?” box)</h4>
            {industries.map((k, i) => (
              <div key={k} className="order-row">
                <span className="order-num">{i + 1}</span>
                <span className="order-title">{sectorName(k)} <span className="muted">· {sectorList(videos, k, sectors[k]).length} videos</span></span>
                <span className="order-tools">
                  <button className="btn" onClick={() => { setIndDraft(moveIn(industries, i, -1)); setMsg(""); }} disabled={i === 0} aria-label="Move up">↑</button>
                  <button className="btn" onClick={() => { setIndDraft(moveIn(industries, i, 1)); setMsg(""); }} disabled={i === industries.length - 1} aria-label="Move down">↓</button>
                  <button className="btn" onClick={() => { setSectorKey(k); setSectorDraft(null); setPickerOpen(false); setMsg(""); }}>Manage Videos</button>
                </span>
              </div>
            ))}
            <div className="order-actions">
              <button className="btn primary" onClick={saveIndustries} disabled={busy || !indDirty}>{busy ? "Saving…" : "Save button order"}</button>
              <button className="btn" onClick={() => { setIndDraft(null); setMsg(""); }} disabled={!indDirty}>Discard changes</button>
            </div>
          </div>

          <div className="panel">
            <h4>Videos inside “{sectorName(sectorKey)}” ({sectorItems.length})</h4>
            <p className="muted">Pin your best work to #1 with “Top”, remove misplaced videos with “✕”, or add existing library videos below.</p>
            <div className="cat-tabs">
              {industries.map((k) => (
                <button key={k} className={k === sectorKey ? "tab active" : "tab"} onClick={() => { setSectorKey(k); setSectorDraft(null); setPickerOpen(false); setMsg(""); }}>{sectorName(k)}</button>
              ))}
            </div>

            <div className="order-actions" style={{ marginBottom: 12 }}>
              <button type="button" className="btn primary" onClick={() => setPickerOpen((o) => !o)}>
                {pickerOpen ? "Hide video picker" : `+ Add existing video to ${sectorObj(sectorKey).en}`}
              </button>
              {suggestedOccasions.length > 0 && (
                <button type="button" className="btn" disabled={busy} onClick={autoAddOccasions}>
                  ✨ Auto-add {suggestedOccasions.length} National Day / Ramadan / Eid videos
                </button>
              )}
              {msg && <span className="muted">{msg}</span>}
            </div>

            {pickerOpen && (
              <div className="admin-add-picker">
                <div className="add-form" style={{ marginBottom: 10 }}>
                  <input
                    placeholder="Search library by title (e.g. Rounaq, Founding, Ramadan, Eid...)"
                    value={pickerQ}
                    onChange={(e) => setPickerQ(e.target.value)}
                  />
                  <button
                    type="button"
                    className={untaggedOnly ? "sector-chip active" : "sector-chip"}
                    onClick={() => setUntaggedOnly((u) => !u)}
                  >
                    {untaggedOnly ? "✓ Untagged only" : "Show untagged only"}
                  </button>
                </div>
                <div className="admin-picker-list">
                  {addCandidates.slice(0, 30).map((v) => (
                    <div key={v.id} className="order-row">
                      {thumb(v.url) && <img src={thumb(v.url)} onError={thumbFallback} alt="" />}
                      <span className="order-title">
                        {v.title || ytId(v.url) || v.id}
                        <span className="muted"> · {v.category}</span>
                      </span>
                      <button type="button" className="btn primary" disabled={busy} onClick={() => addVideoToSector(v)}>+ Add</button>
                    </div>
                  ))}
                  {addCandidates.length === 0 && <p className="muted">No matching videos found.</p>}
                </div>
              </div>
            )}

            {sectorItems.map((v, i) => (
              <div key={v.id} className="order-row">
                {thumb(v.url) && <img src={thumb(v.url)} onError={thumbFallback} alt="" />}
                <span className="order-num">{i + 1}</span>
                <span className="order-title">{v.title || ytId(v.url) || v.id}</span>
                <span className="order-tools">
                  <button className="btn" onClick={() => { setSectorDraft(moveTop(sectorItems, i)); setMsg(""); }} disabled={i === 0} aria-label="Move to top">Top</button>
                  <button className="btn" onClick={() => { setSectorDraft(moveIn(sectorItems, i, -1)); setMsg(""); }} disabled={i === 0} aria-label="Move up">↑</button>
                  <button className="btn" onClick={() => { setSectorDraft(moveIn(sectorItems, i, 1)); setMsg(""); }} disabled={i === sectorItems.length - 1} aria-label="Move down">↓</button>
                  {!String(v.id).startsWith("sector-") && (
                    <button className="btn danger" disabled={busy} onClick={() => removeVideoFromSector(v)} aria-label="Remove from this industry" title="Remove from this industry only">✕</button>
                  )}
                </span>
              </div>
            ))}
            {sectorItems.length === 0 && <p className="muted">No videos in this industry yet — click “+ Add existing video” above or add a new video in Video Manager.</p>}
            <div className="order-actions">
              <button className="btn primary" onClick={saveSector} disabled={busy || !sectorDirty}>{busy ? "Saving…" : "Save industry order"}</button>
              <button className="btn" onClick={() => { setSectorDraft(null); setMsg(""); }} disabled={!sectorDirty}>Discard changes</button>
              {msg && <span className="muted">{msg}</span>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Dashboard({ user }) {
  const [view, setView] = useState("analytics");
  const [videos, setVideos] = useState([]);
  const [logos, setLogos] = useState([]);
  const [events, setEvents] = useState([]);
  const [notifs, setNotifs] = useState([]);
  const [cvViews, setCvViews] = useState(0);
  const [cvDoc, setCvDoc] = useState(null);
  const [msg, setMsg] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);
  const [refreshedAt, setRefreshedAt] = useState("");
  const [loading, setLoading] = useState(true);
  const [soundOn, setSoundOn] = useState(() => {
    try { return localStorage.getItem("mk_admin_sound") !== "0"; } catch (e) { return true; }
  });
  const [ownerTools, setOwnerToolsState] = useState(() => {
    try { return localStorage.getItem("mk_owner_tools") === "1"; } catch (e) { return false; }
  });
  const [ownVisits, setOwnVisitsState] = useState(() => {
    try { return localStorage.getItem("mk_owner_track") === "1"; } catch (e) { return false; }
  });
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  function showToast(msg) {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 7000);
  }
  const soundRef = useRef(soundOn);
  useEffect(() => {
    soundRef.current = soundOn;
    try { localStorage.setItem("mk_admin_sound", soundOn ? "1" : "0"); } catch (e) {}
  }, [soundOn]);

  async function reload(localEdit) {
    if (localEdit) {
      if (localEdit.url !== undefined) setVideos((vs) => vs.map((v) => (v.id === localEdit.id ? localEdit : v)));
      else setLogos((ls) => ls.map((l) => (l.id === localEdit.id ? localEdit : l)));
      return;
    }
    const [v, l, a, n, cv] = await Promise.all([
      getDocs(collection(db, "videos")),
      getDocs(collection(db, "Logos")),
      getDocs(collection(db, "analytics")),
      getDocs(collection(db, "notifications")),
      getDocs(collection(db, "Cv")),
    ]);
    const eventRows = a.docs.map((d) => ({ id: d.id, ...d.data() }));
    setVideos(countedVideos(v.docs.map((d) => ({ id: d.id, ...d.data() })), eventRows));
    setLogos(l.docs.map((d) => ({ id: d.id, ...d.data() })).sort((x, y) => (x.order ?? 0) - (y.order ?? 0)));
    setEvents(a.docs.map((d) => ({ id: d.id, ...d.data() })));
    setNotifs(n.docs.map((d) => ({ id: d.id, ...d.data() })).sort((x, y) => tsOf(y) - tsOf(x)));
    const cvFound = cv.docs.find((d) => d.id === CV_DOC) || cv.docs[0];
    setCvViews(cvFound ? cvFound.data().views || 0 : 0);
    setCvDoc(cvFound ? { id: cvFound.id, ...cvFound.data() } : null);
    setRefreshedAt(new Date().toLocaleTimeString());
    setLoading(false);
  }

  useEffect(() => { reload(); }, []);

  const countsRef = useRef(null);
  const seenIdsRef = useRef(null);
  const pendingVisitsRef = useRef([]);
  const interactedRef = useRef(false);
  useEffect(() => {
    const onGesture = () => { interactedRef.current = true; unlockAudio(); };
    window.addEventListener("pointerdown", onGesture);
    // Engagement events always alert. heartbeat/session_end never make sound.
    // A visit alerts only after a 12s confirmation window, and never when it
    // arrived in a multi-visitor burst within 10s (scanner fan-out pattern -
    // the hourly sweep purges those; no point ringing for them).
    const ALERT_TYPES = { video_view: 1, video_play: 1, video_watch: 1, brand_open: 1, cv_download: 1 };
    const describe = (e) => {
      if (e.type === "visit") return `New visit on ${e.page || "/"}${e.country ? ` · ${e.country}` : ""}`;
      if (e.type === "video_view") return `Measured view: ${e.title || e.videoId}`;
    if (e.type === "video_open") return `Opened "${e.title || e.videoId}" (not a counted view)`;
    if (e.type === "video_play") return `Video played: ${e.title || e.videoId || ""}`;
      if (e.type === "video_watch") return `Watched ${Math.round(e.seconds || 0)}s of ${e.title || "a video"}`;
      if (e.type === "brand_open") return `Brand opened: ${e.name || ""}`;
      if (e.type === "cv_download") return "CV downloaded";
      return `New activity: ${e.type || "event"}`;
    };
    const alertNow = (msg) => {
      if (soundRef.current && interactedRef.current) playDing();
      try { if (navigator.vibrate) navigator.vibrate([250, 120, 250]); } catch (err) {}
      showToast(msg);
    };
    const tick = async () => {
      try {
        const [a, n] = await Promise.all([
          getDocs(collection(db, "analytics")),
          getDocs(collection(db, "notifications")),
        ]);
        const rawRows = a.docs.map((d) => ({ id: d.id, ...d.data() }));
        // Keep the analytics view live too, so today's numbers move with each visit.
        setEvents(rawRows);
        const all = acceptedEvents(rawRows).filter((e) => e.createdAt);
        if (seenIdsRef.current === null) {
          seenIdsRef.current = new Set(all.map((e) => e.id));
          countsRef.current = a.size + n.size;
          return;
        }
        const fresh = all.filter((e) => !seenIdsRef.current.has(e.id));
        fresh.forEach((e) => seenIdsRef.current.add(e.id));
        const now = Date.now();
        const visitsNow = all.filter((e) => e.type === "visit");
        const isBurst = (e) => {
          const t = (e.createdAt.seconds || 0) * 1000;
          const near = new Set(
            visitsNow
              .filter((v) => Math.abs((v.createdAt.seconds || 0) * 1000 - t) <= 15000)
              .map((v) => v.visitorId)
          );
          return near.size >= 2;
        };
        let alerted = false;
        for (const e of fresh) {
          if (ALERT_TYPES[e.type]) { alertNow(describe(e)); alerted = true; }
          else if (e.type === "visit") pendingVisitsRef.current.push({ e, seenAt: now });
        }
        const stillPending = [];
        for (const p of pendingVisitsRef.current) {
          if (now - p.seenAt < 15000) { stillPending.push(p); continue; }
          // Re-read the event from the latest fetch: geo is merged in a moment
          // after the visit write, so the fresh copy may carry the country.
          const latest = all.find((x) => x.id === p.e.id) || p.e;
          if (!isBurst(latest)) { alertNow(describe(latest)); alerted = true; }
        }
        pendingVisitsRef.current = stillPending;
        if (fresh.length || alerted || a.size + n.size !== countsRef.current) {
          countsRef.current = a.size + n.size;
          reload();
        }
      } catch (e) {}
    };
    // Catch up instantly when the app comes back to the foreground, so no visit
    // that landed while the app was backgrounded waits for the next 15s tick.
    const onVis = () => { if (document.visibilityState === "visible") tick(); };
    document.addEventListener("visibilitychange", onVis);
    const iv = setInterval(tick, 15000);
    return () => { clearInterval(iv); window.removeEventListener("pointerdown", onGesture); document.removeEventListener("visibilitychange", onVis); };
  }, []);

  async function markAllRead() {
    await Promise.all(visibleNotifs.filter((n) => !n.read).map((n) => updateDoc(doc(db, "notifications", n.id), { read: true })));
    reload();
  }

  // Hide burst-bot notification entries exactly like Analytics hides their events.
  const botIds = computeBotIds(events);
  const quarantined = quarantinedSessions(events);
  const visibleNotifs = notifs.filter((n) => !quarantined.has(eventSession(n)) && (!n.visitorId || !botIds.has(n.visitorId)));
  const unread = visibleNotifs.filter((n) => !n.read).length;
  const MENU = [
    ["analytics", "Analytics"],
    ["logos", "Logos"],
    ["videos", "Video Manager"],
    ["order", "Order"],
    ["vanalytics", "Video Analytics"],
    ["cv", "CV"],
  ];

  return (
    <div className="dash">
      <div className="admin-mobile-bell"><OwnerBellView items={visibleNotifs} onRead={rows => Promise.all(rows.filter(n => !n.read).map(n => updateDoc(doc(db, "notifications", n.id), { read: true }))).then(() => reload())} soundOn={soundOn} onSound={() => { setSoundOn(!soundOn); if (!soundOn) setTimeout(playDing, 50); }} /></div>
      {toast && (
        <div style={{ position: "fixed", top: 14, left: "50%", transform: "translateX(-50%)", zIndex: 9999, background: "linear-gradient(135deg,#7c3aed,#a855f7)", color: "#fff", padding: "12px 22px", borderRadius: 14, fontWeight: 700, fontSize: 15, boxShadow: "0 8px 30px rgba(0,0,0,.45)", cursor: "pointer", maxWidth: "92vw", textAlign: "center" }} onClick={() => setToast(null)}>
          {"\u{1F514} "}{toast}
        </div>
      )}
      <aside className="side">
        <h2>Kbany Dashboard</h2>
        <p className="muted side-label">MAIN MENU</p>
        {MENU.map(([k, label]) => (
          <button key={k} className={view === k ? "side-btn active" : "side-btn"} onClick={() => setView(k)}><Icn d={ICONS[k]} />{label}</button>
        ))}
        <a className="side-btn" href="https://mohamedkbany.vercel.app/?from=admin"><Icn d={ICONS.home} />Back to home</a>
        <div className="side-bottom">
          <button className="side-btn notif-btn" onClick={() => setNotifOpen(!notifOpen)}>
            <span className="bell-wrap"><Icn d={ICONS.bell} />{unread > 0 && <span className="badge-dot">{unread > 9 ? "9+" : unread}</span>}</span>Notifications
          </button>
          <button className="side-btn" onClick={() => { setSoundOn(!soundOn); if (!soundOn) setTimeout(playDing, 50); }}>
            <Icn d={ICONS.sound} />Sound: {soundOn ? "On" : "Off"}
          </button>
          <button className="side-btn" onClick={() => { const v = !ownerTools; setOwnerToolsState(v); setOwnerToolsEnabled(v); }}>
            <Icn d={ICONS.tools} />Owner tools: {ownerTools ? "On" : "Off"}
          </button>
          <button className="side-btn" onClick={() => { const v = !ownVisits; setOwnVisitsState(v); setOwnVisitsEnabled(v); }}>
            <Icn d={ICONS.eye} />Count my visits: {ownVisits ? "On" : "Off"}
          </button>
          <button className="side-btn" onClick={() => reload()}><Icn d={ICONS.refresh} />Refresh</button>
          <button className="side-btn logout-btn" onClick={() => signOut(auth)}><Icn d={ICONS.logout} />Logout</button>
        </div>
      </aside>
      <main className="dash-main">
        {notifOpen && (
          <div className="panel notif-panel">
            <div className="view-head"><h4>Notifications</h4>{unread > 0 && <button className="btn" onClick={markAllRead}>Mark all read</button>}</div>
            {visibleNotifs.length === 0 && <p className="muted">No notifications yet.</p>}
            {visibleNotifs.slice(0, 30).map((n) => (
              <div key={n.id} className={n.read ? "feed-row read" : "feed-row"}>
                <span className="feed-icon">{n.icon || "🔔"}</span>
                <span className="feed-text">{n.message || n.title}</span>
                <span className="feed-time">{relTime(tsOf(n))}</span>
              </div>
            ))}
          </div>
        )}
        {loading ? <p>Loading…</p> : (
          <>
            {view === "analytics" && <AnalyticsView events={events} videos={videos} logos={logos} cvViews={cvViews} refreshedAt={refreshedAt} />}
            {view === "vanalytics" && <VideoAnalytics videos={videos} events={acceptedEvents(events)} refreshedAt={refreshedAt} />}
            {view === "logos" && <LogosManager logos={logos} reload={reload} setMsg={setMsg} msg={msg} />}
            {view === "videos" && <VideoManager videos={videos} reload={reload} setMsg={setMsg} msg={msg} />}
            {view === "order" && <OrderManager videos={videos} reload={reload} setMsg={setMsg} msg={msg} />}
            {view === "cv" && <CvManager cv={cvDoc} reload={reload} msg={msg} setMsg={setMsg} />}
          </>
        )}
      </main>
    </div>
  );
}

export default function Admin() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [msg, setMsg] = useState("");

  useEffect(() => { consumeGoogleRedirect(setMsg); }, []);
  useEffect(() => onAuthStateChanged(auth, (u) => {
    if (u && u.email === ADMIN_EMAIL) setTrackingOptOut(true);
    setUser(u); setChecking(false);
  }), []);

  if (checking) return <div className="admin"><p>Loading…</p></div>;

  if (!user) {
    return (
      <div className="admin login">
        <h3>Admin</h3>
        <button className="btn primary" onClick={async () => {
          setMsg("");
          if (/WhatsApp|Instagram|FBAN|FBAV|FB_IAB|LinkedInApp|Telegram|TikTok|Snapchat/i.test(navigator.userAgent)) {
            manualGoogleRedirect();
            return;
          }
          try {
            await signInWithPopup(auth, googleProvider);
          } catch (e) {
            if (["auth/popup-blocked", "auth/operation-not-supported-in-this-environment", "auth/web-storage-unsupported", "auth/internal-error", "auth/network-request-failed", "auth/missing-initial-state"].includes(e.code)) {
              manualGoogleRedirect();
            } else if (e.code !== "auth/popup-closed-by-user" && e.code !== "auth/cancelled-popup-request") {
              setMsg(friendlyAuthError(e));
            }
          }
        }}>
          Sign in with Google
        </button>
        {msg && <p className="error">{msg}</p>}
      </div>
    );
  }

  if (user.email !== ADMIN_EMAIL) {
    return (
      <div className="admin login">
        <p>Signed in as {user.email}. This account is not authorized.</p>
        <button className="btn" onClick={() => signOut(auth)}>Sign out</button>
      </div>
    );
  }

  return <Dashboard user={user} />;
}

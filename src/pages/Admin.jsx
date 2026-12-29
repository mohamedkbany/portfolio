import { acceptedEvents, countedVideos, eventSession, quarantinedSessions } from "../traffic-policy";
import { OwnerBellView } from "../OwnerNotifications";
import { useEffect, useRef, useState } from "react";
import { db, auth, googleProvider, ADMIN_EMAIL, CV_DOC } from "../firebase";
import { signInWithPopup, signInWithCredential, GoogleAuthProvider, signOut, onAuthStateChanged } from "firebase/auth";
import {
  collection, getDocs, addDoc, updateDoc, deleteDoc, doc, setDoc, serverTimestamp, query, orderBy, limit, where,
} from "firebase/firestore";
import { thumb, ytId, thumbFallback } from "../youtube";
import { setTrackingOptOut, setOwnVisitsEnabled, resolveGeo } from "../analytics";
import { SITE_CONFIG_DOC_ID } from "../sectors";
import { setOwnerToolsEnabled } from "../ownerTools";
import { computeBotIds, relTime, tsOf } from "../adminAnalytics";
import { showOsNotification } from "../pushNotify";
import LeadsAnalyticsView from "../admin/LeadsAnalyticsView";
import LibraryOrderView from "../admin/LibraryOrderView";
import SettingsView from "../admin/SettingsView";

function getAudioCtx() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    const ctx = playDing.ctx || (playDing.ctx = new Ctx());
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  } catch { return null; }
}

function unlockAudio() {
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    g.gain.value = 0.0001;
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + 0.03);
  } catch {}
}

function playDing() {
  try {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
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
  } catch {}
}

const CLOUDINARY_URL = "https://api.cloudinary.com/v1_1/vgnnxs1g/image/upload";
const CLOUDINARY_PRESET = "kbany_uploads";
const OAUTH_CLIENT_ID = "341838685083-r2tvhqlr82mqnhtlqg0a5tr2apgv2nlf.apps.googleusercontent.com";

function manualGoogleRedirect() {
  const state = Math.random().toString(36).slice(2) + Date.now().toString(36);
  const nonce = Math.random().toString(36).slice(2);
  try {
    localStorage.setItem("mk_oauth_state", state);
    localStorage.setItem("mk_oauth_nonce", nonce);
  } catch {}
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
  } catch {}
  history.replaceState(null, "", location.pathname);
  if (!idToken) return;
  if (savedState && state !== savedState) { setMsg("Sign-in could not be verified. Please try again."); return; }
  try {
    const payload = JSON.parse(atob(idToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    if (savedNonce && payload.nonce !== savedNonce) { setMsg("Sign-in could not be verified. Please try again."); return; }
  } catch { setMsg("Sign-in could not be verified. Please try again."); return; }
  signInWithCredential(auth, GoogleAuthProvider.credential(idToken)).catch((e) => setMsg(friendlyAuthError(e)));
}

function friendlyAuthError(e) {
  if (e && (e.code === "auth/missing-initial-state" || (e.message || "").includes("missing initial state"))) {
    return "Sign-in was interrupted by this browser. Please open this page in Chrome and sign in again.";
  }
  return (e && e.message) || "Sign-in failed. Please try again.";
}

function moveIn(list, index, dir) {
  const j = index + dir;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[index], next[j]] = [next[j], next[index]];
  return next;
}

function Icn({ d }) {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

const ICONS = {
  leads: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  library: "M3 5h13v14H3zM16 10l5-3v10l-5-3",
  logos: "M4 5h16v12H4zM4 13l4-4 5 5 3-3 4 4",
  settings: "M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09a1.65 1.65 0 00-1-1.51 1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09a1.65 1.65 0 001.51-1 1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z",
  home: "M3 11l9-8 9 8M5 10v10h14V10",
  bell: "M18 8a6 6 0 10-12 0c0 7-3 8-3 8h18s-3-1-3-8M10 21a2 2 0 004 0",
  refresh: "M21 12a9 9 0 11-2.6-6.4M21 4v5h-5",
  sound: "M11 5L6 9H3v6h3l5 4zM15 9a4 4 0 010 6M18 6a8 8 0 010 12",
  logout: "M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9",
  tools: "M14 6l4 4-9 9H5v-4zM13 3l8 8",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6",
};

function LogosManager({ logos, reload, setMsg, msg, ar }) {
  const t = (en, arabic) => (ar ? arabic : en);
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
      if (!logo) { setMsg(t("Add a logo file or URL.", "أضف صورة لوجو أو رابطها.")); setBusy(false); return; }
      const urls = newVids.map((u) => u.trim()).filter((u) => ytId(u));
      const maxOrder = logos.length ? Math.max(...logos.map((l) => l.order ?? 0)) : 0;
      await addDoc(collection(db, "Logos"), {
        name: form.name.trim(), logo, videos: urls, order: maxOrder + 1, views: 0, createdAt: serverTimestamp(),
      });
      setForm({ name: "", logoUrl: "" });
      setFile(null);
      setNewVids([""]);
      setMsg(t("Brand added ✓", "تمت إضافة البراند ✓"));
      reload();
    } catch (err) { setMsg(err.message); }
    setBusy(false);
  }

  async function saveName(l) {
    await updateDoc(doc(db, "Logos", l.id), { name: l.name ?? "" });
    setMsg(t("Saved ✓", "تم الحفظ ✓"));
  }

  async function remove(l) {
    if (!window.confirm(t(`Delete "${l.name || "brand"}"?`, `حذف براند "${l.name || ""}"؟`))) return;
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
    setMsg(t("Brand videos saved ✓", "تم حفظ فيديوهات البراند ✓"));
    reload();
  }

  return (
    <div>
      <div className="view-head">
        <h3>🏢 {t("Brands & Logos", "البراندات واللوجوهات")}</h3>
        <span className="muted">{logos.length}</span>
      </div>
      <form className="panel add-form" onSubmit={addCompany}>
        <input placeholder={t("Brand name", "اسم البراند")} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files[0] || null)} />
        <input placeholder={t("…or logo image URL", "أو رابط صورة اللوجو")} value={form.logoUrl} onChange={(e) => setForm({ ...form, logoUrl: e.target.value })} />
        {newVids.map((u, i) => (
          <div key={i} className="vid-input-row">
            <input placeholder={t("YouTube video URL", "رابط فيديو يوتيوب")} value={u} onChange={(e) => setNewVids(newVids.map((x, xi) => (xi === i ? e.target.value : x)))} />
            <button type="button" className="btn" onClick={() => setNewVids(newVids.filter((_, xi) => xi !== i))} disabled={newVids.length === 1}>✕</button>
          </div>
        ))}
        <button type="button" className="btn" onClick={() => setNewVids([...newVids, ""])}>+ {t("Add video", "إضافة فيديو")}</button>
        <button className="btn primary" type="submit" disabled={busy}>{busy ? t("Uploading...", "جارٍ الرفع...") : t("Add Brand", "إضافة براند")}</button>
      </form>
      {msg && <p className="msg">{msg}</p>}

      <div className="admin-list">
        {logos.map((l, i) => (
          <div key={l.id} className="admin-block">
            <div className="logo-admin-row">
              <span className="lar-ord">{i + 1}</span>
              <img className="lar-img" src={l.logo} alt="" />
              <input className="lar-name" value={l.name ?? ""} onChange={(e) => reload({ ...l, name: e.target.value })} />
              <span className="lar-stats"><b>{(l.videos || []).length}</b> {t("videos", "فيديو")} · 👁 <b>{l.views || 0}</b></span>
              <div className="lar-btns">
                <button className="btn" onClick={() => saveName(l)}>{t("Save", "حفظ")}</button>
                <button className="btn" onClick={() => (editId === l.id ? setEditId(null) : startEdit(l))}>{t("Videos", "الفيديوهات")}</button>
                <button className="btn" onClick={() => move(i, -1)} disabled={i === 0}>↑</button>
                <button className="btn" onClick={() => move(i, 1)} disabled={i === logos.length - 1}>↓</button>
                <button className="btn danger" onClick={() => remove(l)}>{t("Delete", "حذف")}</button>
              </div>
            </div>
            {editId === l.id && (
              <div className="edit-vids">
                {editVids.map((u, vi) => (
                  <div key={vi} className="vid-input-row">
                    {thumb(u) && <img src={thumb(u)} onError={thumbFallback} alt="" />}
                    <input value={u} onChange={(e) => setEditVids(editVids.map((x, xi) => (xi === vi ? e.target.value : x)))} />
                    <button className="btn" onClick={() => setEditVids(moveIn(editVids, vi, -1))} disabled={vi === 0}>↑</button>
                    <button className="btn" onClick={() => setEditVids(moveIn(editVids, vi, 1))} disabled={vi === editVids.length - 1}>↓</button>
                    <button className="btn" onClick={() => setEditVids(editVids.filter((_, xi) => xi !== vi))}>✕</button>
                  </div>
                ))}
                <button className="btn" onClick={() => setEditVids([...editVids, ""])}>+ {t("Add video", "إضافة فيديو")}</button>
                <button className="btn primary" onClick={() => saveVids(l)}>{t("Save videos", "حفظ الفيديوهات")}</button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// Optimized bounded queries (single-field index, cuts Firestore reads by >90%).
// When sinceMs is given we only read what arrived after it, so the 25s poll costs a
// handful of reads instead of 800 + 120 every time (that poll alone used to burn the
// whole free daily quota in about 20 minutes while the dashboard sat open).
function fetchRecentAnalytics(sinceMs) {
  const base = collection(db, "analytics");
  const q = sinceMs
    ? query(base, where("createdAt", ">", new Date(sinceMs)), orderBy("createdAt", "desc"), limit(80))
    : query(base, orderBy("createdAt", "desc"), limit(800));
  return getDocs(q);
}
function fetchRecentNotifications(sinceMs) {
  const base = collection(db, "notifications");
  const q = sinceMs
    ? query(base, where("createdAt", ">", new Date(sinceMs)), orderBy("createdAt", "desc"), limit(40))
    : query(base, orderBy("createdAt", "desc"), limit(120));
  return getDocs(q);
}

function Dashboard() {
  const [ar, setAr] = useState(() => {
    try { return localStorage.getItem("mk_admin_lang") !== "en"; } catch { return true; }
  });
  const t = (en, arabic) => (ar ? arabic : en);

  const [view, setView] = useState("leads");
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
    try { return localStorage.getItem("mk_admin_sound") !== "0"; } catch { return true; }
  });
  const [ownerTools, setOwnerToolsState] = useState(() => {
    try { return localStorage.getItem("mk_owner_tools") === "1"; } catch { return false; }
  });
  const [ownVisits, setOwnVisitsState] = useState(() => {
    try { return localStorage.getItem("mk_owner_track") === "1"; } catch { return false; }
  });
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  useEffect(() => {
    document.documentElement.lang = ar ? "ar" : "en";
    document.documentElement.dir = ar ? "rtl" : "ltr";
    try { localStorage.setItem("mk_admin_lang", ar ? "ar" : "en"); } catch {}
  }, [ar]);

  function showToast(text) {
    setToast(text);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 7000);
  }

  const soundRef = useRef(soundOn);
  useEffect(() => {
    soundRef.current = soundOn;
    try { localStorage.setItem("mk_admin_sound", soundOn ? "1" : "0"); } catch {}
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
      fetchRecentAnalytics(),
      fetchRecentNotifications(),
      getDocs(collection(db, "Cv")),
    ]);
    const eventRows = a.docs.map((d) => ({ id: d.id, ...d.data() }));
    setVideos(countedVideos(v.docs.map((d) => ({ id: d.id, ...d.data() })), eventRows));
    setLogos(l.docs.map((d) => ({ id: d.id, ...d.data() })).sort((x, y) => (x.order ?? 0) - (y.order ?? 0)));
    setEvents(eventRows);
    setNotifs(n.docs.map((d) => ({ id: d.id, ...d.data() })).sort((x, y) => tsOf(y) - tsOf(x)));
    const cvFound = cv.docs.find((d) => d.id === CV_DOC) || cv.docs[0];
    setCvViews(cvFound ? cvFound.data().views || 0 : 0);
    setCvDoc(cvFound ? { id: cvFound.id, ...cvFound.data() } : null);
    setRefreshedAt(new Date().toLocaleTimeString());
    setLoading(false);
  }

  useEffect(() => { reload(); }, []);

  // Keep one Firestore document holding the whole library, so the public site can read
  // it in a single read instead of pulling 217 docs per visitor. Written here because
  // every admin edit ends in reload(), and debounced so a burst of edits writes once.
  const snapTimer = useRef(null);
  const snapRef = useRef("");
  useEffect(() => {
    const lib = videos.filter((v) => v.id !== "_snapshot");
    if (!lib.length) return;
    const payload = JSON.stringify(lib);
    if (payload === snapRef.current) return;
    if (snapTimer.current) clearTimeout(snapTimer.current);
    snapTimer.current = setTimeout(() => {
      snapRef.current = payload;
      setDoc(doc(db, "videos", "_snapshot"), { payload, at: Date.now(), count: lib.length }).catch(() => {});
    }, 2500);
    return () => { if (snapTimer.current) clearTimeout(snapTimer.current); };
  }, [videos]);

  // Automatically record the owner's current network IP whenever he opens Admin on PC or phone,
  // so his visits (even in Incognito or WhatsApp browser) and any agent running on his PC are never counted.
  const ipSyncedRef = useRef(false);
  useEffect(() => {
    if (loading || ipSyncedRef.current) return;
    ipSyncedRef.current = true;
    const cfg = videos.find((v) => v.id === SITE_CONFIG_DOC_ID) || {};
    if (cfg.excludeOwnerIps === false) return;
    resolveGeo()
      .then((geo) => {
        if (!geo || !geo.ip) return;
        const prev = Array.isArray(cfg.ownerIps) ? cfg.ownerIps : [];
        if (prev[0] === geo.ip) return;
        const next = [geo.ip, ...prev.filter((x) => x !== geo.ip)].slice(0, 6);
        return setDoc(
          doc(db, "videos", SITE_CONFIG_DOC_ID),
          { category: "_config", ownerIps: next, excludeOwnerIps: true },
          { merge: true }
        );
      })
      .catch(() => {});
  }, [loading, videos]);

  const seenIdsRef = useRef(null);
  const lastSeenRef = useRef(0);
  const interactedRef = useRef(false);
  useEffect(() => {
    const onGesture = () => { interactedRef.current = true; unlockAudio(); };
    window.addEventListener("pointerdown", onGesture);
    const HIGH_INTENT = {
      brief_submitted: 1,
      whatsapp_click: 1,
      package_click: 1,
      cv_download: 1,
      video_view: 1,
      brand_open: 1,
    };
    const describe = (e) => {
      if (e.type === "brief_submitted") return `🔥 بريف جديد: ${e.industryLabel || e.industry} · ${e.serviceLabel || e.service}`;
      if (e.type === "whatsapp_click") return `💬 نقرة واتساب: ${e.title || e.label || e.sector || e.source}`;
      if (e.type === "package_click") return `📦 مهتم بباقة: ${e.title || e.packageKey}`;
      if (e.type === "visit" && (e.clientTag || e.utmCampaign)) return `🎯 العميل ${e.clientTag || e.utmCampaign} فتح الرابط!`;
      if (e.type === "visit") return `👁 زيارة جديدة${e.country ? ` · ${e.country}` : ""} (${e.page || "/"})`;
      if (e.type === "video_view") return `▶ مشاهدة فيديو: ${e.title || e.videoId}`;
      if (e.type === "brand_open") return `🏢 فتح براند: ${e.name || ""}`;
      if (e.type === "cv_download") return `📄 تحميل السيرة الذاتية CV`;
      return "";
    };
    const tick = async () => {
      try {
        const since = lastSeenRef.current;
        const [a, n] = await Promise.all([fetchRecentAnalytics(since), fetchRecentNotifications(since)]);
        const rawRows = a.docs.map((d) => ({ id: d.id, ...d.data() }));
        const notifRows = n.docs.map((d) => ({ id: d.id, ...d.data() }));
        if (since) {
          setEvents((prev) => {
            const seen = new Set(prev.map((r) => r.id));
            return [...rawRows.filter((r) => !seen.has(r.id)), ...prev].slice(0, 800);
          });
          setNotifs((prev) => {
            const seen = new Set(prev.map((r) => r.id));
            return [...notifRows.filter((r) => !seen.has(r.id)), ...prev]
              .sort((x, y) => tsOf(y) - tsOf(x))
              .slice(0, 120);
          });
        } else {
          setEvents(rawRows);
          setNotifs(notifRows.sort((x, y) => tsOf(y) - tsOf(x)));
        }
        const newest = rawRows.reduce((m, r) => Math.max(m, tsOf(r)), 0);
        if (newest > lastSeenRef.current) lastSeenRef.current = newest;
        setRefreshedAt(new Date().toLocaleTimeString());

        const botIdsNow = computeBotIds(rawRows);
        const all = acceptedEvents(rawRows).filter((e) => e.createdAt && !e.ownerDevice && !botIdsNow.has(e.visitorId));
        if (seenIdsRef.current === null) {
          seenIdsRef.current = new Set(all.map((e) => e.id));
          return;
        }
        const fresh = all.filter((e) => !seenIdsRef.current.has(e.id));
        fresh.forEach((e) => seenIdsRef.current.add(e.id));
        for (const e of fresh) {
          if (HIGH_INTENT[e.type] || e.type === "visit") {
            const label = describe(e);
            if (label) {
              if (soundRef.current && interactedRef.current) playDing();
              try { if (navigator.vibrate) navigator.vibrate([250, 120, 250]); } catch {}
              showToast(label);
              showOsNotification("بورتفوليو محمد قباني", label);
            }
          }
        }
      } catch {}
    };
    const onVis = () => { if (document.visibilityState === "visible") tick(); };
    document.addEventListener("visibilitychange", onVis);
    const iv = setInterval(tick, 25000);
    return () => { clearInterval(iv); window.removeEventListener("pointerdown", onGesture); document.removeEventListener("visibilitychange", onVis); };
  }, []);

  const botIds = computeBotIds(events);
  const quarantined = quarantinedSessions(events);
  const visibleNotifs = notifs.filter((n) => !quarantined.has(eventSession(n)) && (!n.visitorId || !botIds.has(n.visitorId)));
  const unread = visibleNotifs.filter((n) => !n.read).length;

  async function markAllRead() {
    await Promise.all(visibleNotifs.filter((n) => !n.read).map((n) => updateDoc(doc(db, "notifications", n.id), { read: true })));
    reload();
  }

  const MENU = [
    ["leads", t("Leads & Analytics", "العملاء والتحليلات")],
    ["library", t("Library & Order", "المكتبة والترتيب")],
    ["logos", t("Brands", "البراندات")],
    ["settings", t("Settings & CV", "الإعدادات و CV")],
  ];

  return (
    <div className="dash" dir={ar ? "rtl" : "ltr"}>
      <div className="admin-mobile-bell">
        <OwnerBellView
          items={visibleNotifs}
          onRead={(rows) => Promise.all(rows.filter((n) => !n.read).map((n) => updateDoc(doc(db, "notifications", n.id), { read: true }))).then(() => reload())}
          soundOn={soundOn}
          onSound={() => { setSoundOn(!soundOn); if (!soundOn) setTimeout(playDing, 50); }}
        />
      </div>

      {toast && (
        <div
          style={{ position: "fixed", top: 14, left: "50%", transform: "translateX(-50%)", zIndex: 9999, background: "linear-gradient(135deg,#7c3aed,#d42b94)", color: "#fff", padding: "12px 22px", borderRadius: 14, fontWeight: 700, fontSize: 15, boxShadow: "0 8px 30px rgba(0,0,0,.45)", cursor: "pointer", maxWidth: "92vw", textAlign: "center" }}
          onClick={() => setToast(null)}
        >
          {toast}
        </div>
      )}

      <aside className="side">
        <div className="side-brand-row">
          <h2>{ar ? "لوحة قباني" : "Kbany Admin"}</h2>
          <button type="button" className="btn lang-mini" onClick={() => setAr((v) => !v)}>
            {ar ? "EN" : "عربي"}
          </button>
        </div>
        <p className="muted side-label">{t("MAIN MENU", "القائمة الرئيسية")}</p>
        {MENU.map(([k, label]) => (
          <button key={k} className={view === k ? "side-btn active" : "side-btn"} onClick={() => { setView(k); setMsg(""); }}>
            <Icn d={ICONS[k]} />
            {label}
          </button>
        ))}
        <a className="side-btn" href="https://mohamedkbany.vercel.app/ar?from=admin">
          <Icn d={ICONS.home} />
          {t("Open Live Site", "فتح الموقع")}
        </a>

        <div className="side-bottom">
          <button className="side-btn notif-btn" onClick={() => setNotifOpen(!notifOpen)}>
            <span className="bell-wrap">
              <Icn d={ICONS.bell} />
              {unread > 0 && <span className="badge-dot">{unread > 9 ? "9+" : unread}</span>}
            </span>
            {t("Alerts", "التنبيهات")}
          </button>
          <button className="side-btn" onClick={() => { setSoundOn(!soundOn); if (!soundOn) setTimeout(playDing, 50); }}>
            <Icn d={ICONS.sound} />
            {t("Sound:", "الصوت:")} {soundOn ? t("On", "شغال") : t("Off", "صامت")}
          </button>
          <button className="side-btn" onClick={() => { const v = !ownerTools; setOwnerToolsState(v); setOwnerToolsEnabled(v); }}>
            <Icn d={ICONS.tools} />
            {t("Site tools:", "أدوات الموقع:")} {ownerTools ? t("On", "مفعّل") : t("Off", "مغلق")}
          </button>
          <button className="side-btn" onClick={() => { const v = !ownVisits; setOwnVisitsState(v); setOwnVisitsEnabled(v); }}>
            <Icn d={ICONS.eye} />
            {t("Track me:", "تتبع زيارتي:")} {ownVisits ? t("On", "نعم") : t("Off", "لا")}
          </button>
          <button className="side-btn" onClick={() => reload()}>
            <Icn d={ICONS.refresh} />
            {t("Refresh", "تحديث")}
          </button>
          <button className="side-btn logout-btn" onClick={() => signOut(auth)}>
            <Icn d={ICONS.logout} />
            {t("Logout", "خروج")}
          </button>
        </div>
      </aside>

      <main className="dash-main">
        {notifOpen && (
          <div className="panel notif-panel">
            <div className="view-head">
              <h4>🔔 {t("Recent Alerts", "آخر التنبيهات")}</h4>
              {unread > 0 && <button className="btn" onClick={markAllRead}>{t("Mark all read", "تحديد الكل كمقروء")}</button>}
            </div>
            {visibleNotifs.length === 0 && <p className="muted">{t("No alerts yet.", "لا توجد تنبيهات بعد.")}</p>}
            {visibleNotifs.slice(0, 30).map((n) => (
              <div key={n.id} className={n.read ? "feed-row read" : "feed-row"}>
                <span className="feed-icon">{n.icon || "🔔"}</span>
                <span className="feed-text">{n.message || n.title}</span>
                <span className="feed-time">{relTime(tsOf(n), ar)}</span>
              </div>
            ))}
          </div>
        )}

        {loading ? (
          <p>{t("Loading dashboard...", "جارٍ تحميل لوحة التحكم...")}</p>
        ) : (
          <>
            {view === "leads" && (
              <LeadsAnalyticsView events={events} videos={videos} logos={logos} cvViews={cvViews} refreshedAt={refreshedAt} ar={ar} />
            )}
            {view === "library" && (
              <LibraryOrderView videos={videos} reload={reload} setMsg={setMsg} msg={msg} ar={ar} />
            )}
            {view === "logos" && (
              <LogosManager logos={logos} reload={reload} setMsg={setMsg} msg={msg} ar={ar} />
            )}
            {view === "settings" && (
              <SettingsView cv={cvDoc} videos={videos} reload={reload} setMsg={setMsg} msg={msg} ar={ar} />
            )}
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
    if (u && u.email === ADMIN_EMAIL) {
      setTrackingOptOut(true);
      try { localStorage.setItem("mk_owner_known", "1"); } catch {}
    }
    setUser(u); setChecking(false);
  }), []);

  if (checking) return <div className="admin"><p>Loading…</p></div>;

  if (!user) {
    return (
      <div className="admin login">
        <h3>Kbany Admin</h3>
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

  return <Dashboard />;
}

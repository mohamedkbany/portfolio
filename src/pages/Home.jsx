import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { db, auth, ADMIN_EMAIL, CV_DOC } from "../firebase";
import { collection, getDocs, getDoc, setDoc, doc } from "firebase/firestore";
import { trackVisit, trackCvDownload, trackLogoOpen, trackVideoPlay } from "../analytics";
import { ytId, opt } from "../youtube";
import PlayerOverlay from "../PlayerOverlay";
import { SiteNav } from "../App";
import { useOwner, OwnerBar, CardControls } from "../ownerTools";
import { INDUSTRIES, ORDER_DOC_ID, industryOrder, sectorList } from "../sectors";
import { SERVICE_ITEMS, waLink } from "../siteConfig";
import VideoThumb from "../components/VideoThumb";
import CaseStudies from "../components/CaseStudies";
import AboutCredentials from "../components/AboutCredentials";
import ProcessPackages from "../components/ProcessPackages";
import BriefBuilder from "../components/BriefBuilder";
import SiteFooter from "../components/SiteFooter";

const CV_FALLBACK_URL = "/mohamed_kbany.pdf";
const CV_FALLBACK_NAME = "Mohamed_Kbany_CV.pdf";
let cvArmedAt = 0;
let cvFilePromise = null;

// The CV uploaded from the admin is stored in the Cv document. It is read on the
// first tap only, so a visitor who never asks for the CV never downloads it.
function loadStoredCv() {
  if (!cvFilePromise) {
    cvFilePromise = getDoc(doc(db, "Cv", CV_DOC))
      .then((snap) => (snap.exists() ? snap.data() : null))
      .catch(() => null);
  }
  return cvFilePromise;
}

function cvBlobUrl(cv) {
  const bin = atob(cv.fileData);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return URL.createObjectURL(new Blob([bytes], { type: cv.fileType || "application/pdf" }));
}

function saveStoredCv(cv) {
  const url = cvBlobUrl(cv);
  const a = document.createElement("a");
  a.href = url;
  a.download = cv.fileName || CV_FALLBACK_NAME;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 20000);
}

function downloadCv(e) {
  e.preventDefault();
  // Two taps: the first one asks "tap again", so stray taps and link-following bots do not download or count.
  const el = e.currentTarget;
  const now = Date.now();
  if (now - cvArmedAt > 5000) {
    cvArmedAt = now;
    el.dataset.orig = el.textContent;
    el.textContent = document.documentElement.lang === "ar" ? "اضغط مرة أخرى للتحميل" : "Tap again to download";
    loadStoredCv(); // fetch while he confirms, so the second tap is instant
    setTimeout(() => {
      if (el.isConnected && el.dataset.orig) {
        el.textContent = el.dataset.orig;
        delete el.dataset.orig;
      }
    }, 5000);
    return;
  }
  cvArmedAt = 0;
  if (el.dataset.orig) {
    el.textContent = el.dataset.orig;
    delete el.dataset.orig;
  }
  trackCvDownload();
  loadStoredCv().then((cv) => {
    if (cv && cv.fileData) {
      saveStoredCv(cv);
      return;
    }
    const a = document.createElement("a");
    a.href = CV_FALLBACK_URL;
    a.download = CV_FALLBACK_NAME;
    document.body.appendChild(a);
    a.click();
    a.remove();
  });
}

// The three-card box under the showreel: TV & Broadcast is intentionally omitted here.
// The TV works themselves stay untouched at /works/tv.
const GATE_SERVICES = SERVICE_ITEMS.filter((s) => s.cat !== "tv");

const SHOWREEL_SRC = "https://res.cloudinary.com/vgnnxs1g/video/upload/v1797248857/showreel-2026.mp4";
const SHOWREEL_POSTER = "https://res.cloudinary.com/vgnnxs1g/image/upload/v1797248868/showreel-2026-poster.jpg";

// The showreel sits next to the industry panel: autoplays muted and inline, loops smoothly,
// with one sound button that unmutes and mutes again. The file is only requested once
// the box is close to the viewport, and it pauses off-screen.
function ShowreelBox({ ar }) {
  const videoRef = useRef(null);
  const [load, setLoad] = useState(false);
  const [muted, setMuted] = useState(true);
  const mutedRef = useRef(true);
  // Set synchronously at the start of the gesture that turns the sound on, so
  // the same gesture's click on the video cannot toggle it back off.
  const autoUnmutedAt = useRef(0);
  const userChose = useRef(false);

  function applySound(nextMuted) {
    const el = videoRef.current;
    if (!el) return;
    mutedRef.current = nextMuted;
    el.muted = nextMuted;
    if (!nextMuted) el.volume = 1;
    setMuted(nextMuted);
  }

  useEffect(() => {
    const el = videoRef.current;
    if (!el || typeof IntersectionObserver === "undefined") { setLoad(true); return; }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { setLoad(true); io.disconnect(); }
    }, { rootMargin: "300px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Sound is the natural state: try to start with it, and if the browser
  // refuses (autoplay policy) start muted and unmute on the very first
  // interaction anywhere on the page. Once it is on it stays on.
  useEffect(() => {
    const el = videoRef.current;
    if (!el || !load) return;
    let dead = false;
    let cleaned = false;
    const events = ["pointerdown", "click", "touchstart", "keydown", "wheel", "scroll"];
    function stopListening() {
      if (cleaned) return;
      cleaned = true;
      events.forEach((ev) => window.removeEventListener(ev, onInteract, true));
    }
    function goMuted() {
      el.muted = true;
      mutedRef.current = true;
      setMuted(true);
      el.play().catch(() => {});
    }
    async function onInteract() {
      if (dead || userChose.current || cleaned) return;
      if (mutedRef.current === false) { stopListening(); return; }
      autoUnmutedAt.current = Date.now();
      el.muted = false;
      mutedRef.current = false;
      el.volume = 1;
      setMuted(false);
      let ok = false;
      try {
        await el.play();
        await new Promise((r) => setTimeout(r, 150));
        ok = !el.paused && !el.muted;
      } catch (e) { ok = false; }
      if (dead) return;
      if (ok) { stopListening(); }
      else {
        autoUnmutedAt.current = 0;
        goMuted();
      }
    }
    el.muted = false;
    mutedRef.current = false;
    setMuted(false);
    el.play().catch(() => {
      if (dead) return;
      goMuted();
    });
    events.forEach((ev) => window.addEventListener(ev, onInteract, true));
    return () => { dead = true; stopListening(); };
  }, [load]);

  // The video is paused while it is off-screen; it resumes when it comes back.
  useEffect(() => {
    const el = videoRef.current;
    if (!el || !load || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { el.play().catch(() => {}); }
        else { el.pause(); }
      });
    }, { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, [load]);

  function toggleSound(e) {
    if (e && e.stopPropagation) e.stopPropagation();
    const el = videoRef.current;
    if (!el) return;
    if (Date.now() - autoUnmutedAt.current < 900) return;
    userChose.current = true;
    const next = !mutedRef.current;
    applySound(next);
    if (!next) el.play().catch(() => {});
  }

  return (
    <div className="showreel-box">
      <video
        ref={videoRef}
        className="showreel-video"
        src={load ? SHOWREEL_SRC : undefined}
        poster={SHOWREEL_POSTER}
        muted={muted}
        autoPlay={load}
        loop
        playsInline
        disableRemotePlayback
        preload="none"
        aria-label={ar ? "ريل محمد قباني" : "Mohamed Kbany showreel"}
        onClick={toggleSound}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleSound(e); } }}
        role="button"
        tabIndex={0}
        aria-pressed={!muted}
      />
      <div className="showreel-bar">
        <div className="showreel-copy">
          <span className="showreel-tag">{ar ? "ريل ٢٠٢٦" : "SHOWREEL 2026"}</span>
          <span className="showreel-sub">{ar ? "أعمال مختارة · ٦٤ ثانية" : "Selected client work · 64 sec"}</span>
        </div>
        <button type="button" className="showreel-sound" onClick={toggleSound} aria-pressed={!muted}>
          {muted ? (ar ? "🔊 الصوت" : "🔊 Sound") : (ar ? "🔇 كتم" : "🔇 Mute")}
        </button>
      </div>
    </div>
  );
}

const HOME_CSS = `.home-general{max-width:1132px;margin:auto;color:#f7f0fa;padding:0 0 10px}.home-top{display:flex;justify-content:space-between;align-items:center;padding:28px 0 20px;border-bottom:1px solid #49324f}.home-name{font-size:16px;letter-spacing:3px;font-weight:700}.lang-switch{font:inherit;font-size:12px;border:1px solid #684277;border-radius:24px;color:inherit;background:transparent;padding:10px 18px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;text-decoration:none;line-height:1;transition:border-color .16s,background .16s}.lang-switch:hover{border-color:#d866df;background:rgba(216,102,223,.08)}.home-intro{display:grid;grid-template-columns:1.28fr 1fr;gap:56px;align-items:end;padding:48px 0}.intro-copy h1{font-size:43px;line-height:1.25;margin:0 0 23px}.intro-copy h1 span{color:#d866df}.intro-copy p{font-size:15px;line-height:1.9;color:#d3c4db}.intro-actions{display:flex;gap:12px;flex-wrap:wrap;margin-top:28px}.intro-actions .btn{font-size:15px;border-radius:10px;padding:14px 20px}.intro-actions .primary{background:#a800e2}.industry-panel{border:1px solid #654072;border-radius:22px;background:linear-gradient(130deg,#2a1034,#170b22);padding:24px}.industry-panel small{color:#e8cdf4;font-size:13px}.industry-panel h2{font-size:25px;margin:8px 0 18px}.industry-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.industry-grid button{font:inherit;font-size:13.5px;border:1px solid #593465;background:#27122f;border-radius:13px;color:white;min-height:54px;padding:8px 6px;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;transition:border-color .16s,transform .16s,background .16s}.industry-grid button:hover{border-color:#e37ef1;background:#321740;transform:translateY(-1px)}.ind-count{font-size:10.5px;color:#d5a9e8;font-weight:500}.home-divider{border-top:1px solid #573060;text-align:center;padding:26px 0 20px;font-size:14px;color:#ecd6f5;scroll-margin-top:20px}.home-general .brands{padding:0 0 12px}.home-general .brands .hint{font-weight:normal;color:#dccde5}.home-general .brands{direction:ltr}.home-general .logo-row{direction:ltr;justify-content:flex-start}.home-general .brand-card img{width:83px;height:83px}.home-general .stats{margin:28px auto;padding:22px 24px;border:1px solid #49324f;border-radius:20px;background:linear-gradient(135deg,rgba(42,16,52,.72),rgba(23,11,34,.72))}.home-general .stats strong{font-size:29px}.home-general .stats span{font-size:12px}.home-general .services{padding:36px 0 28px}.home-general .services h2,.home-general .selection h2,.home-general .home-contact h2{font-size:30px;margin:6px 0 14px}.home-general .service-card img{height:auto;aspect-ratio:2.3}.home-general .service-card{border-radius:18px}.home-general .service-body{padding:18px}.home-general .service-body h3{font-size:21px;margin:4px 0 8px}.home-general .service-body p{font-size:13px}.home-general .service-grid{direction:ltr}.home-general[dir=rtl] .service-body{direction:rtl;text-align:right}.home-general .selection{padding:34px 0}.home-general .vid-strip{grid-template-columns:repeat(6,minmax(0,1fr));gap:12px}.sector-owner{padding:12px;border:1px solid #825891;border-radius:10px;margin:10px 0 20px}.order-buttons{display:flex;align-items:center;justify-content:center;gap:8px}.order-buttons button{width:auto;padding:5px 12px;font-size:20px}.sector-dialog .brand-videos>div>button{width:100%}.sector-dialog{width:95%;max-width:1000px}.sector-dialog .brand-videos p{font-size:12px;color:white;padding:10px 8px;text-align:start;line-height:1.4}.sector-dialog .brand-videos button{border:1px solid #573060;border-radius:10px;overflow:hidden;background:#190a24;transition:border-color .16s,transform .16s}.sector-dialog .brand-videos button:hover{border-color:#d866df;transform:translateY(-2px)}.sector-dialog .brand-videos img,.sector-dialog .brand-videos video{width:100%;aspect-ratio:9/16;object-fit:cover}button:focus-visible,a:focus-visible,input:focus-visible{outline:3px solid #efb7ff;outline-offset:3px}@media(max-width:1180px){.home-general{margin:0 5%}.home-intro{gap:40px}}@media(max-width:600px){.home-general{margin:0 18px}.home-top{padding:16px 0 14px}.home-name{font-size:12px;letter-spacing:1.4px}.lang-switch{padding:8px 16px;font-size:11.5px;min-height:40px}.home-intro{display:flex;flex-direction:column;align-items:stretch;padding:24px 0 34px;gap:25px}.intro-copy h1{font-size:32px;margin:0 0 22px}.intro-copy p{font-size:13px}.intro-actions{margin-top:24px}.intro-actions .btn{font-size:12px;padding:13px 18px}.industry-panel{padding:18px;border-radius:20px}.industry-panel h2{font-size:22px}.industry-panel small{font-size:12px}.industry-grid{gap:8px}.industry-grid button{min-height:48px;font-size:11.5px;border-radius:12px}.ind-count{font-size:9.5px}.home-divider{font-size:12px}.home-general .brand-card img{width:52px;height:52px}.home-general .stats{padding:16px 12px;margin:20px auto}.home-general .stats strong{font-size:24px}.home-general .stats span{font-size:11px}.home-general .services h2,.home-general .selection h2,.home-general .home-contact h2{font-size:23px}.home-general .service-body h3{font-size:18px}.home-general .vid-strip{grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}.home-general .hint{font-size:12px}.sector-dialog .brand-videos{grid-template-columns:1fr 1fr}}`;

const HOME_CSS_EXTRA = `.home-general .home-top{gap:16px;flex-wrap:wrap}.home-general .vid-wide{max-width:620px;margin:0 auto 20px;position:relative}.home-general .vid-thumb{position:relative;padding:0;display:block;width:100%;cursor:pointer}.home-general .vid-thumb-wide{aspect-ratio:16/9;border-radius:14px}.home-general .vid-thumb img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .38s ease}.home-general .vid-thumb:hover img{transform:scale(1.04)}.home-general .vid-thumb .play{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:40px;height:40px;border-radius:50%;background:rgba(13,1,22,.62);border:1px solid rgba(235,175,255,.45);color:#fff;display:flex;align-items:center;justify-content:center;font-size:13px;opacity:0;transition:opacity .18s,transform .18s;z-index:2}.home-general .vid-thumb:hover .play,.home-general .vid-thumb:focus-visible .play{opacity:1;transform:translate(-50%,-50%) scale(1.06)}@media(hover:none){.home-general .vid-thumb .play{opacity:1;width:32px;height:32px;font-size:11px}}@media(max-width:900px){.site-nav{order:3;width:100%;justify-content:center;gap:6px;font-size:11.5px;letter-spacing:.8px;padding-top:4px}.home-general .home-top{gap:10px}.home-general .vid-strip{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.home-general .vid-wide{max-width:none}}.intro-copy .showreel-box{margin-top:32px}.showreel-box{position:relative;border:1px solid var(--line);border-radius:24px;background:#150a20;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,.45)}.showreel-video{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;background:#0d0116;cursor:pointer}.showreel-bar{display:flex;align-items:center;gap:12px;padding:14px 16px;border-top:1px solid #3a2744;background:linear-gradient(90deg,#1d0c2a,#150a20)}.showreel-copy{display:flex;flex-direction:column;gap:5px}.showreel-tag{font-size:11px;letter-spacing:2.5px;color:#e8cdf4}.showreel-sub{font-size:12px;color:#a98ab8}.showreel-sound{margin-inline-start:auto;font:inherit;font-size:13px;font-weight:600;color:#fff;background:linear-gradient(135deg,#a800e2,#d42b94);border:0;border-radius:999px;padding:9px 16px;min-height:38px;display:inline-flex;align-items:center;cursor:pointer}.showreel-sound:hover{filter:brightness(1.08)}@keyframes svcIn{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}.service-grid.svc-in .service-card{animation:svcIn .45s cubic-bezier(.2,.7,.3,1) both}.service-grid.svc-in .service-card:nth-child(1){animation-delay:.03s}.service-grid.svc-in .service-card:nth-child(2){animation-delay:.12s}.service-grid.svc-in .service-card:nth-child(3){animation-delay:.21s}.service-grid.svc-in .service-card:nth-child(4){animation-delay:.3s}@media(max-width:600px){.intro-copy .showreel-box{margin-top:22px}}.svc-gate{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:14px;border:1px solid #4b2f57;border-radius:18px;background:linear-gradient(135deg,#1d0d29,#150a20);padding:8px}.svc-gate-item{display:flex;flex-direction:column;border-radius:12px;border:1px solid #3b2547;background:#211030;color:#f4ebf8;text-decoration:none;overflow:hidden;transition:border-color .16s,transform .16s,box-shadow .16s}.svc-gate-item img{display:block;width:100%;aspect-ratio:1.55;object-fit:cover;object-position:center;transition:transform .35s ease}.svc-gate-item:hover,.svc-gate-item:focus-visible{border-color:#e37ef1;transform:translateY(-1px);box-shadow:0 8px 20px rgba(168,0,226,.25)}.svc-gate-cap{display:flex;align-items:center;gap:5px;padding:8px 9px;min-height:36px;flex:1}.svc-gate-num{font-size:9.5px;letter-spacing:1.2px;color:#c98fe0;flex:0 0 auto}.svc-gate-name{font-size:11.5px;font-weight:600;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.svc-gate-go{margin-inline-start:auto;font-size:13px;color:#a06bb8;transition:color .16s;flex:0 0 auto}.svc-gate-item:hover .svc-gate-go{color:#f0b6ff}.svc-gate-item:hover img{transform:scale(1.05)}.home-general[dir=rtl] .svc-gate-cap{text-align:right}@media(max-width:600px){.svc-gate{gap:6px;padding:6px;border-radius:16px;margin-top:10px}.svc-gate-item{border-radius:10px}.svc-gate-cap{padding:6px 5px;min-height:32px;gap:3px;justify-content:center}.svc-gate-num{display:none}.svc-gate-name{font-size:9.5px;text-align:center}.svc-gate-go{display:none}.showreel-box{border-radius:18px}.showreel-bar{padding:10px 12px}.showreel-tag{font-size:10px;letter-spacing:2px}}`;

export default function Home({ ar: arPage = false }) {
  const [lang] = useState(() => {
    if (arPage) return "ar";
    try {
      const q = new URLSearchParams(location.search).get("lang");
      const saved = localStorage.getItem("mk_language");
      return ["ar", "en"].includes(q)
        ? q
        : ["ar", "en"].includes(saved)
          ? saved
          : (navigator.languages || [navigator.language])[0].toLowerCase().startsWith("ar")
            ? "ar"
            : "en";
    } catch {
      return "en";
    }
  });
  const ar = lang === "ar";
  const prefix = ar ? "/ar" : "";
  const t = (en, arabic) => (ar ? arabic : en);

  const [sector, setSector] = useState(null);
  const [sectorVideo, setSectorVideo] = useState(null);
  const [draftOrder, setDraftOrder] = useState(null);
  const [orderMsg, setOrderMsg] = useState("");
  const [savingOrder, setSavingOrder] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState("monthly");
  const [refVideo, setRefVideo] = useState("");

  const isOwner = auth.currentUser?.emailVerified && auth.currentUser.email?.toLowerCase() === ADMIN_EMAIL;

  // The language switch is a real link (Google follows links, not buttons), plus saves choice.
  const langHref = (() => {
    const here = location.pathname.replace(/^\/ar(?=\/|$)/, "") || "/";
    return ar ? (here === "/" ? "/" : here) : "/ar" + (here === "/" ? "" : here) + location.hash;
  })();

  function rememberLanguage() {
    try { localStorage.setItem("mk_language", ar ? "en" : "ar"); } catch {}
  }

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = ar ? "rtl" : "ltr";
    try { window.dispatchEvent(new Event("mk-lang")); } catch {}
    return () => {
      document.documentElement.lang = "en";
      document.documentElement.dir = "ltr";
    };
  }, [lang, ar]);

  const [savedOrder, setSavedOrder] = useState({});
  const selectors = industryOrder(savedOrder.industries).map((k) => {
    const i = INDUSTRIES.find((x) => x.key === k);
    return [i.key, i.en, i.ar];
  });

  const [homeVids, setHomeVids] = useState([]);
  const [homeBase, setHomeBase] = useState([]);
  const [allRaw, setAllRaw] = useState([]);
  const ownerMode = useOwner();
  const canEditSector = isOwner && ownerMode;
  const [library, setLibrary] = useState([]);
  const sectorItems = draftOrder || sectorList(library, sector, savedOrder.sectors && savedOrder.sectors[sector]);
  const [logos, setLogos] = useState([]);
  const [brand, setBrand] = useState(null);
  const [playing, setPlaying] = useState(null);
  const [homePlaying, setHomePlaying] = useState(null);
  const [servicesIn, setServicesIn] = useState(false);
  const servicesRef = useRef(null);

  // Live project count per industry button once Firestore videos load.
  const sectorCounts = useMemo(() => {
    if (!library.length) return {};
    const map = {};
    INDUSTRIES.forEach((ind) => {
      map[ind.key] = sectorList(library, ind.key, savedOrder.sectors && savedOrder.sectors[ind.key]).length;
    });
    return map;
  }, [library, savedOrder]);

  // Resolve brand modal videos against Firestore library to pull real titles and short/long format.
  const brandVideosResolved = useMemo(() => {
    if (!brand || !Array.isArray(brand.videos)) return [];
    return brand.videos.map((url, idx) => {
      const id = ytId(url);
      const found = library.find((x) => x.url === url || (id && ytId(x.url) === id));
      return {
        id: found?.id || `${brand.id || brand.name}-${idx}`,
        url,
        title: found?.title || `${brand.name} #${idx + 1}`,
        type: found?.type || "short",
        category: found?.category || "ai",
      };
    });
  }, [brand, library]);

  function shiftSector(index, delta) {
    const arr = [...sectorItems];
    [arr[index], arr[index + delta]] = [arr[index + delta], arr[index]];
    setDraftOrder(arr);
    setOrderMsg("");
  }

  async function saveSectorOrder() {
    if (!isOwner || savingOrder) return;
    setSavingOrder(true);
    setOrderMsg("");
    try {
      const ids = sectorItems.map((v) => v.id);
      const sectors = { ...(savedOrder.sectors || {}), [sector]: ids };
      await setDoc(doc(db, "videos", ORDER_DOC_ID), { category: "_order", sectors }, { merge: true });
      setSavedOrder((o) => ({ ...o, sectors }));
      setDraftOrder(null);
      setOrderMsg(
        ar
          ? "اتحفظ ترتيب المجال. الزائر هيشوف الترتيب ده بعد أي تحديث."
          : "Industry order saved. Visitors see this order, also after a reload."
      );
    } catch {
      setOrderMsg(ar ? "الترتيب لم يتحفظ. حاول مرة أخرى." : "Order could not be saved. Please retry.");
    } finally {
      setSavingOrder(false);
    }
  }

  function loadHome() {
    return getDocs(collection(db, "videos"))
      .then((s) => {
        const docs = s.docs.map((d) => ({ id: d.id, ...d.data() }));
        setSavedOrder(docs.find((d) => d.id === ORDER_DOC_ID) || {});
        const raw = docs.filter((v) => !v.id.startsWith("_"));
        setAllRaw(raw);
        const all = raw
          .filter((v) => !v.deleted)
          .map((v) =>
            v.id === "OHkdV3yEbsNBHUsfCDXW"
              ? { ...v, url: "https://res.cloudinary.com/m6ukdjvl/video/upload/v1795649072/1-virone-ad23.mp4" }
              : v
          );
        setLibrary(all);
        const home = all.filter((v) => v.category === "home").sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        const ad23 = all.find((v) => v.id === "OHkdV3yEbsNBHUsfCDXW");
        if (ad23) home.splice(4, 0, { ...ad23, id: "home-ad23-selfhost", category: "home" });
        const pinned = home.filter((v) => ytId(v.url) === "po4fm-j5pt8").slice(0, 1);
        const rest = home.filter((v) => !pinned.includes(v));
        for (let i = rest.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [rest[i], rest[j]] = [rest[j], rest[i]];
        }
        setHomeBase(home);
        setHomeVids([...pinned, ...rest]);
      })
      .catch(() => {});
  }

  useEffect(() => {
    trackVisit();
    loadHome();
    getDocs(collection(db, "Logos"))
      .then((s) => {
        setLogos(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.order ?? 0) - (b.order ?? 0)));
      })
      .catch(() => {});
  }, []);

  // Hide floating WhatsApp button when an industry or brand dialog is open, and allow Escape to close dialogs.
  useEffect(() => {
    const anyModal = Boolean((sector && !sectorVideo) || (brand && !playing));
    if (anyModal) document.body.classList.add("modal-open");
    else document.body.classList.remove("modal-open");
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      if (sector && !sectorVideo) setSector(null);
      else if (brand && !playing) setBrand(null);
    };
    if (anyModal) window.addEventListener("keydown", onKey);
    return () => {
      document.body.classList.remove("modal-open");
      window.removeEventListener("keydown", onKey);
    };
  }, [sector, sectorVideo, brand, playing]);

  function openHome(v) {
    const target = library.find(
      (x) => x.category !== "home" && (x.url === v.url || (ytId(x.url) && ytId(x.url) === ytId(v.url)))
    );
    const pickVid = target || v;
    setHomePlaying(pickVid);
    trackVideoPlay(pickVid);
  }

  // Three genuinely different pieces: one from each other category first.
  function homeSuggestions(v) {
    const others = library.filter((x) => x.id !== v.id && x.category && x.category !== "home");
    const byCat = {};
    others.forEach((x) => { (byCat[x.category] = byCat[x.category] || []).push(x); });
    const cats = Object.keys(byCat).filter((c) => c !== v.category);
    for (let i = cats.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cats[i], cats[j]] = [cats[j], cats[i]];
    }
    const out = [];
    for (const c of cats) {
      if (out.length >= 3) break;
      const arr = byCat[c];
      out.push(arr[Math.floor(Math.random() * arr.length)]);
    }
    const same = (byCat[v.category] || []).filter((x) => !out.includes(x));
    while (out.length < 3 && same.length) out.push(same.splice(Math.floor(Math.random() * same.length), 1)[0]);
    return out.slice(0, 3);
  }

  useEffect(() => {
    const el = servicesRef.current;
    if (!el || servicesIn || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setServicesIn(true);
          io.disconnect();
        }
      },
      { threshold: 0.08 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [servicesIn]);

  useEffect(() => {
    const go = () => {
      const id = (location.hash || "").replace("#", "");
      if (!id) return;
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    const timer = setTimeout(go, 150);
    window.addEventListener("hashchange", go);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("hashchange", go);
    };
  }, []);

  function openSectorModal(key) {
    setSector(key);
    setSectorVideo(null);
    setDraftOrder(null);
    setOrderMsg("");
  }

  function openBrandByMatch(match) {
    const found = logos.find((l) => (l.name || "").toLowerCase().includes(match.toLowerCase()));
    if (!found) return false;
    setBrand(found);
    setPlaying(null);
    trackLogoOpen(found);
    return true;
  }

  function handleSelectPackage(pkgKey) {
    setSelectedPackage(pkgKey);
    const el = document.getElementById("contact");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function handleRequestSimilar(v) {
    setHomePlaying(null);
    setSectorVideo(null);
    setSector(null);
    setPlaying(null);
    setBrand(null);
    if (v && v.title) setRefVideo(v.title);
    setTimeout(() => {
      const el = document.getElementById("contact");
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }

  const stripList = ownerMode ? homeBase : homeVids;
  const wideCard = stripList.find((v) => ytId(v.url) === "po4fm-j5pt8");
  const allVerticalCards = stripList.filter((v) => v !== wideCard);
  // Keep vertical rows symmetric (multiples of 6 work cleanly for both 6-col desktop & 3-col mobile).
  // In ownerMode, keep every item visible so the owner can reorder or delete anything.
  const stripCards = ownerMode
    ? allVerticalCards
    : allVerticalCards.length >= 6
      ? allVerticalCards.slice(0, Math.floor(allVerticalCards.length / 6) * 6)
      : allVerticalCards;

  const homePlaylist = useMemo(() => {
    const base = [wideCard, ...stripCards].filter(Boolean);
    return base.map((v) => {
      const target = library.find(
        (x) => x.category !== "home" && (x.url === v.url || (ytId(x.url) && ytId(x.url) === ytId(v.url)))
      );
      return target || v;
    });
  }, [wideCard, stripCards, library]);

  const ownerList = stripList.filter((x) => x.id !== "home-ad23-selfhost");
  const controlsFor = (v) =>
    ownerMode && v.id !== "home-ad23-selfhost" ? (
      <CardControls
        list={ownerList}
        allVideos={allRaw}
        index={ownerList.findIndex((x) => x.id === v.id)}
        onChanged={loadHome}
        overlay
      />
    ) : null;

  const currentSectorObj = selectors.find((x) => x[0] === sector);
  const currentSectorLabel = currentSectorObj ? currentSectorObj[ar ? 2 : 1] : "";
  const sectorWaHref = waLink(
    ar
      ? `مرحباً محمد! تصفحت أعمالك في مجال "${currentSectorLabel}" وعايز نعمل إعلان لبراندنا.`
      : `Hello Mohamed! I explored your "${currentSectorLabel}" portfolio work and would love an ad for my brand.`
  );
  const brandWaHref = brand
    ? waLink(
        ar
          ? `مرحباً محمد! شفت شغلك مع "${brand.name}" على البورتفوليو وعايز نعمل حملة مشابهة لبراندنا.`
          : `Hello Mohamed! I saw your work for "${brand.name}" on your portfolio and would like something similar.`
      )
    : "";

  return (
    <>
      <style>{HOME_CSS}{HOME_CSS_EXTRA}</style>
      <div className="home-general" dir={ar ? "rtl" : "ltr"}>
        <header className="home-top">
          <Link to={ar ? "/ar" : "/"} className="home-name">MOHAMED KBANY</Link>
          <SiteNav ar={ar} />
          <Link className="lang-switch" to={langHref} onClick={rememberLanguage} hrefLang={ar ? "en" : "ar"}>
            {ar ? "English" : "العربية"}
          </Link>
        </header>

        <section className="home-intro">
          <div className="intro-copy">
            <h1>
              {t("Work that fits", "أعمال تناسب")}
              <br />
              <span>{t("your industry.", "مجال عملك.")}</span>
            </h1>
            <p>
              {t("Video ads, AI content and motion graphics.", "إعلانات فيديو ومحتوى بالذكاء الاصطناعي وموشن جرافيك.")}
              <br />
              {t("Choose your industry. Find relevant work.", "اختر مجال نشاطك، ثم اختر طريقة التنفيذ.")}
            </p>
            <div className="intro-actions">
              <a className="btn primary" href="#existing">{t("Explore work ↓", "استكشف الأعمال ↓")}</a>
              <a
                className="btn"
                href="/mohamed_kbany.pdf"
                target="_blank"
                rel="noopener noreferrer"
                onClick={downloadCv}
              >
                {t("Download CV", "تحميل CV")}
              </a>
            </div>
            <ShowreelBox ar={ar} />
            <div className="svc-gate">
              {GATE_SERVICES.map((s) => {
                const label = ar ? s.ar.short : s.en.short;
                return (
                  <Link key={s.cat} to={`${prefix}/works/${s.cat}`} className="svc-gate-item">
                    <img src={s.img} alt={label} loading="lazy" />
                    <span className="svc-gate-cap">
                      <span className="svc-gate-num">{s.n}</span>
                      <span className="svc-gate-name">{label}</span>
                      <span className="svc-gate-go" aria-hidden="true">{ar ? "\u2039" : "\u203a"}</span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="industry-panel">
            <small>{t("BROWSE BY INDUSTRY", "تصفح حسب مجال نشاطك")}</small>
            <h2>{t("What do you sell?", "ما مجال نشاطك؟")}</h2>
            <div className="industry-grid">
              {selectors.map(([key, en, arabic]) => {
                const count = sectorCounts[key];
                return (
                  <button key={key} type="button" onClick={() => openSectorModal(key)}>
                    <span>{ar ? arabic : en}</span>
                    {typeof count === "number" && count > 0 && (
                      <span className="ind-count">{t(`${count} ads`, `${count} عمل`)}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <div className="home-divider" id="existing">{t("Explore my work", "استكشف أعمالي")}</div>

        <section className="brands">
          <p className="hint">{t("Explore projects and creative work for each brand.", "استكشف الأعمال حسب العلامة التجارية")}</p>
          <div className="logo-row">
            {logos.concat(logos, logos).map((l, i) => (
              <button
                key={l.id + "-" + i}
                type="button"
                className="brand-card"
                aria-hidden={i >= logos.length}
                tabIndex={i >= logos.length ? -1 : 0}
                onClick={() => { setBrand(l); setPlaying(null); trackLogoOpen(l); }}
              >
                <img src={opt(l.logo, 240)} alt={l.name || "brand"} loading="lazy" />
                <span>▶</span>
              </button>
            ))}
          </div>
        </section>

        <div className="stats">
          <div><strong>5+</strong><span>{t("Years of experience", "سنوات خبرة")}</span></div>
          <div><strong>550+</strong><span>{t("Projects completed", "مشروع مكتمل")}</span></div>
          <div><strong>95%</strong><span>{t("On-Time Delivery", "التزام بالمواعيد")}</span></div>
          <div><strong>250+</strong><span>{t("Happy Clients", "عميل سعيد")}</span></div>
        </div>

        <section className="services" id="services" ref={servicesRef}>
          <p className="kicker">{t("WHAT I DO", "خدماتي")}</p>
          <h2>{t("Services", "الخدمات")}</h2>
          <div className={"service-grid" + (servicesIn ? " svc-in" : "")}>
            {SERVICE_ITEMS.map((s) => (
              <Link key={s.cat} to={`${prefix}/works/${s.cat}`} className="service-card">
                <img src={s.img} alt={ar ? s.ar.title : s.en.title} loading="lazy" />
                <div className="service-body">
                  <span className="num">{s.n}</span>
                  <h3>{ar ? s.ar.title : s.en.title}</h3>
                  <p>{ar ? s.ar.desc : s.en.desc}</p>
                  <span className="arrow" aria-hidden="true">{ar ? "←" : "→"}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className="selection" id="work">
          <h2>{t("A Selection of My Work", "مختارات من أعمالي")}</h2>
          <p className="hint">
            {t(
              "A glimpse into my creative work. Click any video to watch and swipe through the reel.",
              "لمحة من أعمالي. اضغط على أي فيديو للمشاهدة والتقليب السلس بين الأعمال."
            )}
          </p>
          {ownerMode && <OwnerBar category="home" allVideos={allRaw} onChanged={loadHome} defaultType="short" />}
          {wideCard && (
            <div className="vid-wide">
              <button
                type="button"
                className="vid-thumb vid-thumb-wide"
                onClick={() => openHome(wideCard)}
                aria-label={wideCard.title || "Play video"}
              >
                <VideoThumb url={wideCard.url} alt={wideCard.title || "video"} />
                <span className="play" aria-hidden="true">▶</span>
              </button>
              {controlsFor(wideCard)}
            </div>
          )}
          <div className="vid-strip">
            {stripCards.map((v) => (
              <div key={v.id} style={{ position: "relative" }}>
                <button
                  type="button"
                  className="vid-thumb"
                  onClick={() => openHome(v)}
                  aria-label={v.title || "Play video"}
                >
                  <VideoThumb url={v.url} alt={v.title || "video"} />
                  <span className="play" aria-hidden="true">▶</span>
                </button>
                {controlsFor(v)}
              </div>
            ))}
          </div>
          <Link className="btn primary" to={`${prefix}/works`}>
            {t("CLICK TO VIEW ALL WORKS", "شاهد كل الأعمال")}
          </Link>
        </section>

        <CaseStudies
          ar={ar}
          onOpenSector={openSectorModal}
          onOpenBrandByMatch={openBrandByMatch}
        />

        <AboutCredentials ar={ar} onDownloadCv={downloadCv} />

        <ProcessPackages ar={ar} onSelectPackage={handleSelectPackage} />

        <BriefBuilder
          ar={ar}
          selectedPackage={selectedPackage}
          onPackageChange={setSelectedPackage}
          refVideo={refVideo}
          onClearRefVideo={() => setRefVideo("")}
          onDownloadCv={downloadCv}
        />

        <SiteFooter ar={ar} />
      </div>

      {sector && !sectorVideo && (
        <div
          className="lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={currentSectorLabel}
          onClick={() => setSector(null)}
        >
          <div
            className="lightbox-inner brand-dialog sector-dialog"
            dir={ar ? "rtl" : "ltr"}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head">
              <div>
                <h3>{currentSectorLabel}</h3>
                <p className="modal-sub">
                  {t(
                    `${sectorItems.length} curated projects — click any video to play & swipe`,
                    `${sectorItems.length} عمل مختار — اضغط على أي فيديو للمشاهدة والتقليب`
                  )}
                </p>
              </div>
              <button
                type="button"
                className="close"
                aria-label={t("Close", "إغلاق")}
                onClick={() => setSector(null)}
              >
                ✕
              </button>
            </div>

            {canEditSector && (
              <div className="sector-owner">
                <p>
                  {t(
                    "Owner only: use arrows to reorder this sector, then Save. Other sections keep their order.",
                    "لصاحب الموقع فقط: رتّب بالأسهم ثم احفظ. ترتيب الأقسام الأصلية لا يتغير."
                  )}
                </p>
                <button
                  type="button"
                  className="btn"
                  disabled={savingOrder || !draftOrder}
                  onClick={saveSectorOrder}
                >
                  {savingOrder ? t("Saving...", "جارٍ الحفظ...") : t("Save sector order", "حفظ ترتيب المجال")}
                </button>
                <p role="status">{orderMsg}</p>
              </div>
            )}

            <div className="brand-videos">
              {sectorItems.map((v, index) => (
                <div key={v.id}>
                  <button
                    type="button"
                    onClick={() => { setSectorVideo(v); trackVideoPlay(v); }}
                  >
                    <div className="modal-card-media">
                      <VideoThumb url={v.url} alt={v.title || currentSectorLabel} />
                      <span className="modal-play" aria-hidden="true">▶</span>
                    </div>
                    <p>{v.title}</p>
                  </button>
                  {canEditSector && (
                    <div className="order-buttons">
                      <span>{index + 1}</span>
                      <button
                        type="button"
                        className="btn"
                        disabled={index === 0 || savingOrder}
                        onClick={() => shiftSector(index, -1)}
                        aria-label={t("Move up", "حرك لفوق")}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className="btn"
                        disabled={index === sectorItems.length - 1 || savingOrder}
                        onClick={() => shiftSector(index, 1)}
                        aria-label={t("Move down", "حرك لتحت")}
                      >
                        ↓
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="modal-cta-bar">
              <a className="btn primary" href={sectorWaHref} target="_blank" rel="noreferrer">
                {t(`Request a ${currentSectorLabel} Ad on WhatsApp`, `اطلب إعلان لمجال ${currentSectorLabel} على واتساب`)}
              </a>
              <Link className="btn" to={`${prefix}/works?sector=${sector}`} onClick={() => setSector(null)}>
                {t("Open in Full Portfolio →", "تصفح في معرض الأعمال ←")}
              </Link>
            </div>
          </div>
        </div>
      )}

      {sectorVideo && (
        <PlayerOverlay
          key={sectorVideo.id || sectorVideo.url}
          video={sectorVideo}
          playlist={sectorItems}
          suggestions={[]}
          onClose={() => setSectorVideo(null)}
          onPick={(v) => setSectorVideo(v)}
          onRequestSimilar={handleRequestSimilar}
        />
      )}

      {homePlaying && (
        <PlayerOverlay
          key={homePlaying.id || homePlaying.url}
          video={homePlaying}
          playlist={homePlaylist}
          suggestions={homeSuggestions(homePlaying)}
          onClose={() => setHomePlaying(null)}
          onPick={(v) => setHomePlaying(v)}
          onRequestSimilar={handleRequestSimilar}
        />
      )}

      {brand && !playing && (
        <div
          className="lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={brand.name || t("Brand projects", "أعمال العلامة التجارية")}
          onClick={() => setBrand(null)}
        >
          <div
            className="lightbox-inner brand-dialog sector-dialog"
            dir={ar ? "rtl" : "ltr"}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head">
              <div>
                <h3>{brand.name}</h3>
                <p className="modal-sub">
                  {t(
                    `${brandVideosResolved.length} projects created for ${brand.name}`,
                    `${brandVideosResolved.length} عمل تم تنفيذه لـ ${brand.name}`
                  )}
                </p>
              </div>
              <button
                type="button"
                className="close"
                aria-label={t("Close", "إغلاق")}
                onClick={() => setBrand(null)}
              >
                ✕
              </button>
            </div>

            <div className="brand-videos">
              {brandVideosResolved.map((v) => (
                <div key={v.id}>
                  <button type="button" onClick={() => { setPlaying(v); trackVideoPlay(v); }}>
                    <div className="modal-card-media">
                      <VideoThumb url={v.url} alt={v.title} />
                      <span className="modal-play" aria-hidden="true">▶</span>
                    </div>
                    <p>{v.title}</p>
                  </button>
                </div>
              ))}
            </div>

            <div className="modal-cta-bar">
              <a className="btn primary" href={brandWaHref} target="_blank" rel="noreferrer">
                {t(`Want a campaign like ${brand.name}?`, `عايز حملة مشابهة لـ ${brand.name}؟`)}
              </a>
              <Link className="btn" to={`${prefix}/works`} onClick={() => setBrand(null)}>
                {t("View All Works", "شاهد كل الأعمال")}
              </Link>
            </div>
          </div>
        </div>
      )}

      {brand && playing && (
        <PlayerOverlay
          key={playing.id || playing.url}
          video={playing}
          playlist={brandVideosResolved}
          suggestions={brandVideosResolved.filter((u) => u.url !== playing.url).slice(0, 3)}
          onClose={() => setPlaying(null)}
          onPick={(v) => setPlaying(v)}
          onRequestSimilar={handleRequestSimilar}
        />
      )}
    </>
  );
}

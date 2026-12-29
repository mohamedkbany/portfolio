import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { CV_DOC } from "../firebase-meta";
import { trackVisit, trackCvDownload, trackLogoOpen, trackVideoPlay, trackSectorOpen, trackWhatsappClick, trackShowreelEvent, getActiveCampaign } from "../analytics";
import { initClarity } from "../clarity";
import { ytId, opt } from "../youtube";
import { SiteNav } from "../App";
import { useOwner } from "../ownerTools";
import { INDUSTRIES, ORDER_DOC_ID, SITE_CONFIG_DOC_ID, industryOrder, normalizeVideoDoc, sectorList } from "../sectors";
import { SERVICE_ITEMS, waLink } from "../siteConfig";
import {
  getCachedVideos,
  getCachedLogos,
  fetchVideosDocs,
  fetchLogosDocs,
  invalidateVideosCache,
} from "../dataCache";
import homeFaq from "../homeFaq.json";
import VideoThumb from "../components/VideoThumb";
import ProcessPackages from "../components/ProcessPackages";
import QuickBriefBuilder from "../components/QuickBriefBuilder";
import FaqStrip from "../components/FaqStrip";
import DirectContact from "../components/DirectContact";
import SiteFooter from "../components/SiteFooter";

const PlayerOverlay = lazy(() => import("../PlayerOverlay"));
const OwnerBar = lazy(() => import("../ownerControls").then((m) => ({ default: m.OwnerBar })));
const CardControls = lazy(() => import("../ownerControls").then((m) => ({ default: m.CardControls })));

const CV_FALLBACK_URL = "/mohamed_kbany.pdf";
const CV_FALLBACK_NAME = "Mohamed_Kbany_CV.pdf";
let cvArmedAt = 0;
let cvFilePromise = null;

// The CV uploaded from the admin is stored in the Cv document. It is read on the
// first tap only, so a visitor who never asks for the CV never downloads it.
function loadStoredCv() {
  if (!cvFilePromise) {
    cvFilePromise = import("../firebase-lite")
      .then(({ db, getDoc, doc }) => getDoc(doc(db, "Cv", CV_DOC)))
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
    loadStoredCv();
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

// The two-card flagship spotlight under the showreel: AI Creation & Motion Magic only.
// Video Editing and TV & Broadcast stay untouched in the Services section and at /works/editing & /works/tv.
const GATE_SERVICES = SERVICE_ITEMS.filter((s) => s.cat === "ai" || s.cat === "motion");
const GATE_META = {
  ai: {
    badgeAr: "الأكثر طلباً",
    badgeEn: "Most Requested",
    ctaAr: "شاهد أعمال AI",
    ctaEn: "Explore AI",
  },
  motion: {
    badgeAr: "موشن سينمائي",
    badgeEn: "Brand Motion",
    ctaAr: "شاهد الموشن",
    ctaEn: "Explore Motion",
  },
};

const SHOWREEL_SRC = "https://res.cloudinary.com/vgnnxs1g/video/upload/v1798282712/g68sh1vcizla3ewufjae.mp4";
const SHOWREEL_POSTER = "https://res.cloudinary.com/vgnnxs1g/image/upload/f_auto,q_auto,w_960/v1798282684/tnd0qzkm4njochovjdtg.jpg";

function processVideoDocs(docs) {
  const orderDoc = docs.find((d) => d.id === ORDER_DOC_ID) || {};
  const siteConfig = docs.find((d) => d.id === SITE_CONFIG_DOC_ID) || {};
  const raw = docs.filter((v) => !v.id.startsWith("_"));
  const all = raw.filter((v) => !v.deleted).map(normalizeVideoDoc);
  const isHome = (v) => v.home === true || v.category === "home";
  // homeOrder is its own field so the home strip can be curated without moving a
  // video inside its own section. Videos without it keep their section order and
  // line up after the curated ones.
  const homeOrderOf = (v) => (typeof v.homeOrder === "number" ? v.homeOrder : null);
  const home = all.filter(isHome).sort((a, b) => {
    const ha = homeOrderOf(a);
    const hb = homeOrderOf(b);
    if (ha != null && hb != null) return ha - hb;
    if (ha != null) return -1;
    if (hb != null) return 1;
    return (a.order ?? 0) - (b.order ?? 0);
  });
  const pinned = home.filter((v) => ytId(v.url) === "po4fm-j5pt8").slice(0, 1);
  const rest = home.filter((v) => !pinned.includes(v));
  // Keep top 6 vertical home cards in deliberate curated order; only shuffle the tail.
  const topSix = rest.slice(0, 6);
  const tail = rest.slice(6);
  for (let i = tail.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [tail[i], tail[j]] = [tail[j], tail[i]];
  }
  return { orderDoc, siteConfig, raw, all, home, homeVids: [...pinned, ...topSix, ...tail] };
}

// The showreel autoplays immediately and unlocks sound synchronously on the first
// browser-accepted gesture. It keeps playing smoothly while scrolling the homepage
// and pauses/mutes immediately whenever any portfolio video is opened.
function ShowreelBox({ ar, videoOpen = false, src = SHOWREEL_SRC, poster = SHOWREEL_POSTER }) {
  const videoRef = useRef(null);
  const [muted, setMuted] = useState(true);
  const mutedRef = useRef(true);
  const videoOpenRef = useRef(videoOpen);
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
    videoOpenRef.current = videoOpen;
    const el = videoRef.current;
    if (!el) return;
    if (videoOpen) {
      el.pause();
      el.muted = true;
    } else if (document.visibilityState === "visible") {
      el.muted = mutedRef.current;
      el.play().catch(() => {});
    }
  }, [videoOpen]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    let dead = false;
    let cleaned = false;
    const activationEvents = ["pointerdown", "pointerup", "touchend", "mousedown", "click", "keydown", "scroll"];

    function stopListening() {
      if (cleaned) return;
      cleaned = true;
      activationEvents.forEach((ev) => window.removeEventListener(ev, onInteract, true));
    }

    function goMuted() {
      el.muted = true;
      mutedRef.current = true;
      setMuted(true);
      if (!videoOpenRef.current && document.visibilityState === "visible") {
        el.play().catch(() => {});
      }
    }

    function onInteract(ev) {
      if (dead || userChose.current || cleaned) return;
      if (videoOpenRef.current || document.body.classList.contains("player-open")) return;
      if (ev.type === "pointerdown" && ev.pointerType !== "mouse") return;
      if (ev.type === "scroll" && !(navigator.userActivation && navigator.userActivation.hasBeenActive)) return;
      const target = ev && ev.target && ev.target.closest ? ev.target : null;
      if (target && target.closest(".player-shell, .vid-thumb, .sector-dialog .brand-videos button")) return;
      if (!el.paused && !el.muted && mutedRef.current === false) {
        stopListening();
        return;
      }

      autoUnmutedAt.current = Date.now();
      el.muted = false;
      el.volume = 1;
      const playPromise = el.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise
          .then(() => {
            setTimeout(() => {
              if (dead) return;
              if (videoOpenRef.current || document.body.classList.contains("player-open")) {
                el.pause();
                el.muted = true;
                return;
              }
              if (!el.paused && !el.muted) {
                mutedRef.current = false;
                setMuted(false);
                stopListening();
              } else {
                autoUnmutedAt.current = 0;
                goMuted();
              }
            }, 100);
          })
          .catch(() => {
            if (dead) return;
            autoUnmutedAt.current = 0;
            goMuted();
          });
      }
    }

    if (!videoOpenRef.current) {
      el.muted = false;
      el.volume = 1;
      el.play()
        .then(() => {
          if (dead) return;
          if (videoOpenRef.current) { el.pause(); el.muted = true; return; }
          if (!el.paused && !el.muted) {
            mutedRef.current = false;
            setMuted(false);
            stopListening();
          } else {
            goMuted();
          }
        })
        .catch(() => {
          if (dead) return;
          goMuted();
        });
    }

    const onVis = () => {
      if (document.visibilityState !== "visible") el.pause();
      else if (!videoOpenRef.current) {
        el.muted = mutedRef.current;
        el.play().catch(() => {});
      }
    };

    activationEvents.forEach((ev) => window.addEventListener(ev, onInteract, { capture: true, passive: true }));
    document.addEventListener("visibilitychange", onVis);
    return () => {
      dead = true;
      stopListening();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  function toggleSound(e) {
    if (e && e.stopPropagation) e.stopPropagation();
    const el = videoRef.current;
    if (!el || videoOpenRef.current) return;
    if (Date.now() - autoUnmutedAt.current < 900) return;
    userChose.current = true;
    const next = !mutedRef.current;
    applySound(next);
    if (!next) {
      trackShowreelEvent("unmute");
      el.play().catch(() => {});
    }
  }

  function handleTimeUpdate(e) {
    const el = e.currentTarget;
    if (!el || !el.duration || el.duration < 5) return;
    const pct = (el.currentTime / el.duration) * 100;
    if (pct >= 25) trackShowreelEvent("progress_25");
    if (pct >= 50) trackShowreelEvent("progress_50");
    if (pct >= 92) trackShowreelEvent("progress_100");
  }

  return (
    <div className="showreel-box">
      <video
        ref={videoRef}
        className="showreel-video"
        src={src || SHOWREEL_SRC}
        poster={poster || SHOWREEL_POSTER}
        muted={muted || videoOpen}
        autoPlay={!videoOpen}
        loop
        playsInline
        disableRemotePlayback
        preload="metadata"
        aria-label={ar ? "ريل محمد قباني" : "Mohamed Kbany showreel"}
        onTimeUpdate={handleTimeUpdate}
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

export default function Home({ ar: arPage = false }) {
  const { pathname, hash } = useLocation();
  const ar = Boolean(arPage);
  const lang = ar ? "ar" : "en";
  const prefix = ar ? "/ar" : "";
  const t = (en, arabic) => (ar ? arabic : en);

  const [sector, setSector] = useState(null);
  const [sectorShown, setSectorShown] = useState(18);
  const [sectorVideo, setSectorVideo] = useState(null);
  const [draftOrder, setDraftOrder] = useState(null);
  const [orderMsg, setOrderMsg] = useState("");
  const [savingOrder, setSavingOrder] = useState(false);

  const here = pathname.replace(/^\/ar(?=\/|$)/, "") || "/";
  const langHref = (ar ? (here === "/" ? "/" : here) : "/ar" + (here === "/" ? "" : here)) + (hash || "");

  function rememberLanguage() {
    try { localStorage.setItem("mk_language", ar ? "en" : "ar"); } catch {}
  }

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = ar ? "rtl" : "ltr";
    try { window.dispatchEvent(new Event("mk-lang")); } catch {}
  }, [lang, ar]);

  // Seed instantly from cache (0ms render on repeat/back navigation), then refresh from Firestore.
  const initialProcessed = useMemo(() => {
    const cached = getCachedVideos();
    return cached ? processVideoDocs(cached) : null;
  }, []);

  const [savedOrder, setSavedOrder] = useState(() => initialProcessed?.orderDoc || {});
  const [siteConfig, setSiteConfig] = useState(() => initialProcessed?.siteConfig || {});
  const [homeVids, setHomeVids] = useState(() => initialProcessed?.homeVids || []);
  const [homeBase, setHomeBase] = useState(() => initialProcessed?.home || []);
  const [shownSelection, setShownSelection] = useState(9);
  const [narrowSelection, setNarrowSelection] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(max-width: 650px)");
    const sync = () => setNarrowSelection(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  const [allRaw, setAllRaw] = useState(() => initialProcessed?.raw || []);
  const [library, setLibrary] = useState(() => initialProcessed?.all || []);
  const [logos, setLogos] = useState(() => getCachedLogos() || []);

  const selectors = industryOrder(savedOrder.industries).map((k) => {
    const i = INDUSTRIES.find((x) => x.key === k);
    return [i.key, i.en, i.ar];
  });

  const ownerMode = useOwner();
  const canEditSector = ownerMode;
  const sectorItems = draftOrder || sectorList(library, sector, savedOrder.sectors && savedOrder.sectors[sector]);
  const [brand, setBrand] = useState(null);
  const [playing, setPlaying] = useState(null);
  const [homePlaying, setHomePlaying] = useState(null);
  const [servicesIn, setServicesIn] = useState(false);
  const servicesRef = useRef(null);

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

  function applyDocs(docs) {
    const p = processVideoDocs(docs);
    setSavedOrder(p.orderDoc);
    setSiteConfig(p.siteConfig);
    setAllRaw(p.raw);
    setLibrary(p.all);
    setHomeBase(p.home);
    setHomeVids(p.homeVids);
    const camp = getActiveCampaign();
    initClarity(p.siteConfig?.clarityId, { lang: ar ? "ar" : "en", client: camp.clientTag || camp.utmCampaign || "" });
  }

  function loadHome(force = false) {
    if (force) invalidateVideosCache();
    return fetchVideosDocs({ force }).then(applyDocs).catch(() => {});
  }

  function shiftSector(index, delta) {
    const arr = [...sectorItems];
    [arr[index], arr[index + delta]] = [arr[index + delta], arr[index]];
    setDraftOrder(arr);
    setOrderMsg("");
  }

  function pinSectorTop(index) {
    if (index <= 0) return;
    const arr = [...sectorItems];
    const [picked] = arr.splice(index, 1);
    arr.unshift(picked);
    setDraftOrder(arr);
    setOrderMsg("");
  }

  async function saveSectorOrder() {
    if (!ownerMode || savingOrder) return;
    setSavingOrder(true);
    setOrderMsg("");
    try {
      const { db, setDoc, doc } = await import("../firebase-client");
      const ids = sectorItems.map((v) => v.id);
      const sectors = { ...(savedOrder.sectors || {}), [sector]: ids };
      await setDoc(doc(db, "videos", ORDER_DOC_ID), { category: "_order", sectors }, { merge: true });
      invalidateVideosCache();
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

  useEffect(() => {
    trackVisit();
    loadHome(false);
    fetchLogosDocs().then(setLogos).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  function openSectorModal(key) {
    const found = INDUSTRIES.find((x) => x.key === key);
    trackSectorOpen(key, found ? (ar ? found.ar : found.en) : key);
    setSector(key);
    setSectorShown(18);
    setSectorVideo(null);
    setDraftOrder(null);
    setOrderMsg("");
  }

  function scrollToSection(id) {
    return (e) => {
      e.preventDefault();
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      if (window.location.hash !== `#${id}`) {
        window.history.replaceState(null, "", `${ar ? "/ar" : "/"}#${id}`);
      }
    };
  }

  const stripList = ownerMode ? homeBase : homeVids;
  // The selection grid keeps the curated order exactly: Jad vs Azad first, then
  // every home video by its home order. No shuffle, so the order set in the admin
  // is the order visitors see.
  const selectionCards = useMemo(() => {
    const list = homeBase.filter((v) => v.id !== "home-ad23-selfhost");
    const first = list.find((v) => ytId(v.url) === "po4fm-j5pt8");
    return first ? [first, ...list.filter((v) => v !== first)] : list;
  }, [homeBase]);
  // Jad vs Azad keeps the wide card on top; the grid below starts from the next one.
  const wideCard = selectionCards.find((v) => ytId(v.url) === "po4fm-j5pt8");
  const gridCards = selectionCards.filter((v) => v !== wideCard);
  const visibleCards = gridCards.slice(0, shownSelection);

  const homePlaylist = useMemo(() => {
    const base = selectionCards;
    return base.map((v) => {
      const target = library.find(
        (x) => x.category !== "home" && (x.url === v.url || (ytId(x.url) && ytId(x.url) === ytId(v.url)))
      );
      return target || v;
    });
  }, [selectionCards, library]);

  const ownerList = stripList.filter((x) => x.id !== "home-ad23-selfhost");
  const controlsFor = (v) =>
    ownerMode && v.id !== "home-ad23-selfhost" ? (
      <Suspense fallback={null}>
        <CardControls
          list={ownerList}
          allVideos={allRaw}
          index={ownerList.findIndex((x) => x.id === v.id)}
          onChanged={() => loadHome(true)}
          overlay
        />
      </Suspense>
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
              <a className="btn primary" href="#brief" onClick={scrollToSection("brief")}>
                {t("Request Your Ad (15s Brief)", "اطلب إعلانك (بريف 15 ثانية)")}
              </a>
              <a className="btn" href="#existing" onClick={scrollToSection("existing")}>
                {t("Explore work ↓", "استكشف الأعمال ↓")}
              </a>
              <a
                className="btn cv-btn"
                href="/mohamed_kbany.pdf"
                target="_blank"
                rel="noopener noreferrer"
                onClick={downloadCv}
              >
                {t("Download CV", "تحميل CV")}
              </a>
            </div>
            <ShowreelBox
              ar={ar}
              videoOpen={Boolean(homePlaying || sectorVideo || playing)}
              src={siteConfig.showreelUrl || SHOWREEL_SRC}
              poster={siteConfig.showreelPoster || SHOWREEL_POSTER}
            />
            <div className="svc-gate-wrap">
              <div className="svc-gate-eyebrow">
                <span className="svc-gate-pulse" aria-hidden="true" />
                <span>
                  {t(
                    "Core Specialties — Click to explore",
                    "الأكثر طلباً — اضغط لاستكشاف الأقسام"
                  )}
                </span>
                <span className="svc-gate-down" aria-hidden="true">↓</span>
              </div>
              <div className="svc-gate svc-gate-duo">
                {GATE_SERVICES.map((s) => {
                  const label = ar ? s.ar.short : s.en.short;
                  const meta = GATE_META[s.cat] || {};
                  return (
                    <Link
                      key={s.cat}
                      to={`${prefix}/works/${s.cat}`}
                      className={`svc-gate-item svc-gate-${s.cat}`}
                    >
                      <span className="svc-gate-media">
                        <img src={s.img} alt={label} loading="lazy" decoding="async" />
                        <span className="svc-gate-pill">{ar ? meta.badgeAr : meta.badgeEn}</span>
                      </span>
                      <span className="svc-gate-cap">
                        <span className="svc-gate-num">{s.n}</span>
                        <span className="svc-gate-name">{label}</span>
                        <span className="svc-gate-cta">
                          <span>{ar ? meta.ctaAr : meta.ctaEn}</span>
                          <span className="svc-gate-go" aria-hidden="true">{ar ? "←" : "→"}</span>
                        </span>
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>

        </section>

        <section className="selection" id="work">
          <h2>{t("Selection of My Work", "مختارات من أعمالي")}</h2>
          <p className="hint">
            {t(
              "A glimpse into my creative work. Click any video to watch and swipe through.",
              "لمحة من أعمالي. اضغط على أي فيديو للمشاهدة والتقليب السلس بين الأعمال."
            )}
          </p>
          {ownerMode && (
            <Suspense fallback={null}>
              <OwnerBar category="home" allVideos={allRaw} onChanged={() => loadHome(true)} defaultType="short" />
            </Suspense>
          )}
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
          <div
            className="vid-strip vid-selection-grid"
            style={{
              display: "grid",
              gridTemplateColumns: `repeat(${narrowSelection ? 2 : 3}, minmax(0, 1fr))`,
              gap: narrowSelection ? 10 : 16,
            }}
          >
            {visibleCards.map((v) => (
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
          {shownSelection < gridCards.length && (
            <button
              type="button"
              className="btn primary more-btn"
              onClick={() => setShownSelection((n) => n + 3)}
            >
              {t("View more", "المزيد")}
            </button>
          )}
          <Link className="btn primary" to={`${prefix}/works`}>
            {t("CLICK TO VIEW ALL WORKS", "شاهد كل الأعمال")}
          </Link>
        </section>

        <div className="industry-row">
          <div className="industry-panel">
            <small>{t("BROWSE BY INDUSTRY", "تصفح حسب مجال نشاطك")}</small>
            <h2>{t("What do you sell?", "ما مجال نشاطك؟")}</h2>
            <div className="industry-grid">
              {selectors.map(([key, en, arabic]) => (
                <button key={key} type="button" onClick={() => openSectorModal(key)}>
                  {ar ? arabic : en}
                </button>
              ))}
            </div>
          </div>
        </div>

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
                <img src={opt(l.logo, 160)} alt={l.name || "brand"} width="83" height="83" loading="lazy" decoding="async" />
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
                <img src={s.img} alt={ar ? s.ar.title : s.en.title} loading="lazy" decoding="async" />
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


        <ProcessPackages ar={ar} />

        <QuickBriefBuilder ar={ar} />

        <FaqStrip items={homeFaq} ar={ar} />

        <DirectContact ar={ar} />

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
              <h3>{currentSectorLabel}</h3>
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
              {sectorItems.length === 0 && (
                <p className="modal-empty">
                  {t(
                    "New work for this section is being added — message me on WhatsApp to see the latest samples.",
                    "جارٍ إضافة أحدث أعمال هذا القسم — راسلني على واتساب لمشاهدة أحدث النماذج."
                  )}
                </p>
              )}
              {(canEditSector ? sectorItems : sectorItems.slice(0, sectorShown)).map((v, index) => (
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
                        onClick={() => pinSectorTop(index)}
                        aria-label={t("Move to top", "انقل للأول")}
                      >
                        Top
                      </button>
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

            {!canEditSector && sectorItems.length > sectorShown && (
              <div style={{ display: "flex", justifyContent: "center", margin: "12px 0 4px" }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setSectorShown((n) => n + 18)}
                >
                  {t("Load more work", "عرض المزيد من الأعمال")}
                </button>
              </div>
            )}

            <div className="modal-cta-bar">
              <a
                className="btn primary"
                href={sectorWaHref}
                target="_blank"
                rel="noreferrer"
                onClick={() => trackWhatsappClick("sector_modal", { sector, label: currentSectorLabel })}
              >
                {t(`Request a ${currentSectorLabel} Ad`, `اطلب إعلان لمجال ${currentSectorLabel}`)}
              </a>
              <Link className="btn" to={`${prefix}/industries/${sector}`} onClick={() => setSector(null)}>
                {t("Full Industry Page →", "صفحة المجال الكاملة ←")}
              </Link>
            </div>
          </div>
        </div>
      )}

      {sectorVideo && (
        <Suspense fallback={null}>
          <PlayerOverlay
            video={sectorVideo}
            playlist={sectorItems}
            suggestions={[]}
            onClose={() => setSectorVideo(null)}
            onPick={(v) => setSectorVideo(v)}
          />
        </Suspense>
      )}

      {homePlaying && (
        <Suspense fallback={null}>
          <PlayerOverlay
            video={homePlaying}
            playlist={homePlaylist}
            suggestions={homeSuggestions(homePlaying)}
            onClose={() => setHomePlaying(null)}
            onPick={(v) => setHomePlaying(v)}
          />
        </Suspense>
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
              <h3>{brand.name}</h3>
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

            {!canEditSector && sectorItems.length > sectorShown && (
              <div style={{ display: "flex", justifyContent: "center", margin: "12px 0 4px" }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setSectorShown((n) => n + 18)}
                >
                  {t("Load more work", "عرض المزيد من الأعمال")}
                </button>
              </div>
            )}

            <div className="modal-cta-bar">
              <a
                className="btn primary"
                href={brandWaHref}
                target="_blank"
                rel="noreferrer"
                onClick={() => trackWhatsappClick("brand_modal", { brandName: brand.name || "" })}
              >
                {t(`Want work like ${brand.name}?`, `عايز شغل مشابه لـ ${brand.name}؟`)}
              </a>
              <Link className="btn" to={`${prefix}/works`} onClick={() => setBrand(null)}>
                {t("All Works", "كل الأعمال")}
              </Link>
            </div>
          </div>
        </div>
      )}

      {brand && playing && (
        <Suspense fallback={null}>
          <PlayerOverlay
            video={playing}
            playlist={brandVideosResolved}
            suggestions={brandVideosResolved.filter((u) => u.url !== playing.url).slice(0, 3)}
            onClose={() => setPlaying(null)}
            onPick={(v) => setPlaying(v)}
          />
        </Suspense>
      )}
    </>
  );
}

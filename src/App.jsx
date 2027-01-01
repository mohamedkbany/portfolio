import { BrowserRouter, Routes, Route, Navigate, Link, useLocation, useNavigate } from "react-router-dom";
import { Suspense, createElement, lazy, useEffect, useState } from "react";
import { ADMIN_EMAIL } from "./firebase-meta";
import Home from "./pages/Home";
import pageMetadata from "./page-metadata.json";
import { consumeOwnerRedirect, startOwnerAutoSignIn } from "./ownerTools";
import { startHeartbeat, startSessionClock, startScrollTracking, setTrackingOptOut, trackWhatsappClick, trackRouteChange, setOwnerAuthRef } from "./analytics";
import { getPreloadedWorks, getPreloadedIndustry } from "./routePreload";

const LazyWorks = lazy(() => import("./pages/Works"));
const LazyIndustryPage = lazy(() => import("./pages/IndustryPage"));
const Admin = lazy(() => import("./pages/Admin"));
const OwnerNotifications = lazy(() => import("./OwnerNotifications"));

function WorksRoute(props) {
  return createElement(getPreloadedWorks() || LazyWorks, props);
}

function IndustryRoute(props) {
  return createElement(getPreloadedIndustry() || LazyIndustryPage, props);
}

const WA = "https://wa.me/201025510624?text=Hello!%20I'm%20interested%20in%20professional%20video%20editing%20services.";

// Top navigation shared by the home page and the works pages.
// Hash links land on the home sections; clicking them on the same page scrolls smoothly.
export function SiteNav({ ar = false }) {
  const { pathname } = useLocation();
  const base = ar ? "/ar" : "";
  const home = ar ? "/ar" : "/";

  function onHashClick(id) {
    return (e) => {
      if (pathname === home) {
        e.preventDefault();
        const el = document.getElementById(id);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
        if (window.location.hash !== `#${id}`) {
          window.history.replaceState(null, "", `${home}#${id}`);
        }
      }
    };
  }

  return (
    <nav className="site-nav" aria-label={ar ? "التنقل في الموقع" : "Site"}>
      <Link to={`${base}/works`}>{ar ? "الأعمال" : "Work"}</Link>
      <Link to={`${home}#services`} onClick={onHashClick("services")}>{ar ? "الخدمات" : "Services"}</Link>
      <Link to={`${home}#contact`} onClick={onHashClick("contact")}>{ar ? "تواصل" : "Contact"}</Link>
    </nav>
  );
}

function WhatsAppFloat() {
  const { pathname, search } = useLocation();
  const [ar, setAr] = useState(() => {
    try { return document.documentElement.dir === "rtl" || localStorage.getItem("mk_language") === "ar"; } catch { return false; }
  });
  useEffect(() => {
    const sync = () => setAr(document.documentElement.dir === "rtl");
    window.addEventListener("mk-lang", sync);
    sync();
    return () => window.removeEventListener("mk-lang", sync);
  }, []);
  const cat = (pathname.match(/^\/(?:ar\/)?works\/([a-z]+)/) || [])[1];
  const indFromPath = (pathname.match(/^\/(?:ar\/)?industries\/([a-z]+)/) || [])[1];
  const indFromQuery = (() => {
    try { return new URLSearchParams(search).get("sector") || ""; } catch { return ""; }
  })();
  const ind = indFromPath || indFromQuery;
  const namesEn = { ai: "AI video", motion: "motion graphics", editing: "video editing", tv: "TV ad" };
  const namesAr = { ai: "إعلانات الذكاء الاصطناعي", motion: "الموشن جرافيك", editing: "مونتاج الفيديو", tv: "الإعلانات التلفزيونية" };
  const indEn = { perfume: "perfume", pharmacy: "pharmacy", occasions: "Gulf National Days & seasonal", trends: "social media trends", beauty: "beauty & skincare", fashion: "fashion", sports: "sports", electronics: "electronics", food: "food & drinks", ugc: "AI UGC" };
  const indAr = { perfume: "العطور", pharmacy: "الصيدليات", occasions: "المناسبات والأعياد", trends: "التريندات", beauty: "التجميل", fashion: "الأزياء", sports: "الرياضة", electronics: "الإلكترونيات", food: "الأكل والمشروبات", ugc: "UGC" };
  const href = ind && indEn[ind]
    ? `https://wa.me/201025510624?text=${encodeURIComponent(
        ar
          ? `مرحباً محمد! شفت أعمال إعلانات ${indAr[ind]} على موقعك وعايز نعمل إعلان لبراندنا.`
          : `Hello! I saw your ${indEn[ind]} video ads on your portfolio and I'd love an ad for my brand.`
      )}`
    : cat && namesEn[cat]
      ? `https://wa.me/201025510624?text=${encodeURIComponent(
          ar
            ? `مرحباً محمد! شفت شغلك في ${namesAr[cat]} على البورتفوليو ومهتم نعمل مشروع مشابه.`
            : `Hello! I saw your ${namesEn[cat]} work on your portfolio and I'm interested.`
        )}`
      : ar
        ? `https://wa.me/201025510624?text=${encodeURIComponent("مرحباً محمد! مهتم بخدمات إعلانات الفيديو والمونتاج والذكاء الاصطناعي.")}`
        : WA;
  return (
    <a
      className="wa-float"
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label={ar ? "تواصل عبر واتساب" : "Chat on WhatsApp"}
      onClick={() => trackWhatsappClick("float_wa", { sector: ind || "", label: ind ? (ar ? indAr[ind] : indEn[ind]) : cat || "home" })}
    >
      <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.2 14.2c-.2.6-1.2 1.2-1.7 1.2-.4.1-1 .1-1.6-.1-.4-.1-.9-.3-1.5-.5-2.6-1.1-4.3-3.8-4.4-4-.1-.2-1.1-1.4-1.1-2.7s.7-1.9 1-2.2c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .6l-.4.6-.5.5c-.2.2-.3.4-.1.7.2.3.8 1.4 1.8 2.2 1.3 1.1 2.3 1.5 2.6 1.6.3.1.5.1.7-.1l.9-1.1c.2-.3.4-.2.7-.1l1.9.9c.3.1.5.2.5.4.1.1.1.7-.1 1.3z"/></svg>
      <span className="wa-label">{ar ? "واتساب" : "WhatsApp"}</span>
    </a>
  );
}

export { WA, WhatsAppFloat };

export const ADMIN_HOST = "mk-admin-7f3a9c.vercel.app";
const isAdminHost =
  window.location.hostname === ADMIN_HOST ||
  window.location.hostname.startsWith("mk-admin-7f3a9c-");

// Arriving from the admin app (?from=admin) or exclusion link (?notrack=1):
// persist opt-out in localStorage + cookie and strip the param so shared links never leak it.
let justExcludedNotice = false;
try {
  const q = new URLSearchParams(window.location.search);
  let strip = false;
  if (q.get("from") === "admin") {
    sessionStorage.setItem("mk_from_admin", "1");
    setTrackingOptOut(true);
    q.delete("from");
    strip = true;
  }
  if (q.get("notrack") === "1") {
    setTrackingOptOut(true);
    justExcludedNotice = true;
    q.delete("notrack");
    strip = true;
  }
  if (strip) {
    const clean = window.location.pathname + (q.toString() ? "?" + q.toString() : "") + window.location.hash;
    window.history.replaceState(null, "", clean);
  }
} catch {}

consumeOwnerRedirect();

function fromAdmin() {
  try { return sessionStorage.getItem("mk_from_admin") === "1"; } catch { return false; }
}

export function AdminPill() {
  const [showExcluded, setShowExcluded] = useState(justExcludedNotice);
  useEffect(() => {
    if (!showExcluded) return undefined;
    const t = setTimeout(() => setShowExcluded(false), 5000);
    return () => clearTimeout(t);
  }, [showExcluded]);
  return (
    <>
      {showExcluded && (
        <div
          role="status"
          style={{ position: "fixed", top: 14, left: "50%", transform: "translateX(-50%)", zIndex: 9999, background: "linear-gradient(135deg,#0f766e,#14b8a6)", color: "#fff", padding: "11px 18px", borderRadius: 12, fontWeight: 700, fontSize: 13.5, boxShadow: "0 8px 26px rgba(0,0,0,.45)", textAlign: "center", maxWidth: "92vw" }}
        >
          🛡 تم استبعاد هذا الجهاز نهائياً من الإحصائيات والإشعارات
        </div>
      )}
      {fromAdmin() && (
        <a
          href="https://mk-admin-7f3a9c.vercel.app"
          style={{ position: "fixed", bottom: 18, left: 16, zIndex: 9998, background: "linear-gradient(135deg,#7c3aed,#a855f7)", color: "#fff", padding: "11px 18px", borderRadius: 999, fontWeight: 700, fontSize: 14, boxShadow: "0 8px 30px rgba(0,0,0,.45)", textDecoration: "none" }}
        >
          ← Back to Admin
        </a>
      )}
    </>
  );
}

function normalizePath(p) {
  return p && p.length > 1 ? p.replace(/\/+$/, "") : p || "/";
}

function PageMetadata() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    const cleanPath = normalizePath(pathname);
    const m = pageMetadata.find((p) => p.path === cleanPath);
    if (m) {
      document.title = m.title;
      const enPath = m.lang === "en" ? m.path : m.alt;
      const arPath = m.lang === "ar" ? m.path : m.alt;
      const content = {
        description: m.description,
        "og:locale": m.lang === "ar" ? "ar_AR" : "en_US",
        "og:title": m.title,
        "og:description": m.description,
        "og:url": location.origin + cleanPath,
        "twitter:title": m.title,
        "twitter:description": m.description,
      };
      Object.entries(content).forEach(([key, value]) =>
        document.querySelector(`meta[name="${key}"],meta[property="${key}"]`)?.setAttribute("content", value)
      );
      document.querySelector('link[rel="canonical"]')?.setAttribute("href", location.origin + cleanPath);
      document.querySelector('link[rel="alternate"][hreflang="en"]')?.setAttribute("href", location.origin + enPath);
      document.querySelector('link[rel="alternate"][hreflang="ar"]')?.setAttribute("href", location.origin + arPath);
      document.querySelector('link[rel="alternate"][hreflang="x-default"]')?.setAttribute("href", location.origin + enPath);
    }
    trackRouteChange(cleanPath + (search || ""), m ? m.title : document.title);
  }, [pathname, search]);
  return null;
}

const AR_PATHS = {
  "/": "/ar",
  "/works": "/ar/works",
  "/works/ai": "/ar/works/ai",
  "/works/motion": "/ar/works/motion",
  "/works/editing": "/ar/works/editing",
  "/works/tv": "/ar/works/tv",
  "/industries/perfume": "/ar/industries/perfume",
  "/industries/pharmacy": "/ar/industries/pharmacy",
  "/industries/occasions": "/ar/industries/occasions",
  "/industries/trends": "/ar/industries/trends",
  "/industries/beauty": "/ar/industries/beauty",
  "/industries/fashion": "/ar/industries/fashion",
  "/industries/sports": "/ar/industries/sports",
  "/industries/electronics": "/ar/industries/electronics",
  "/industries/food": "/ar/industries/food",
  "/industries/ugc": "/ar/industries/ugc",
};

function ArabicRedirect() {
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    const cleanPath = normalizePath(pathname);
    if (cleanPath === "/ar" || cleanPath.startsWith("/ar/")) return;
    const to = AR_PATHS[cleanPath];
    if (!to) return;
    let saved = null;
    try { saved = localStorage.getItem("mk_language"); } catch {}
    const asked = new URLSearchParams(search).get("lang");
    const browserAr = (((navigator.languages && navigator.languages[0]) || navigator.language || "en") + "").toLowerCase().startsWith("ar");
    const want = asked === "ar" || asked === "en" ? asked : saved === "ar" || saved === "en" ? saved : browserAr ? "ar" : "en";
    if (want !== "ar") return;
    const q = new URLSearchParams(search);
    q.delete("lang");
    const qs = q.toString();
    navigate(to + (qs ? "?" + qs : "") + hash, { replace: true });
  }, [pathname, search, hash, navigate]);
  return null;
}

function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const id = hash.slice(1);
      const timer = setTimeout(() => {
        const el = document.getElementById(id);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
      return () => clearTimeout(timer);
    }
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    return undefined;
  }, [pathname, hash]);
  return null;
}

function isKnownOwnerDevice() {
  try {
    return (
      localStorage.getItem("mk_owner_known") === "1" ||
      localStorage.getItem("mk_owner_tools") === "1" ||
      localStorage.getItem("mk_optout") === "1"
    );
  } catch {
    return false;
  }
}

export default function App() {
  const needsAuthGate = isAdminHost || fromAdmin() || window.location.pathname === "/owner-access" || window.location.hash.includes("id_token=");
  const [authReady, setAuthReady] = useState(!needsAuthGate);
  const [isOwner, setIsOwner] = useState(false);

  useEffect(() => {
    let active = true;
    const startTracking = (owner = false) => {
      if (window.location.hash.includes("id_token=")) { setTrackingOptOut(true); return; }
      const q = new URLSearchParams(window.location.search);
      if (q.get("notrack") === "1") setTrackingOptOut(true);
      if (q.get("track") === "1" && !owner) setTrackingOptOut(false);
      startHeartbeat();
      startSessionClock();
      startScrollTracking();
    };

    // Fast path for 99.9% of external portfolio visitors:
    // Never download Firebase Auth (~100 KB) or full Firestore (~420 KB) on public visits!
    if (!needsAuthGate && !isKnownOwnerDevice()) {
      startTracking(false);
      return () => { active = false; };
    }

    import("./firebase")
      .then(({ auth }) => {
        setOwnerAuthRef(auth);
        return auth.authStateReady().then(() => auth);
      })
      .then((auth) => {
        if (!active) return;
        const u = auth.currentUser;
        const owner = Boolean(u?.emailVerified && u.email?.toLowerCase() === ADMIN_EMAIL);
        if (owner) {
          try { localStorage.setItem("mk_owner_known", "1"); } catch {}
          setTrackingOptOut(true);
          setIsOwner(true);
        }
        if (!isAdminHost && fromAdmin() && !owner && !sessionStorage.getItem("mk_owner_tried")) {
          sessionStorage.setItem("mk_owner_tried", "1");
          startOwnerAutoSignIn();
          return;
        }
        setAuthReady(true);
        startTracking(owner);
      })
      .catch(() => {
        if (active) {
          setAuthReady(true);
          startTracking(false);
        }
      });
    return () => { active = false; };
  }, []);

  if (!authReady) return null;
  if (window.location.hash.includes("id_token=")) {
    return <Suspense fallback={null}><Admin /></Suspense>;
  }
  return (
    <BrowserRouter>
      <PageMetadata />
      <ArabicRedirect />
      <ScrollManager />
      {!isAdminHost && isOwner && window.location.pathname !== "/owner-access" && (
        <Suspense fallback={null}><OwnerNotifications /></Suspense>
      )}
      <Suspense fallback={null}>
        <Routes>
          {isAdminHost && <Route path="*" element={<Admin />} />}
          {!isAdminHost && <Route path="/owner-access" element={<Admin />} />}
          {!isAdminHost && <Route path="/admin-218405" element={<Navigate to="/" replace />} />}
          <Route
            path="*"
            element={
              <Routes>
                <Route path="/" element={<><main><Home /></main><WhatsAppFloat /><AdminPill /></>} />
                <Route path="/ar" element={<><main><Home ar /></main><WhatsAppFloat /><AdminPill /></>} />
                <Route path="/works" element={<><WorksRoute hub /><WhatsAppFloat /><AdminPill /></>} />
                <Route path="/ar/works" element={<><WorksRoute hub ar /><WhatsAppFloat /><AdminPill /></>} />
                <Route path="/works/:cat" element={<><WorksRoute /><WhatsAppFloat /><AdminPill /></>} />
                <Route path="/ar/works/:cat" element={<><WorksRoute ar /><WhatsAppFloat /><AdminPill /></>} />
                <Route path="/industries/:sector" element={<><IndustryRoute /><WhatsAppFloat /><AdminPill /></>} />
                <Route path="/ar/industries/:sector" element={<><IndustryRoute ar /><WhatsAppFloat /><AdminPill /></>} />
              </Routes>
            }
          />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

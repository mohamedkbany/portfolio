// Lightweight, privacy-safe Google Analytics 4 (GA4) loader & event bridge.
// Never loads on the admin host, /owner-access, preview/local domains, bots,
// owner sessions, or opted-out devices.
import { GA4_ID } from "./siteConfig";
import { isLikelyBot } from "./pushNotify";

const PROD_HOST = "mohamedkbany.vercel.app";
let ga4LoadedId = null;
let lastTrackedPath = "";

export function isValidGa4Id(id) {
  return /^G-[A-Z0-9]{6,20}$/i.test(String(id || "").trim());
}

function ga4BlockedByEnv() {
  try {
    if (typeof window === "undefined" || typeof document === "undefined") return true;
    if (window.__mkGa4Disabled) return true;
    if (isLikelyBot()) return true;
    const host = window.location.hostname || "";
    if (host !== PROD_HOST || window.location.pathname === "/owner-access") return true;
    if (sessionStorage.getItem("mk_optout_session") === "1") return true;
    if (localStorage.getItem("mk_optout") === "1") return true;
    if (/(?:^|;\s*)mk_optout=1(?:;|$)/.test(document.cookie || "")) return true;
    return false;
  } catch {
    return true;
  }
}

function cleanParams(params = {}) {
  const out = {};
  for (const [k, v] of Object.entries(params || {})) {
    if (v === undefined || v === null || v === "") continue;
    if (typeof v === "boolean") out[k] = v ? 1 : 0;
    else if (typeof v === "number") out[k] = Number.isFinite(v) ? v : 0;
    else out[k] = String(v).slice(0, 120);
  }
  return out;
}

export function initGa4(dynamicId, extra = {}) {
  try {
    if (ga4BlockedByEnv()) return;
    const raw = dynamicId !== undefined ? dynamicId : GA4_ID;
    const id = String(raw || "").trim().toUpperCase();
    if (!isValidGa4Id(id)) return;
    if (window[`ga-disable-${id}`]) return;

    if (ga4LoadedId !== id) {
      ga4LoadedId = id;
      window.dataLayer = window.dataLayer || [];
      if (typeof window.gtag !== "function") {
        window.gtag = function gtag() {
          window.dataLayer.push(arguments);
        };
      }
      window.gtag("js", new Date());
      window.gtag("config", id, {
        send_page_view: false,
        anonymize_ip: true,
        allow_google_signals: true,
      });

      const existing = document.querySelector(`script[data-mk-ga4="${id}"]`);
      if (!existing) {
        const s = document.createElement("script");
        s.async = true;
        s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
        s.dataset.mkGa4 = id;
        document.head.appendChild(s);
      }
    }

    if (extra && (extra.client || extra.lang)) {
      window.gtag(
        "set",
        "user_properties",
        cleanParams({
          preferred_lang: extra.lang || "",
          client_tag: extra.client || "",
        })
      );
    }

    // Send the initial page_view once GA4 is ready (deduped against SPA route transitions).
    const fullPath = window.location.pathname + window.location.search;
    if (fullPath && lastTrackedPath !== fullPath) {
      lastTrackedPath = fullPath;
      window.gtag(
        "event",
        "page_view",
        cleanParams({
          page_path: fullPath,
          page_location: window.location.href,
          page_title: document.title || "",
          language: extra.lang || (document.documentElement.lang === "ar" ? "ar" : "en"),
        })
      );
    }
  } catch {}
}

export function ga4PageView(path, title = "") {
  try {
    if (ga4BlockedByEnv()) return;
    if (!ga4LoadedId || typeof window.gtag !== "function") return;
    if (window[`ga-disable-${ga4LoadedId}`]) return;
    const cleanPath = String(path || window.location.pathname + window.location.search);
    if (!cleanPath || lastTrackedPath === cleanPath) return;
    lastTrackedPath = cleanPath;
    window.gtag(
      "event",
      "page_view",
      cleanParams({
        page_path: cleanPath,
        page_location: window.location.origin + cleanPath,
        page_title: title || document.title || "",
        language: document.documentElement.lang === "ar" ? "ar" : "en",
      })
    );
  } catch {}
}

export function ga4Event(name, params = {}) {
  try {
    if (ga4BlockedByEnv()) return;
    if (!ga4LoadedId || typeof window.gtag !== "function") return;
    if (window[`ga-disable-${ga4LoadedId}`]) return;
    const eventName = String(name || "").trim();
    if (!eventName) return;
    window.gtag(
      "event",
      eventName,
      cleanParams({
        page_path: window.location.pathname,
        language: document.documentElement.lang === "ar" ? "ar" : "en",
        ...params,
      })
    );
  } catch {}
}

export function disableGa4() {
  try {
    if (typeof window === "undefined") return;
    window.__mkGa4Disabled = true;
    if (ga4LoadedId) window[`ga-disable-${ga4LoadedId}`] = true;
    if (GA4_ID) window[`ga-disable-${GA4_ID}`] = true;
  } catch {}
}

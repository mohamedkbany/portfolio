// Lightweight, privacy-safe Microsoft Clarity loader.
// Never loads on the admin host, /owner-access, owner sessions, or opted-out devices.
import { isOwnerSession, trackingDisabled } from "./analytics";
import { CLARITY_ID } from "./siteConfig";

let clarityLoadedId = null;

function isValidClarityId(id) {
  return /^[a-z0-9]{6,24}$/i.test(String(id || "").trim());
}

export function initClarity(dynamicId = "", tags = {}) {
  try {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    if (trackingDisabled() || isOwnerSession()) return;
    const id = String(dynamicId || CLARITY_ID || "").trim();
    if (!isValidClarityId(id)) return;

    if (clarityLoadedId !== id) {
      clarityLoadedId = id;
      (function (c, l, a, r, i, t, y) {
        c[a] =
          c[a] ||
          function () {
            (c[a].q = c[a].q || []).push(arguments);
          };
        t = l.createElement(r);
        t.async = 1;
        t.src = "https://www.clarity.ms/tag/" + i;
        y = l.getElementsByTagName(r)[0];
        if (y && y.parentNode) y.parentNode.insertBefore(t, y);
        else l.head.appendChild(t);
      })(window, document, "clarity", "script", id);
    }

    if (typeof window.clarity === "function") {
      Object.entries(tags).forEach(([k, v]) => {
        if (v) window.clarity("set", k, String(v));
      });
    }
  } catch {}
}

export function tagClarity(key, value) {
  try {
    if (trackingDisabled() || isOwnerSession()) return;
    if (typeof window !== "undefined" && typeof window.clarity === "function" && value) {
      window.clarity("set", key, String(value));
    }
  } catch {}
}

// Instant 24/7 phone push notifications via same-origin Vercel /api/notify relay
// (zero CORS, zero iOS Safari keepalive drops, zero mobile ISP blocking)
// + native OS Browser/PWA notifications when Admin is open/installed.

const ADMIN_URL = "https://mk-admin-7f3a9c.vercel.app";

export function isLikelyBot() {
  try {
    if (typeof navigator === "undefined") return true;
    if (navigator.webdriver) return true;
    const ua = navigator.userAgent || "";
    if (!ua) return true;
    // Note: /^WhatsApp\// catches WhatsApp's non-browser link-preview scraper ONLY,
    // without blocking real human visitors using WhatsApp's in-app browser (which starts with Mozilla/).
    if (/^WhatsApp\//i.test(ua)) return true;
    return /bot|crawl|spider|slurp|facebookexternalhit|facebot|slackbot|telegrambot|discordbot|linkedinbot|twitterbot|applebot|googlebot|bingbot|lighthouse|headlesschrome|prerender|phantomjs|puppeteer|playwright/i.test(
      ua
    );
  } catch {
    return false;
  }
}

export function isValidTopic(topic) {
  return /^[A-Za-z0-9_-]{6,64}$/.test(String(topic || "").trim());
}

export function generateSecretTopic() {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = new Uint8Array(12);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  let rand = "";
  for (let i = 0; i < bytes.length; i++) rand += chars[bytes[i] % chars.length];
  return `kbany-${rand}`;
}

export function shouldSendPushKind(cfg, kind) {
  if (kind === "test") return true;
  if (!cfg || !cfg.pushEnabled) return false;
  const map = {
    visit: cfg.pushVisits !== false,
    client_visit: cfg.pushClientLinks !== false,
    exit_summary: cfg.pushExitReport !== false,
    whatsapp: cfg.pushWhatsapp !== false,
    package: cfg.pushWhatsapp !== false,
    brief: cfg.pushBriefs !== false,
    cv: cfg.pushCv !== false,
    video_view: cfg.pushViews === true,
  };
  return !!map[kind];
}

export function sendPhonePush(cfg, { kind, title, message, priority = 3, tags = [] }) {
  try {
    if (isLikelyBot()) return;
    if (!shouldSendPushKind(cfg, kind)) return;

    const topic = String(cfg?.ntfyTopic || "").trim();
    if (!isValidTopic(topic)) return;

    const payload = {
      topic,
      kind,
      title: String(title || "بورتفوليو محمد قباني").slice(0, 140),
      message: String(message || "").slice(0, 500),
      priority,
      tags,
    };

    const onVercelSite =
      typeof window !== "undefined" &&
      (window.location.hostname === "mohamedkbany.vercel.app" ||
        window.location.hostname.endsWith(".vercel.app"));

    if (onVercelSite) {
      // Primary: same-origin Vercel serverless relay (/api/notify) — 100% reliable on iOS Safari & Android!
      const bodyStr = JSON.stringify(payload);
      let beaconSent = false;
      if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
        try {
          beaconSent = navigator.sendBeacon("/api/notify", new Blob([bodyStr], { type: "text/plain;charset=UTF-8" }));
        } catch {}
      }
      if (!beaconSent) {
        fetch("/api/notify", {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=UTF-8" },
          body: bodyStr,
          keepalive: true,
        }).catch(() => {});
      }
      return;
    }

    // Localhost fallback: direct simple-request POST to ntfy.sh (text/plain avoids CORS preflight).
    fetch("https://ntfy.sh", {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify({
        topic,
        title: payload.title,
        message: payload.message || payload.title,
        priority,
        click: ADMIN_URL,
        ...(tags.length ? { tags } : {}),
      }),
    }).catch(() => {});
  } catch {}
}

export async function sendTestPhonePush(topic) {
  const clean = String(topic || "").trim();
  if (!isValidTopic(clean)) {
    throw new Error("Invalid channel name (use 6–64 English letters, numbers, - or _).");
  }
  const res = await fetch("https://ntfy.sh", {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=UTF-8" },
    body: JSON.stringify({
      topic: clean,
      title: "🔔 إشعار تجريبي — بورتفوليو قباني",
      message: "تم ربط إشعارات الهاتف بنجاح! أي زيارة أو بريف أو نقرة واتساب هتوصلك هنا فوراً.",
      priority: 4,
      click: ADMIN_URL,
      tags: ["bell", "white_check_mark"],
    }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return true;
}

export async function requestOsNotificationPermission() {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  if (Notification.permission === "granted") return "granted";
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission || "denied";
  }
}

export function showOsNotification(title, body) {
  try {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission !== "granted") return;
    const opts = {
      body: String(body || ""),
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag: "kbany-live-alert",
      renotify: true,
      data: { url: window.location.href },
    };
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.ready
        .then((reg) => {
          if (reg && reg.showNotification) return reg.showNotification(title, opts);
          new Notification(title, opts);
        })
        .catch(() => {
          try { new Notification(title, opts); } catch {}
        });
    } else {
      new Notification(title, opts);
    }
  } catch {}
}

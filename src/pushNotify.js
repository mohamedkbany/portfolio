// Instant 24/7 phone push notifications (works even when the browser & admin app are closed)
// via ntfy.sh (Android & iOS free native app) + optional Vercel /api/notify (Telegram/server-side)
// + native OS Browser/PWA notifications when Admin is open/installed.

const ADMIN_URL = "https://mk-admin-7f3a9c.vercel.app";

export function isLikelyBot() {
  try {
    if (typeof navigator === "undefined") return true;
    if (navigator.webdriver) return true;
    const ua = navigator.userAgent || "";
    if (!ua) return true;
    return /bot|crawl|spider|slurp|facebookexternalhit|facebot|whatsapp|slackbot|telegrambot|discordbot|linkedinbot|twitterbot|applebot|googlebot|bingbot|lighthouse|headlesschrome|prerender|phantomjs|puppeteer|playwright/i.test(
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
  if (!cfg || !cfg.pushEnabled) return false;
  const map = {
    visit: cfg.pushVisits !== false,
    client_visit: cfg.pushClientLinks !== false,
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
    const topic = String(cfg?.ntfyTopic || "").trim();
    const canNtfy = shouldSendPushKind(cfg, kind) && isValidTopic(topic);

    if (canNtfy) {
      fetch("https://ntfy.sh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic,
          title: String(title || "Portfolio Alert").slice(0, 120),
          message: String(message || "").slice(0, 500),
          priority,
          click: ADMIN_URL,
          tags,
        }),
        keepalive: true,
      }).catch(() => {});
    }

    // Optional server-side relay on Vercel (for Telegram Bot or hidden NTFY_TOPIC env var).
    if (
      typeof window !== "undefined" &&
      window.location.hostname === "mohamedkbany.vercel.app" &&
      shouldSendPushKind(cfg, kind)
    ) {
      fetch("/api/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          title: String(title || "").slice(0, 120),
          message: String(message || "").slice(0, 500),
          priority,
        }),
        keepalive: true,
      }).catch(() => {});
    }
  } catch {}
}

export async function sendTestPhonePush(topic) {
  const clean = String(topic || "").trim();
  if (!isValidTopic(clean)) {
    throw new Error("Invalid channel name (use 6–64 English letters, numbers, - or _).");
  }
  const res = await fetch("https://ntfy.sh", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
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

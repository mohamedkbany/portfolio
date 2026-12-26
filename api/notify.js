// Vercel Serverless Function (/api/notify):
// Reliably delivers 24/7 phone push notifications server-to-server (zero CORS,
// zero iOS Safari keepalive drops, zero mobile ISP/ad-blocker blocking) to ntfy.sh
// (reading live config from Firestore videos/_siteConfig) and optional Telegram Bot.

const ADMIN_URL = "https://mk-admin-7f3a9c.vercel.app";
const SITE_CONFIG_URL =
  "https://firestore.googleapis.com/v1/projects/mohamedkbany-portfolio/databases/(default)/documents/videos/_siteConfig";

let cachedCfg = null;
let cachedAt = 0;
const CACHE_TTL_MS = 20000;

function readField(f) {
  if (!f || typeof f !== "object") return undefined;
  if ("stringValue" in f) return f.stringValue;
  if ("booleanValue" in f) return Boolean(f.booleanValue);
  if ("integerValue" in f) return Number(f.integerValue);
  if ("doubleValue" in f) return Number(f.doubleValue);
  if ("arrayValue" in f) return (f.arrayValue.values || []).map(readField);
  return undefined;
}

async function loadSiteConfig(force = false) {
  if (!force && cachedCfg && Date.now() - cachedAt < CACHE_TTL_MS) {
    return cachedCfg;
  }
  try {
    const r = await fetch(SITE_CONFIG_URL, { headers: { Accept: "application/json" } });
    if (!r.ok) return cachedCfg || {};
    const doc = await r.json();
    const fields = doc && doc.fields ? doc.fields : {};
    const parsed = {};
    for (const [k, v] of Object.entries(fields)) parsed[k] = readField(v);
    cachedCfg = parsed;
    cachedAt = Date.now();
    return parsed;
  } catch {
    return cachedCfg || {};
  }
}

function shouldSendKind(cfg, kind) {
  if (kind === "test") return true;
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

function isValidTopic(t) {
  return /^[A-Za-z0-9_-]{6,64}$/.test(String(t || "").trim());
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.status(405).json({ ok: false, error: "method_not_allowed" });
    return;
  }

  try {
    const raw =
      typeof req.body === "string"
        ? JSON.parse(req.body || "{}")
        : req.body && typeof req.body === "object"
          ? req.body
          : {};

    const kind = String(raw.kind || "visit").slice(0, 32);
    const title = String(raw.title || "بورتفوليو محمد قباني").slice(0, 140);
    const message = String(raw.message || "").slice(0, 500);
    const priority = Math.min(5, Math.max(1, Number(raw.priority) || 3));
    const tags = Array.isArray(raw.tags) ? raw.tags.map((x) => String(x).slice(0, 32)).slice(0, 4) : [];

    const cfg = await loadSiteConfig(kind === "test");
    if (!shouldSendKind(cfg, kind)) {
      res.status(200).json({ ok: true, delivered: false, reason: "disabled_for_kind" });
      return;
    }

    const topic = String(process.env.NTFY_TOPIC || cfg.ntfyTopic || "").trim();
    const tgToken = process.env.TELEGRAM_BOT_TOKEN || "";
    const tgChat = process.env.TELEGRAM_CHAT_ID || "";

    const results = { ntfy: false, telegram: false };

    if (isValidTopic(topic)) {
      const ntfyPayload = {
        topic,
        title,
        message: message || title,
        priority,
        click: ADMIN_URL,
        ...(tags.length ? { tags } : {}),
      };
      const nr = await fetch("https://ntfy.sh", {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify(ntfyPayload),
      });
      results.ntfy = nr.ok;
    }

    if (tgToken && tgChat) {
      const text = `${title}\n${message}\n${ADMIN_URL}`;
      const tr = await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: tgChat,
          text,
          disable_web_page_preview: true,
        }),
      });
      results.telegram = tr.ok;
    }

    res.status(200).json({ ok: true, delivered: results.ntfy || results.telegram, results });
  } catch (err) {
    res.status(200).json({ ok: false, error: String(err?.message || "relay_failed") });
  }
}

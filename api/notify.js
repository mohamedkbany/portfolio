// Vercel Serverless Function (/api/notify):
// Same-origin server-to-server push relay to ntfy.sh (and optional Telegram Bot).
// Avoids Firestore REST API (which can hit 429) and avoids browser CORS/iOS Safari keepalive drops.

const ADMIN_URL = "https://mk-admin-7f3a9c.vercel.app";

function isAllowedTopic(t) {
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

    const title = String(raw.title || "بورتفوليو محمد قباني").slice(0, 140);
    const message = String(raw.message || "").slice(0, 500);
    const priority = Math.min(5, Math.max(1, Number(raw.priority) || 3));
    const tags = Array.isArray(raw.tags)
      ? raw.tags.map((x) => String(x).slice(0, 32)).slice(0, 4)
      : [];

    const envTopic = String(process.env.NTFY_TOPIC || "").trim();
    const clientTopic = String(raw.topic || "").trim();
    // Only allow env-configured topic or private kbany-* channel topics.
    const topic = envTopic || (/^kbany-[A-Za-z0-9_-]{6,56}$/i.test(clientTopic) ? clientTopic : "");

    const tgToken = process.env.TELEGRAM_BOT_TOKEN || "";
    const tgChat = process.env.TELEGRAM_CHAT_ID || "";

    const results = { ntfy: false, telegram: false };

    if (isAllowedTopic(topic)) {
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

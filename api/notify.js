// Optional Vercel Serverless Function (/api/notify) for server-side phone notifications
// via Telegram Bot (TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID) or private NTFY_TOPIC env var.
// Safely returns 204 when no server env vars are configured.

const ADMIN_URL = "https://mk-admin-7f3a9c.vercel.app";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).end();
    return;
  }

  const tgToken = process.env.TELEGRAM_BOT_TOKEN || "";
  const tgChat = process.env.TELEGRAM_CHAT_ID || "";
  const envNtfy = process.env.NTFY_TOPIC || "";

  if ((!tgToken || !tgChat) && !envNtfy) {
    res.status(204).end();
    return;
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const title = String(body.title || "Portfolio Alert").slice(0, 120);
    const message = String(body.message || "").slice(0, 500);
    const priority = Math.min(5, Math.max(1, Number(body.priority) || 3));

    const tasks = [];

    if (tgToken && tgChat) {
      const text = `${title}\n${message}\n${ADMIN_URL}`;
      tasks.push(
        fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: tgChat,
            text,
            disable_web_page_preview: true,
          }),
        })
      );
    }

    if (envNtfy) {
      tasks.push(
        fetch("https://ntfy.sh", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            topic: envNtfy,
            title,
            message,
            priority,
            click: ADMIN_URL,
          }),
        })
      );
    }

    await Promise.allSettled(tasks);
    res.status(200).json({ ok: true });
  } catch {
    res.status(200).json({ ok: false });
  }
}

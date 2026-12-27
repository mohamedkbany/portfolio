import { useMemo, useState } from "react";
import { eventSession, quarantinedSessions } from "../traffic-policy";
import { thumb, ytId, thumbFallback } from "../youtube";
import { INDUSTRIES, SITE_CONFIG_DOC_ID } from "../sectors";
import { copyText, GA4_DASHBOARD_URL } from "../siteConfig";
import {
  DAY,
  buildDemandStats,
  buildVisitorJourneys,
  cleanEvents,
  dayKey,
  extractBriefs,
  relTime,
  slugifyCampaign,
  todaySummary,
  tsOf,
} from "../adminAnalytics";

const SITE_BASE = "https://mohamedkbany.vercel.app";
const SAVED_LINKS_KEY = "mk_saved_client_links_v1";

function BarChart({ data, label }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="chart">
      <p className="chart-label">{label}</p>
      <div className="bars">
        {data.map((d) => (
          <div key={d.key} className="bar-col" title={`${d.key}: ${d.value}`}>
            <span className="bar-val">{d.value || ""}</span>
            <div className="bar" style={{ height: `${Math.max(2, (d.value / max) * 100)}%` }} />
            <span className="bar-day">{d.key.length > 6 ? d.key.slice(5) : d.key}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function LineChart({ data, label }) {
  const W = 700, H = 180, P = 8;
  const max = Math.max(1, ...data.map((d) => d.value));
  const pts = data.map((d, i) => [
    P + (i * (W - 2 * P)) / Math.max(1, data.length - 1),
    H - P - (d.value / max) * (H - 2 * P - 20),
  ]);
  const line = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
  const area = line + ` L${pts[pts.length - 1][0].toFixed(1)} ${H - P} L${pts[0][0].toFixed(1)} ${H - P} Z`;
  return (
    <div className="chart">
      <p className="chart-label">{label}</p>
      <svg viewBox={`0 0 ${W} ${H + 18}`} className="line-chart" preserveAspectRatio="none">
        <defs>
          <linearGradient id="lc-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2dd4bf" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#2dd4bf" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={area} fill="url(#lc-fill)" stroke="none" />
        <path d={line} fill="none" stroke="#2dd4bf" strokeWidth="2.5" />
        {pts.map((p, i) => (
          <circle key={i} cx={p[0]} cy={p[1]} r="3.5" fill="#0b0b13" stroke="#2dd4bf" strokeWidth="2" />
        ))}
        {data.map((d, i) => (
          <text key={d.key} x={pts[i][0]} y={H + 12} textAnchor="middle" className="lc-day">
            {d.key.slice(5)}
          </text>
        ))}
      </svg>
    </div>
  );
}

function last14(events, type) {
  const out = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (let i = 13; i >= 0; i--) {
    const start = today.getTime() - i * DAY;
    const key = dayKey(start);
    const value = events.filter((e) => e.type === type && tsOf(e) >= start && tsOf(e) < start + DAY).length;
    out.push({ key, value });
  }
  return out;
}

const SOURCE_NAMES = {
  linkedin: "LinkedIn",
  whatsapp: "WhatsApp",
  cv: "CV",
  x: "X (Twitter)",
  twitter: "X (Twitter)",
  instagram: "Instagram",
  behance: "Behance",
  email: "Email",
};

function ClientLinkBuilder({ ar, campaignHits }) {
  const t = (en, arabic) => (ar ? arabic : en);
  const [clientName, setClientName] = useState("");
  const [channel, setChannel] = useState("whatsapp");
  const [targetPath, setTargetPath] = useState("/ar");
  const [copiedId, setCopiedId] = useState("");
  const [savedLinks, setSavedLinks] = useState(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(SAVED_LINKS_KEY) || "[]");
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  });

  const slug = slugifyCampaign(clientName);
  const generatedUrl = slug
    ? `${SITE_BASE}${targetPath}?client=${encodeURIComponent(slug)}&utm_source=${encodeURIComponent(channel)}&utm_campaign=${encodeURIComponent(slug)}`
    : `${SITE_BASE}${targetPath}?utm_source=${encodeURIComponent(channel)}`;

  async function copyAndSave() {
    const ok = await copyText(generatedUrl);
    if (ok) {
      setCopiedId("main");
      setTimeout(() => setCopiedId(""), 2200);
    }
    if (slug) {
      const entry = {
        id: `${slug}-${Date.now()}`,
        slug,
        label: clientName.trim(),
        channel,
        targetPath,
        url: generatedUrl,
        createdAt: Date.now(),
      };
      const next = [entry, ...savedLinks.filter((x) => x.url !== generatedUrl)].slice(0, 15);
      setSavedLinks(next);
      try { localStorage.setItem(SAVED_LINKS_KEY, JSON.stringify(next)); } catch {}
    }
  }

  function deleteSaved(id) {
    const next = savedLinks.filter((x) => x.id !== id);
    setSavedLinks(next);
    try { localStorage.setItem(SAVED_LINKS_KEY, JSON.stringify(next)); } catch {}
  }

  return (
    <div className="panel">
      <h4>🎯 {t("Smart Client Tracking Link Builder", "مولّد روابط العملاء الذكية")}</h4>
      <p className="muted" style={{ marginBottom: 12 }}>
        {t(
          "Create a personalized link before sending your portfolio to any client. The moment they open it, you get a dedicated alert and see every video they watch.",
          "اعمل رابط مخصص قبل ما تبعت البورتفوليو لأي عميل أو شركة — أول ما يفتحه هيجيلك إشعار باسمه وتعرف اتفرج على إيه بالمللي."
        )}
      </p>

      <div className="add-form">
        <input
          placeholder={t("Client / Campaign name (e.g. AlMajed_Oud)", "اسم العميل أو الشركة (مثلاً: عطور_الماجد أو Riyadh_Agency)")}
          value={clientName}
          onChange={(e) => setClientName(e.target.value)}
        />
        <select value={targetPath} onChange={(e) => setTargetPath(e.target.value)}>
          <option value="/ar">{t("Home (Arabic)", "الرئيسية (عربي)")}</option>
          <option value="/">{t("Home (English)", "الرئيسية (إنجليزي)")}</option>
          <option value="/ar/works/ai">{t("AI Works (AR)", "أعمال الذكاء الاصطناعي (عربي)")}</option>
          <option value="/ar/works/motion">{t("Motion Works (AR)", "أعمال الموشن (عربي)")}</option>
          <option value="/ar/works/editing">{t("Editing Works (AR)", "أعمال المونتاج (عربي)")}</option>
          {INDUSTRIES.map((ind) => (
            <option key={ind.key} value={`/ar/industries/${ind.key}`}>
              {ar ? `مجال: ${ind.ar}` : `Industry: ${ind.en}`}
            </option>
          ))}
        </select>
        <select value={channel} onChange={(e) => setChannel(e.target.value)}>
          <option value="whatsapp">WhatsApp</option>
          <option value="linkedin">LinkedIn</option>
          <option value="instagram">Instagram</option>
          <option value="email">Email</option>
          <option value="x">X / Twitter</option>
        </select>
        <button type="button" className="btn primary" onClick={copyAndSave}>
          {copiedId === "main" ? t("Copied ✓", "تم النسخ ✓") : t("Copy & Track Link", "نسخ وحفظ الرابط")}
        </button>
      </div>

      <div className="generated-url-box" dir="ltr">
        <code>{generatedUrl}</code>
      </div>

      {savedLinks.length > 0 && (
        <div className="saved-links-list">
          <p className="muted" style={{ margin: "10px 0 6px" }}>
            {t("Recent client links (live visits from last 30 days):", "آخر روابط العملاء (عدد الفتحات المسجلة):")}
          </p>
          {savedLinks.map((item) => {
            const hits = campaignHits.get(item.slug.toLowerCase()) || 0;
            return (
              <div key={item.id} className="saved-link-row">
                <div className="saved-link-info">
                  <strong>🎯 {item.label}</strong>
                  <span className="muted">
                    {item.channel} · {item.targetPath} ·{" "}
                    <b style={{ color: hits > 0 ? "#37d67a" : "#9a9aa8" }}>
                      {hits} {t("opens", "فتحة")}
                    </b>
                  </span>
                </div>
                <div className="saved-link-actions">
                  <button
                    type="button"
                    className="btn"
                    onClick={async () => {
                      await copyText(item.url);
                      setCopiedId(item.id);
                      setTimeout(() => setCopiedId(""), 1800);
                    }}
                  >
                    {copiedId === item.id ? "✓" : t("Copy", "نسخ")}
                  </button>
                  <button type="button" className="btn danger" onClick={() => deleteSaved(item.id)}>
                    ✕
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function LeadsAnalyticsView({ events, videos, logos, cvViews, refreshedAt, ar }) {
  const t = (en, arabic) => (ar ? arabic : en);
  const [now] = useState(() => Date.now());
  const [journeyFilter, setJourneyFilter] = useState("all");
  const [showAllVideos, setShowAllVideos] = useState(false);
  const [copiedBriefId, setCopiedBriefId] = useState("");

  const shown = useMemo(() => cleanEvents(events), [events]);
  const quarantined = useMemo(() => quarantinedSessions(events), [events]);
  const journeys = useMemo(() => buildVisitorJourneys(events, ar), [events, ar]);
  const briefs = useMemo(() => extractBriefs(events, ar), [events, ar]);
  const demand = useMemo(() => buildDemandStats(events, ar), [events, ar]);

  const todayNums = useMemo(() => todaySummary(events, now), [events, now]);
  const yNums = useMemo(() => todaySummary(events, now - DAY), [events, now]);

  const visits = shown.filter((e) => e.type === "visit");
  const totalWaClicks = shown.filter((e) => e.type === "whatsapp_click").length;
  const videoViews = videos.reduce((a, v) => a + (v.views || 0), 0);
  const brandOpens = logos.reduce((a, l) => a + (l.views || 0), 0);
  const online = new Set(shown.filter((e) => now - tsOf(e) < 5 * 60000).map((e) => eventSession(e))).size;

  const hotCount = journeys.filter((j) => j.tier === "hot").length;
  const filteredJourneys = journeys.filter((j) => {
    if (journeyFilter === "hot") return j.tier === "hot";
    if (journeyFilter === "wa") return j.whatsappClicks.length > 0 || j.briefs.length > 0;
    if (journeyFilter === "gulf") return j.isGulf;
    if (journeyFilter === "client") return !!j.clientTag;
    return true;
  });

  const sourceMap = {};
  visits.forEach((e) => {
    const k = (String(e.source || "direct").trim() || "direct").toLowerCase();
    const label = SOURCE_NAMES[k] || e.source || "Direct";
    const s = (sourceMap[k] = sourceMap[k] || { key: k, label, count: 0, last: 0 });
    s.count += 1;
    s.last = Math.max(s.last, tsOf(e));
  });
  const sourceRows = Object.values(sourceMap).sort((a, b) => b.count - a.count);

  const activeVideos = videos.filter((v) => !v.id.startsWith("_") && !v.deleted);
  const siteConfig = videos.find((v) => v.id === SITE_CONFIG_DOC_ID) || {};
  const clarityUrl = siteConfig.clarityId
    ? `https://clarity.microsoft.com/projects/view/${siteConfig.clarityId}/dashboard`
    : "https://clarity.microsoft.com/";
  const topVideos = [...activeVideos].sort((a, b) => (b.views || 0) - (a.views || 0));

  const watchByVideo = {};
  shown
    .filter((e) => e.type === "video_watch")
    .forEach((e) => {
      const k = e.videoId || "?";
      const w = (watchByVideo[k] = watchByVideo[k] || { title: e.title || k, n: 0, secs: 0, done: 0, cont: 0 });
      w.n += 1;
      w.secs += e.seconds || 0;
      if (e.completed) w.done += 1;
      if (e.followed) w.cont += 1;
    });
  const watchRows = Object.values(watchByVideo).sort((a, b) => b.n - a.n).slice(0, 12);

  const ownEvents = events.filter((e) => e.ownerDevice).sort((a, b) => tsOf(b) - tsOf(a)).slice(0, 8);

  return (
    <div>
      <div className="view-head">
        <h3>📊 {t("Leads & Analytics", "العملاء والتحليلات")}</h3>
        <div className="order-actions" style={{ marginTop: 0 }}>
          <a className="btn" href={GA4_DASHBOARD_URL} target="_blank" rel="noreferrer">
            📊 {t("Google Analytics", "جوجل أناليتكس")} ↗
          </a>
          <a className="btn" href={clarityUrl} target="_blank" rel="noreferrer">
            🔍 {t("Clarity Replays", "تسجيلات Clarity")} ↗
          </a>
          <a
            className="btn"
            href="https://search.google.com/search-console?resource_id=https%3A%2F%2Fmohamedkbany.vercel.app%2F"
            target="_blank"
            rel="noreferrer"
          >
            🔎 {t("Search Console", "نتائج جوجل")} ↗
          </a>
        </div>
      </div>
      <p className="muted" style={{ marginBottom: 12 }}>
        {t("Updated", "آخر تحديث")} {refreshedAt} · {t("Recent 800 events", "آخر 800 حدث (سريع وموفر)")}
      </p>

      {/* Today Cairo Strip */}
      <div className="panel today-panel">
        <h4>{t("Today (Cairo time)", "ملخص اليوم (بتوقيت القاهرة)")}</h4>
        <div className="cards">
          <div className="card today-main" style={{ borderColor: "#a855f7" }}>
            <span>{t("Video views today", "مشاهدات اليوم")}</span>
            <strong>{todayNums.views}</strong>
          </div>
          <div className="card">
            <span>{t("Visits today", "زيارات اليوم")}</span>
            <strong>{todayNums.visits}</strong>
          </div>
          <div className="card" style={{ borderColor: "#25d366" }}>
            <span>💬 {t("WhatsApp clicks", "نقرات واتساب")}</span>
            <strong style={{ color: "#37d67a" }}>{todayNums.whatsapp}</strong>
          </div>
          <div className="card" style={{ borderColor: "#f59e0b" }}>
            <span>🔥 {t("Briefs today", "بريف جديد")}</span>
            <strong style={{ color: "#fbbf24" }}>{todayNums.briefs}</strong>
          </div>
          <div className="card">
            <span>📄 {t("CV downloads", "تحميل CV")}</span>
            <strong>{todayNums.cv}</strong>
          </div>
          <div className="card live">
            <span>{t("Online Now", "أونلاين الآن")}</span>
            <strong>{online}</strong>
            <em>LIVE</em>
          </div>
        </div>
        <p className="muted">
          {t("Yesterday:", "أمس:")} {yNums.visits} {t("visits", "زيارة")} · {yNums.views} {t("views", "مشاهدة")} ·{" "}
          {yNums.whatsapp} {t("WhatsApp", "واتساب")} · {yNums.briefs} {t("briefs", "بريف")} · {yNums.cv} CV.
        </p>
      </div>

      {/* Briefs Inbox */}
      <div className="panel">
        <div className="view-head">
          <h4>🔥 {t("Submitted 15s Briefs", "طلبات البريف السريع الواردة")} ({briefs.length})</h4>
        </div>
        {briefs.length === 0 ? (
          <p className="muted">
            {t(
              "No briefs submitted yet. Whenever a visitor uses the 15-second brief builder on the site, their full project requirements appear here immediately (even before they hit send on WhatsApp).",
              "لا توجد طلبات بريف بعد — أول ما أي عميل يستخدم أداة البريف السريع على الموقع، هتظهر تفاصيل مشروعه كاملة هنا فوراً مع تنبيه صوتي."
            )}
          </p>
        ) : (
          <div className="briefs-inbox">
            {briefs.slice(0, 20).map((b) => {
              const summary = `${b.industryLabel} | ${b.serviceLabel} | ${b.marketLabel}${b.brandName ? ` | ${b.brandName}` : ""}${b.notes ? ` | ${b.notes}` : ""}`;
              return (
                <div key={b.id} className="journey-card is-hot">
                  <div className="journey-top">
                    <span className="lead-pill hot">🔥 {b.industryLabel}</span>
                    <span className="lead-pill">{b.serviceLabel}</span>
                    <span className="lead-pill">{b.marketLabel}</span>
                    {b.clientTag && <span className="lead-pill client">🎯 {b.clientTag}</span>}
                    <span className="feed-time" style={{ marginInlineStart: "auto" }}>
                      {relTime(b.at, ar)}
                    </span>
                  </div>
                  <div className="journey-body">
                    {b.brandName && (
                      <p>
                        <strong>{t("Brand:", "البراند:")}</strong> {b.brandName}
                      </p>
                    )}
                    {b.notes && (
                      <p>
                        <strong>{t("Notes:", "ملاحظات:")}</strong> {b.notes}
                      </p>
                    )}
                    <p className="muted">
                      {b.country ? `${b.country}${b.city ? ` (${b.city})` : ""}` : t("Unknown location", "موقع غير محدد")}
                      {b.device ? ` · ${b.device}` : ""}
                    </p>
                  </div>
                  <div className="journey-actions">
                    <button
                      type="button"
                      className="btn"
                      onClick={async () => {
                        await copyText(summary);
                        setCopiedBriefId(b.id);
                        setTimeout(() => setCopiedBriefId(""), 1800);
                      }}
                    >
                      {copiedBriefId === b.id ? t("Copied ✓", "تم النسخ ✓") : t("Copy Summary", "نسخ الملخص")}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Hot Leads & Visitor Journeys */}
      <div className="panel">
        <div className="view-head">
          <h4>🧭 {t("Visitor Journeys & Hot Leads", "رحلات الزوار والعملاء الساخنون")}</h4>
          <span className="muted">
            🔥 {hotCount} {t("hot leads", "عميل ساخن")} · {journeys.length} {t("visitors", "زائر")}
          </span>
        </div>
        <div className="cat-tabs" style={{ marginTop: 8, marginBottom: 14 }}>
          {[
            ["all", t("All Visitors", "الكل")],
            ["hot", `🔥 ${t("Hot Leads", "الساخنون فقط")} (${hotCount})`],
            ["wa", `💬 ${t("WhatsApp / Brief", "واتساب / بريف")}`],
            ["gulf", `🌍 ${t("Gulf Markets", "دول الخليج")}`],
            ["client", `🎯 ${t("Client Links", "روابط العملاء")}`],
          ].map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              className={journeyFilter === k ? "tab active" : "tab"}
              onClick={() => setJourneyFilter(k)}
            >
              {lbl}
            </button>
          ))}
        </div>

        {filteredJourneys.length === 0 ? (
          <p className="muted">{t("No visitors match this filter yet.", "لا يوجد زوار مطابقون لهذا الفلتر حالياً.")}</p>
        ) : (
          <div className="journeys-list">
            {filteredJourneys.slice(0, 25).map((j) => (
              <div key={j.visitorId} className={`journey-card is-${j.tier}`}>
                <div className="journey-top">
                  <span className={`lead-pill ${j.tier}`}>
                    {j.tier === "hot" ? "🔥" : j.tier === "warm" ? "⚡" : "👀"} {j.score}/100
                  </span>
                  <strong>
                    {j.country || t("Visitor", "زائر")}
                    {j.city ? ` · ${j.city}` : ""}
                  </strong>
                  <span className="muted">
                    {j.device}
                    {j.os ? ` (${j.os})` : ""} · {SOURCE_NAMES[j.source.toLowerCase()] || j.source}
                  </span>
                  {j.clientTag && <span className="lead-pill client">🎯 {j.clientTag}</span>}
                  <span className="feed-time" style={{ marginInlineStart: "auto" }}>
                    {relTime(j.lastAt, ar)}
                  </span>
                </div>

                <div className="journey-tags">
                  {j.topSectors.map((sec) => (
                    <span key={sec} className="jtag sector">📂 {sec}</span>
                  ))}
                  {j.topCats.map((c) => (
                    <span key={c} className="jtag cat">🎬 {c}</span>
                  ))}
                  {j.packageList.map((p) => (
                    <span key={p} className="jtag pkg">📦 {p}</span>
                  ))}
                  {j.whatsappClicks.length > 0 && (
                    <span className="jtag wa">
                      💬 {t("WhatsApp", "واتساب")} ({j.whatsappClicks.length})
                      {j.whatsappClicks[0].label ? `: ${j.whatsappClicks[0].label}` : ""}
                    </span>
                  )}
                  {j.briefs.length > 0 && <span className="jtag hot">🔥 {t("Brief sent", "أرسل بريف")}</span>}
                  {j.cvDownloads > 0 && <span className="jtag cv">📄 CV</span>}
                  {j.maxScroll >= 50 && <span className="jtag">↕ {j.maxScroll}%</span>}
                  {j.reelEvents.has("unmute") && <span className="jtag">🔊 {t("Showreel", "الشوريل")}</span>}
                </div>

                {j.videoList.length > 0 && (
                  <p className="journey-vids">
                    <strong>{t("Watched:", "شاهد:")}</strong>{" "}
                    {j.videoList
                      .slice(0, 5)
                      .map((v) => `${v.title}${v.seconds ? ` (${v.seconds}s${v.completed ? " ✓" : ""})` : ""}`)
                      .join(" · ")}
                    {j.videoList.length > 5 ? ` +${j.videoList.length - 5}` : ""}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Smart Client Link Builder */}
      <ClientLinkBuilder ar={ar} campaignHits={demand.campaignHits} />

      {/* Industry Demand + WhatsApp Drivers */}
      <div className="admin-two-col">
        <div className="panel">
          <h4>📂 {t("Most Demanded Industries", "أكثر المجالات طلباً من الزوار")}</h4>
          {demand.topSectors.length === 0 ? (
            <p className="muted">{t("Sector clicks will appear here as visitors browse.", "ستظهر هنا أكثر المجالات اللي الزوار بيضغطوا عليها.")}</p>
          ) : (
            demand.topSectors.map((s) => (
              <div key={s.key} className="top-row compact">
                <div className="top-info"><strong>{s.label}</strong></div>
                <span className="top-views">{s.count} {t("opens", "فتحة")}</span>
              </div>
            ))
          )}
        </div>

        <div className="panel">
          <h4>💬 {t("Top WhatsApp & Package Drivers", "أكثر ما يحقق نقرات واتساب وباقات")}</h4>
          {demand.topWhatsapp.length === 0 && demand.topPackages.length === 0 ? (
            <p className="muted">{t("WhatsApp clicks & package taps appear here live.", "ستظهر هنا الفيديوهات والباقات اللي تجلب نقرات واتساب.")}</p>
          ) : (
            <>
              {demand.topWhatsapp.map((w) => (
                <div key={w.label} className="top-row compact">
                  <div className="top-info"><strong>💬 {w.label}</strong></div>
                  <span className="top-views">{w.count}</span>
                </div>
              ))}
              {demand.topPackages.map((p) => (
                <div key={p.label} className="top-row compact">
                  <div className="top-info"><strong>📦 {p.label}</strong></div>
                  <span className="top-views">{p.count}</span>
                </div>
              ))}
            </>
          )}
        </div>
      </div>

      {/* Totals & Charts */}
      <div className="cards">
        <div className="card"><span>{t("Recent Visits", "إجمالي الزيارات (الأخيرة)")}</span><strong>{visits.length}</strong></div>
        <div className="card"><span>{t("Total Video Views", "إجمالي المشاهدات")}</span><strong>{videoViews}</strong></div>
        <div className="card"><span>{t("WhatsApp Clicks", "نقرات واتساب")}</span><strong>{totalWaClicks}</strong></div>
        <div className="card"><span>{t("Brand Opens", "فتحات البراندات")}</span><strong>{brandOpens}</strong></div>
        <div className="card"><span>{t("CV Downloads", "تحميلات CV")}</span><strong>{cvViews}</strong></div>
        <div className="card"><span>{t("Active Videos", "الفيديوهات الفعّالة")}</span><strong>{activeVideos.length}</strong></div>
      </div>

      <div className="admin-two-col">
        <div className="panel">
          <h4>{t("Daily Visits (14 days)", "الزيارات اليومية (آخر 14 يوم)")}</h4>
          <LineChart data={last14(shown, "visit")} label={t("Real visits", "زيارات حقيقية")} />
        </div>
        <div className="panel">
          <h4>{t("Measured Views (14 days)", "المشاهدات الحقيقية (آخر 14 يوم)")}</h4>
          <BarChart data={last14(shown, "video_view")} label={t("5s+ active views", "مشاهدة +5 ثواني")} />
        </div>
      </div>

      {/* Traffic Sources & Top Videos */}
      <div className="admin-two-col">
        <div className="panel">
          <h4>🌐 {t("Traffic Sources", "مصادر الزيارات")}</h4>
          {sourceRows.length === 0 && <p className="muted">{t("No visits yet.", "لا توجد زيارات بعد.")}</p>}
          {sourceRows.map((s) => (
            <div key={s.key} className="top-row compact">
              <div className="top-info">
                <strong>{s.label}</strong>
                <span className="muted">{relTime(s.last, ar)}</span>
              </div>
              <span className="top-views">{s.count}</span>
            </div>
          ))}
        </div>

        <div className="panel">
          <h4>⏱ {t("Watch Depth per Video", "متوسط مدة المشاهدة")}</h4>
          {watchRows.length === 0 && <p className="muted">{t("No watch data yet.", "لا توجد بيانات مشاهدة بعد.")}</p>}
          {watchRows.map((w) => (
            <div key={w.title} className="top-row compact">
              <div className="top-info">
                <strong>{w.title}</strong>
                <span className="muted">
                  {w.n}× · {t("avg", "متوسط")} {Math.round(w.secs / w.n)}s
                </span>
              </div>
              <span className="top-views">{Math.round((w.done / w.n) * 100)}% ✓</span>
            </div>
          ))}
        </div>
      </div>

      {/* Top 5 Videos + Expandable All Videos Table */}
      <div className="panel">
        <div className="view-head">
          <h4>🏆 {t("Top Performing Videos", "أعلى الفيديوهات مشاهدة")}</h4>
          <button type="button" className="btn" onClick={() => setShowAllVideos((s) => !s)}>
            {showAllVideos ? t("Show Top 5", "أعلى 5 فقط") : t(`Show All (${topVideos.length})`, `عرض الكل (${topVideos.length})`)}
          </button>
        </div>
        {(showAllVideos ? topVideos : topVideos.slice(0, 5)).map((v, i) => (
          <div key={v.id} className="top-row">
            <span className="rank">#{i + 1}</span>
            {thumb(v.url) && <img src={thumb(v.url)} onError={thumbFallback} alt="" />}
            <div className="top-info">
              <strong>{v.title || ytId(v.url)}</strong>
              <span className="muted">{v.category} · {v.type}</span>
            </div>
            <span className="top-views">{v.views || 0}</span>
          </div>
        ))}
      </div>

      {/* Quarantined & Owner Visits (collapsible) */}
      <div className="panel">
        <details>
          <summary style={{ cursor: "pointer", fontWeight: 600 }}>
            🛡 {t("Traffic Review Queue & Own Visits", "فلتر البوتات وزياراتك الشخصية")} ({quarantined.size})
          </summary>
          <div style={{ marginTop: 12 }}>
            <p className="muted">
              {t(
                "Flagged rapid-burst sessions are automatically excluded from visitor metrics.",
                "الجلسات السريعة المشبوهة (بوتات) تُستبعد تلقائياً من الإحصائيات."
              )}
            </p>
            {[...quarantined].map((id) => {
              const rows = events.filter((e) => eventSession(e) === id);
              const flag = rows.find((e) => e.type === "session_quarantine");
              const opens = rows.filter((e) => e.type === "video_open");
              return (
                <p key={id} className="muted" style={{ marginTop: 6 }}>
                  • {flag?.visitorId || id} — {opens.length} opens ({flag?.reason || "burst"})
                </p>
              );
            })}
            {ownEvents.length > 0 && (
              <div style={{ marginTop: 12 }}>
                <p className="muted"><strong>{t("Your own recorded visits:", "زياراتك التجريبية:")}</strong></p>
                {ownEvents.map((e) => (
                  <p key={e.id} className="muted">• {e.type} · {e.page || "/"} · {relTime(tsOf(e), ar)}</p>
                ))}
              </div>
            )}
          </div>
        </details>
      </div>
    </div>
  );
}

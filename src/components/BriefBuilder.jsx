import { useState } from "react";
import { INDUSTRIES } from "../sectors";
import {
  EMAIL,
  PHONE_DISPLAY,
  BOOKING_URL,
  BRIEF_SERVICES,
  BRIEF_MARKETS,
  ENGAGEMENT_PACKAGES,
  buildBriefMessage,
  waLink,
  mailtoLink,
  defaultWaLink,
  copyText,
} from "../siteConfig";

export default function BriefBuilder({
  ar = false,
  selectedPackage,
  onPackageChange,
  refVideo,
  onClearRefVideo,
  onDownloadCv,
}) {
  const t = (en, arabic) => (ar ? arabic : en);
  const [service, setService] = useState("ai");
  const [industry, setIndustry] = useState(ar ? "العطور" : "Perfume");
  const [market, setMarket] = useState("ksa");
  const [brandName, setBrandName] = useState("");
  const [note, setNote] = useState("");
  const [copiedEmail, setCopiedEmail] = useState(false);

  const pkg = selectedPackage || "monthly";

  const industryChoices = [
    ...INDUSTRIES.map((i) => (ar ? i.ar : i.en)),
    t("Other", "مجال آخر"),
  ];

  // Keep selected industry in sync when switching languages cleanly.
  const activeIndustry = industryChoices.includes(industry) ? industry : industryChoices[0];

  const message = buildBriefMessage({
    ar,
    service,
    industry: activeIndustry,
    pkg,
    market,
    brandName,
    note,
    refVideo,
  });

  const waHref = waLink(message);
  const mailHref = mailtoLink(
    ar ? "طلب مشروع فيديو جديد" : "New Video Project Brief",
    message
  );

  async function copyEmail() {
    const ok = await copyText(EMAIL);
    if (ok) {
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2400);
    } else {
      window.location.href = mailHref;
    }
  }

  return (
    <section className="home-contact brief-hub" id="contact">
      <p className="kicker">{t("CONTACT & QUICK BRIEF", "تواصل وابدأ مشروعك")}</p>
      <h2>{t("Let’s Work Together", "لنعمل معاً")}</h2>
      <p className="hint">
        {t(
          "Pick a few options below to build a clear project brief in 30 seconds — then send it straight to WhatsApp or Email.",
          "اختار تفاصيل مشروعك في 30 ثانية وهتتجهّزلك رسالة مرتبة تقدر تبعتها بضغطة واحدة على واتساب أو الإيميل."
        )}
      </p>

      <div className="contact-hub-grid">
        <div className="brief-card">
          <div className="brief-head">
            <h3>{t("30-Second Project Brief", "جهّز بريف مشروعك في 30 ثانية")}</h3>
            <span className="brief-speed">{t("Instant WhatsApp / Email", "إرسال فوري عبر واتساب أو الإيميل")}</span>
          </div>

          {refVideo && (
            <div className="brief-ref-pill">
              <span>
                {t("Reference video:", "فيديو مرجعي:")} <strong>{refVideo}</strong>
              </span>
              <button type="button" onClick={onClearRefVideo} aria-label={t("Remove reference", "إزالة المرجع")}>
                ✕
              </button>
            </div>
          )}

          <div className="brief-group">
            <label className="brief-label">{t("1. What do you need?", "1. نوع الفيديو المطلوب")}</label>
            <div className="brief-pills">
              {BRIEF_SERVICES.map((s) => (
                <button
                  type="button"
                  key={s.key}
                  aria-pressed={service === s.key}
                  className={"brief-pill" + (service === s.key ? " active" : "")}
                  onClick={() => setService(s.key)}
                >
                  {ar ? s.ar : s.en}
                </button>
              ))}
            </div>
          </div>

          <div className="brief-group">
            <label className="brief-label">{t("2. Your industry", "2. مجال نشاطك")}</label>
            <div className="brief-pills">
              {industryChoices.map((ind) => (
                <button
                  type="button"
                  key={ind}
                  aria-pressed={activeIndustry === ind}
                  className={"brief-pill" + (activeIndustry === ind ? " active" : "")}
                  onClick={() => setIndustry(ind)}
                >
                  {ind}
                </button>
              ))}
            </div>
          </div>

          <div className="brief-group">
            <label className="brief-label">{t("3. Project scope", "3. حجم / نظام العمل")}</label>
            <div className="brief-pills">
              {ENGAGEMENT_PACKAGES.map((p) => (
                <button
                  type="button"
                  key={p.key}
                  aria-pressed={pkg === p.key}
                  className={"brief-pill" + (pkg === p.key ? " active" : "")}
                  onClick={() => onPackageChange && onPackageChange(p.key)}
                >
                  {ar ? p.ar.title : p.en.title}
                </button>
              ))}
            </div>
          </div>

          <div className="brief-group">
            <label className="brief-label">{t("4. Target market", "4. السوق المستهدف")}</label>
            <div className="brief-pills">
              {BRIEF_MARKETS.map((m) => (
                <button
                  type="button"
                  key={m.key}
                  aria-pressed={market === m.key}
                  className={"brief-pill" + (market === m.key ? " active" : "")}
                  onClick={() => setMarket(m.key)}
                >
                  {ar ? m.ar : m.en}
                </button>
              ))}
            </div>
          </div>

          <div className="brief-inputs">
            <input
              type="text"
              className="brief-input"
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder={t("Brand or company name (optional)", "اسم البراند أو الشركة (اختياري)")}
              aria-label={t("Brand name", "اسم البراند")}
            />
            <input
              type="text"
              className="brief-input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t("Goal, deadline, or short note (optional)", "الهدف أو موعد التسليم أو ملاحظة قصيرة (اختياري)")}
              aria-label={t("Project notes", "ملاحظات المشروع")}
            />
          </div>

          <div className="brief-preview" aria-label={t("Message preview", "معاينة الرسالة")}>
            <small>{t("Message preview", "معاينة الرسالة الجاهزة")}</small>
            <pre>{message}</pre>
          </div>

          <div className="brief-send-row">
            <a className="btn primary brief-wa-btn" href={waHref} target="_blank" rel="noreferrer">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
                <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.2 14.2c-.2.6-1.2 1.2-1.7 1.2-.4.1-1 .1-1.6-.1-.4-.1-.9-.3-1.5-.5-2.6-1.1-4.3-3.8-4.4-4-.1-.2-1.1-1.4-1.1-2.7s.7-1.9 1-2.2c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .6l-.4.6-.5.5c-.2.2-.3.4-.1.7.2.3.8 1.4 1.8 2.2 1.3 1.1 2.3 1.5 2.6 1.6.3.1.5.1.7-.1l.9-1.1c.2-.3.4-.2.7-.1l1.9.9c.3.1.5.2.5.4.1.1.1.7-.1 1.3z"/>
              </svg>
              {t("Send Brief on WhatsApp", "ابعت البريف على واتساب")}
            </a>
            <a className="btn brief-mail-btn" href={mailHref}>
              {t("Send via Email", "ابعت عبر الإيميل")}
            </a>
          </div>
        </div>

        <aside className="direct-col">
          <div className="direct-card">
            <span className="avail-pill">
              <span className="avail-dot" aria-hidden="true" />
              {t("Usually replies within a few hours", "سرعة الرد خلال ساعات قليلة")}
            </span>

            <a className="contact-item" href={defaultWaLink(ar)} target="_blank" rel="noreferrer">
              <b>{t("WhatsApp", "واتساب")}</b>
              <span className="ltr-val"><bdi dir="ltr">{PHONE_DISPLAY}</bdi></span>
              <small>{t("Fastest way for quotes & concepts ↗", "أسرع طريقة للتفاصيل والتسعير ↗")}</small>
            </a>

            <div className="contact-item contact-email-card">
              <div className="contact-email-top">
                <b>{t("Email", "البريد الإلكتروني")}</b>
                <button type="button" className="copy-pill" onClick={copyEmail}>
                  {copiedEmail ? t("Copied ✓", "تم النسخ ✓") : t("Copy email", "نسخ الإيميل")}
                </button>
              </div>
              <a className="ltr-val" href={mailtoLink(t("Video Project Inquiry", "استفسار عن مشروع فيديو"), "")}>
                <bdi dir="ltr">{EMAIL}</bdi>
              </a>
              <small>{t("Ideal for agencies, briefs & brand decks", "مناسب للشركات والوكالات وإرسال الملفات")}</small>
            </div>

            {BOOKING_URL && (
              <a className="contact-item" href={BOOKING_URL} target="_blank" rel="noreferrer">
                <b>{t("Discovery Call", "مكالمة تعارف سريعة")}</b>
                <span>{t("Book a 15-min call ↗", "احجز مكالمة 15 دقيقة ↗")}</span>
              </a>
            )}

            <div className="contact-meta">
              <p>
                <strong>{t("Location:", "الموقع:")}</strong>{" "}
                {t("Cairo, Egypt · Remote worldwide", "القاهرة، مصر · عمل عن بُعد لجميع الدول")}
              </p>
              <p>
                <strong>{t("Markets:", "الأسواق:")}</strong>{" "}
                {t("Saudi Arabia, UAE, Qatar & Egypt", "السعودية، الإمارات، قطر ومصر")}
              </p>
              <a
                className="cv-inline-link"
                href="/mohamed_kbany.pdf"
                target="_blank"
                rel="noopener noreferrer"
                onClick={onDownloadCv}
              >
                {t("Download CV / Résumé (PDF) ↓", "تحميل السيرة الذاتية (PDF) ↓")}
              </a>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}

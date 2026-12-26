import { useMemo, useState } from "react";
import { INDUSTRIES } from "../sectors";
import { waLink } from "../siteConfig";
import { trackBriefSubmit, trackWhatsappClick } from "../analytics";

const BRIEF_SERVICES = [
  { key: "ai_ad", en: "Realistic AI Ad (No Shoot)", ar: "إعلان AI واقعي بدون تصوير" },
  { key: "motion", en: "Motion Graphics / Offer Ad", ar: "موشن جرافيك / إعلان عروض" },
  { key: "editing", en: "Reels / YouTube Editing", ar: "مونتاج ريلز / يوتيوب" },
  { key: "monthly", en: "Monthly Retainer (4–8 Videos)", ar: "باقة شهرية (4–8 فيديوهات)" },
  { key: "campaign_tv", en: "Launch Campaign / TV", ar: "حملة إطلاق / إعلان TV" },
];

const BRIEF_MARKETS = [
  { key: "ksa", en: "Saudi Arabia", ar: "السعودية" },
  { key: "uae", en: "UAE", ar: "الإمارات" },
  { key: "qatar", en: "Qatar", ar: "قطر" },
  { key: "egypt", en: "Egypt", ar: "مصر" },
  { key: "gcc_intl", en: "Gulf / International", ar: "الخليج / دولي" },
];

const INDUSTRY_CHOICES = [
  ...INDUSTRIES.map((i) => ({ key: i.key, en: i.en, ar: i.ar })),
  { key: "other", en: "Other Industry", ar: "مجال آخر" },
];

export default function QuickBriefBuilder({ ar = false }) {
  const t = (en, arabic) => (ar ? arabic : en);
  const [industry, setIndustry] = useState("perfume");
  const [service, setService] = useState("ai_ad");
  const [market, setMarket] = useState("ksa");
  const [brandName, setBrandName] = useState("");
  const [notes, setNotes] = useState("");
  const [sent, setSent] = useState(false);

  const indObj = INDUSTRY_CHOICES.find((x) => x.key === industry) || INDUSTRY_CHOICES[0];
  const srvObj = BRIEF_SERVICES.find((x) => x.key === service) || BRIEF_SERVICES[0];
  const mktObj = BRIEF_MARKETS.find((x) => x.key === market) || BRIEF_MARKETS[0];

  const message = useMemo(() => {
    const indLabel = ar ? indObj.ar : indObj.en;
    const srvLabel = ar ? srvObj.ar : srvObj.en;
    const mktLabel = ar ? mktObj.ar : mktObj.en;
    const cleanBrand = brandName.trim();
    const cleanNotes = notes.trim();
    if (ar) {
      const lines = [
        "مرحباً محمد! جهّزت بريف سريع من البورتفوليو:",
        `• المجال: ${indLabel}`,
        `• المطلوب: ${srvLabel}`,
        `• السوق المستهدف: ${mktLabel}`,
      ];
      if (cleanBrand) lines.push(`• اسم البراند: ${cleanBrand}`);
      if (cleanNotes) lines.push(`• ملاحظة: ${cleanNotes}`);
      lines.push("ممكن نبدأ نتكلم في الفكرة والتسعير؟");
      return lines.join("\n");
    }
    const lines = [
      "Hi Mohamed! Here's a quick project brief from your portfolio:",
      `• Industry: ${indLabel}`,
      `• Format: ${srvLabel}`,
      `• Target Market: ${mktLabel}`,
    ];
    if (cleanBrand) lines.push(`• Brand: ${cleanBrand}`);
    if (cleanNotes) lines.push(`• Note: ${cleanNotes}`);
    lines.push("Can we discuss ideas & pricing?");
    return lines.join("\n");
  }, [ar, indObj, srvObj, mktObj, brandName, notes]);

  const href = waLink(message);

  function handleSend() {
    const indLabel = ar ? indObj.ar : indObj.en;
    const srvLabel = ar ? srvObj.ar : srvObj.en;
    const mktLabel = ar ? mktObj.ar : mktObj.en;
    trackBriefSubmit({
      industry: indObj.key,
      industryLabel: indLabel,
      service: srvObj.key,
      serviceLabel: srvLabel,
      market: mktObj.key,
      marketLabel: mktLabel,
      brandName: brandName.trim(),
      notes: notes.trim(),
      lang: ar ? "ar" : "en",
    });
    trackWhatsappClick("quick_brief", {
      sector: indObj.key,
      label: `${indLabel} · ${srvLabel} · ${mktLabel}`,
      brandName: brandName.trim(),
    });
    setSent(true);
  }

  return (
    <section className="brief-section" id="brief" aria-labelledby="brief-heading">
      <div className="brief-card">
        <div className="brief-head">
          <p className="kicker">{t("15-SECOND PROJECT BRIEF", "بريف سريع في 15 ثانية")}</p>
          <h2 id="brief-heading">{t("Tell Me What Your Brand Needs", "حدد احتياج براندك في 3 خطوات")}</h2>
          <p className="brief-sub">
            {t(
              "Pick your industry, video style, and target market — your brief opens ready on WhatsApp.",
              "اختار مجالك ونوع الفيديو والسوق المستهدف — وهيتجهزلك ملخص مرتب فوراً على واتساب بدون كلام كتير."
            )}
          </p>
        </div>

        <div className="brief-step">
          <span className="brief-step-label">
            <b>1</b> {t("What is your industry?", "مجال براندك إيه؟")}
          </span>
          <div className="brief-chips" role="group" aria-label={t("Industry", "المجال")}>
            {INDUSTRY_CHOICES.map((item) => (
              <button
                key={item.key}
                type="button"
                className={industry === item.key ? "brief-chip active" : "brief-chip"}
                aria-pressed={industry === item.key}
                onClick={() => { setIndustry(item.key); setSent(false); }}
              >
                {ar ? item.ar : item.en}
              </button>
            ))}
          </div>
        </div>

        <div className="brief-step">
          <span className="brief-step-label">
            <b>2</b> {t("What do you want to produce?", "محتاج ننفذ لك إيه؟")}
          </span>
          <div className="brief-chips" role="group" aria-label={t("Service", "نوع الفيديو")}>
            {BRIEF_SERVICES.map((item) => (
              <button
                key={item.key}
                type="button"
                className={service === item.key ? "brief-chip active" : "brief-chip"}
                aria-pressed={service === item.key}
                onClick={() => { setService(item.key); setSent(false); }}
              >
                {ar ? item.ar : item.en}
              </button>
            ))}
          </div>
        </div>

        <div className="brief-step">
          <span className="brief-step-label">
            <b>3</b> {t("Target market / audience?", "السوق المستهدف؟")}
          </span>
          <div className="brief-chips" role="group" aria-label={t("Market", "السوق")}>
            {BRIEF_MARKETS.map((item) => (
              <button
                key={item.key}
                type="button"
                className={market === item.key ? "brief-chip active" : "brief-chip"}
                aria-pressed={market === item.key}
                onClick={() => { setMarket(item.key); setSent(false); }}
              >
                {ar ? item.ar : item.en}
              </button>
            ))}
          </div>
        </div>

        <div className="brief-optional">
          <input
            type="text"
            value={brandName}
            onChange={(e) => { setBrandName(e.target.value); setSent(false); }}
            placeholder={t("Brand name (optional)", "اسم البراند (اختياري)")}
            maxLength={80}
          />
          <input
            type="text"
            value={notes}
            onChange={(e) => { setNotes(e.target.value); setSent(false); }}
            placeholder={t("Quick idea or target date (optional)", "فكرة سريعة أو موعد الإطلاق (اختياري)")}
            maxLength={220}
          />
        </div>

        <div className="brief-footer">
          <div className="brief-summary">
            <span className="brief-summary-tag">{t("Ready message:", "ملخص البريف الجاهز:")}</span>
            <p>
              {ar ? indObj.ar : indObj.en} · {ar ? srvObj.ar : srvObj.en} · {ar ? mktObj.ar : mktObj.en}
              {brandName.trim() ? ` · ${brandName.trim()}` : ""}
            </p>
          </div>
          <a
            className="btn primary brief-submit"
            href={href}
            target="_blank"
            rel="noreferrer"
            onClick={handleSend}
          >
            <svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden="true">
              <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.2 14.2c-.2.6-1.2 1.2-1.7 1.2-.4.1-1 .1-1.6-.1-.4-.1-.9-.3-1.5-.5-2.6-1.1-4.3-3.8-4.4-4-.1-.2-1.1-1.4-1.1-2.7s.7-1.9 1-2.2c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .6l-.4.6-.5.5c-.2.2-.3.4-.1.7.2.3.8 1.4 1.8 2.2 1.3 1.1 2.3 1.5 2.6 1.6.3.1.5.1.7-.1l.9-1.1c.2-.3.4-.2.7-.1l1.9.9c.3.1.5.2.5.4.1.1.1.7-.1 1.3z" />
            </svg>
            <span>{t("Send Brief on WhatsApp ↗", "ابعت البريف على واتساب ↗")}</span>
          </a>
        </div>

        {sent && (
          <p className="brief-sent" role="status">
            {t(
              "Brief prepared! WhatsApp opened with your details — looking forward to chatting.",
              "تم تجهيز البريف وفتح واتساب بتفاصيل مشروعك — يسعدني نبدأ سوا!"
            )}
          </p>
        )}
      </div>
    </section>
  );
}

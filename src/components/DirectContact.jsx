import { useState } from "react";
import { EMAIL, PHONE_DISPLAY, BOOKING_URL, defaultWaLink, mailtoLink, copyText } from "../siteConfig";
import { trackEmailAction, trackWhatsappClick } from "../analytics";

export default function DirectContact({ ar = false }) {
  const [copied, setCopied] = useState(false);
  const t = (en, arabic) => (ar ? arabic : en);

  async function handleCopy() {
    trackEmailAction("copy");
    const ok = await copyText(EMAIL);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } else {
      window.location.href = mailtoLink(t("Video Project Inquiry", "استفسار عن مشروع فيديو"));
    }
  }

  return (
    <section className="direct-contact" id="contact">
      <p className="kicker">{t("CONTACT", "تواصل")}</p>
      <h2>{t("Let’s Work Together", "لنعمل معاً")}</h2>
      <p className="hint">
        {t(
          "Available for freelance projects & monthly brand retainers across Egypt and the Gulf.",
          "متاح للمشاريع والباقات الشهرية مع براندات مصر والسعودية والإمارات وقطر."
        )}
      </p>

      <div className="direct-contact-grid">
        <a
          className="dc-card dc-wa"
          href={defaultWaLink(ar)}
          target="_blank"
          rel="noreferrer"
          onClick={() => trackWhatsappClick("direct_contact", { label: "Direct Contact WhatsApp" })}
        >
          <div className="dc-top">
            <b>{t("WhatsApp", "واتساب")}</b>
            <span className="dc-badge">
              <span className="avail-dot" aria-hidden="true" />
              {t("Fast reply", "رد سريع")}
            </span>
          </div>
          <span className="dc-value ltr-val"><bdi dir="ltr">{PHONE_DISPLAY}</bdi></span>
          <small>{t("Message directly for ideas & quotes ↗", "تواصل مباشرة للأفكار والتسعير ↗")}</small>
        </a>

        <div className="dc-card">
          <div className="dc-top">
            <b>{t("Email", "البريد الإلكتروني")}</b>
            <button type="button" className="copy-pill" onClick={handleCopy}>
              {copied ? t("Copied ✓", "تم النسخ ✓") : t("Copy email", "نسخ الإيميل")}
            </button>
          </div>
          <a
            className="dc-value ltr-val"
            href={mailtoLink(t("Video Project Inquiry", "استفسار عن مشروع فيديو"))}
            onClick={() => trackEmailAction("mailto")}
          >
            <bdi dir="ltr">{EMAIL}</bdi>
          </a>
          <small>{t("For agencies, briefs & brand files", "مناسب للشركات والوكالات وإرسال الملفات")}</small>
        </div>

        {BOOKING_URL && (
          <a className="dc-card" href={BOOKING_URL} target="_blank" rel="noreferrer">
            <div className="dc-top">
              <b>{t("Call", "مكالمة سريعة")}</b>
            </div>
            <span className="dc-value">{t("Book 15-min call ↗", "احجز مكالمة 15 دقيقة ↗")}</span>
            <small>{t("Discuss monthly retainers & campaigns", "لمناقشة الباقات الشهرية والحملات")}</small>
          </a>
        )}
      </div>
    </section>
  );
}

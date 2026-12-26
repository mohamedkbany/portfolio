import { useState } from "react";
import { Link } from "react-router-dom";
import { EMAIL, PHONE_DISPLAY, SERVICE_ITEMS, SOCIAL_LINKS, BOOKING_URL, defaultWaLink, mailtoLink, copyText } from "../siteConfig";
import { INDUSTRIES } from "../sectors";
import { trackEmailAction, trackWhatsappClick } from "../analytics";

export default function SiteFooter({ ar = false }) {
  const [copied, setCopied] = useState(false);
  const t = (en, arabic) => (ar ? arabic : en);
  const prefix = ar ? "/ar" : "";

  async function copyEmail() {
    trackEmailAction("copy");
    const ok = await copyText(EMAIL);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } else {
      window.location.href = mailtoLink(t("Video Project Inquiry", "استفسار عن مشروع فيديو"), "");
    }
  }

  return (
    <footer className="home-footer site-footer" dir={ar ? "rtl" : "ltr"}>
      <div className="footer-col">
        <h4>{t("Quick Links", "روابط سريعة")}</h4>
        <Link to={ar ? "/ar" : "/"}>{t("Home", "الرئيسية")}</Link>
        <Link to={`${prefix}/works`}>{t("All Works", "كل الأعمال")}</Link>
        {SERVICE_ITEMS.map((s) => (
          <Link key={s.cat} to={`${prefix}/works/${s.cat}`}>
            {ar ? s.ar.title : s.en.title}
          </Link>
        ))}
      </div>

      <div className="footer-col">
        <h4>{t("Get in Touch", "تواصل معي")}</h4>
        <p className="footer-avail">
          <span className="avail-dot" aria-hidden="true" />
          {t("Available for freelance & monthly brand retainers", "متاح للمشاريع والباقات الشهرية للبراندات")}
        </p>
        <p className="footer-loc">
          {t("Cairo, Egypt · Working remotely with brands in KSA, UAE & Qatar", "القاهرة، مصر · أعمل عن بُعد مع براندات السعودية والإمارات وقطر")}
        </p>

        <div className="footer-contact-links">
          <a
            className="footer-direct"
            href={defaultWaLink(ar)}
            target="_blank"
            rel="noreferrer"
            onClick={() => trackWhatsappClick("footer_phone", { label: "Footer Phone WhatsApp" })}
          >
            <span>{t("WhatsApp:", "واتساب:")}</span> <b dir="ltr">{PHONE_DISPLAY}</b>
          </a>
          <div className="footer-email-row">
            <a
              className="footer-direct"
              href={mailtoLink(t("Video Project Inquiry", "استفسار عن مشروع فيديو"), "")}
              onClick={() => trackEmailAction("mailto")}
            >
              <span>{t("Email:", "البريد:")}</span> <b dir="ltr">{EMAIL}</b>
            </a>
            <button type="button" className="copy-pill" onClick={copyEmail}>
              {copied ? t("Copied ✓", "تم النسخ ✓") : t("Copy", "نسخ")}
            </button>
          </div>
        </div>

        <div className="footer-actions">
          <a
            className="btn primary footer-cta"
            href={defaultWaLink(ar)}
            target="_blank"
            rel="noreferrer"
            onClick={() => trackWhatsappClick("footer_cta", { label: "Footer Start WhatsApp" })}
          >
            {t("Start on WhatsApp", "ابدأ على واتساب")}
          </a>
          {BOOKING_URL && (
            <a className="btn footer-cta" href={BOOKING_URL} target="_blank" rel="noreferrer">
              {t("Book a 15-min Call", "احجز مكالمة 15 دقيقة")}
            </a>
          )}
        </div>

        {SOCIAL_LINKS.length > 0 && (
          <div className="footer-socials" aria-label={t("Social profiles", "حسابات التواصل")}>
            {SOCIAL_LINKS.map((s) => (
              <a key={s.id} href={s.href} target="_blank" rel="noreferrer" className="social-pill">
                {s.label}
              </a>
            ))}
          </div>
        )}
      </div>

      <nav className="footer-industries" aria-label={t("Video ads by industry", "إعلانات حسب المجال")}>
        <span className="footer-ind-label">{t("Industries:", "المجالات:")}</span>
        {INDUSTRIES.map((ind) => (
          <Link key={ind.key} to={`${prefix}/industries/${ind.key}`}>
            {ar ? ind.ar : ind.en}
          </Link>
        ))}
      </nav>

      <p className="home-copy">
        {t("© 2026 Mohamed Kbany. All rights reserved.", "© 2026 محمد قباني. جميع الحقوق محفوظة.")}
      </p>
    </footer>
  );
}

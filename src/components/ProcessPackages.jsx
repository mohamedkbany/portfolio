import { PROCESS_STEPS, ENGAGEMENT_PACKAGES, TESTIMONIALS, waLink } from "../siteConfig";

export default function ProcessPackages({ ar = false }) {
  const t = (en, arabic) => (ar ? arabic : en);

  return (
    <>
      <section className="about-brief" id="about">
        <p className="about-brief-text">
          {t(
            "5 years crafting high-retention video ads, AI commercials and motion graphics for brands across Egypt, Saudi Arabia, the UAE and Qatar — tailored to local taste, pacing and 9:16 platforms.",
            "خبرة 5 سنوات في صناعة إعلانات الفيديو والذكاء الاصطناعي والموشن جرافيك لبراندات في مصر والسعودية والإمارات وقطر — بأسلوب سريع ومصمم خصيصاً للذوق الخليجي والمصري ومنصات 9:16."
          )}
        </p>
        <p className="about-brief-brands">
          {t("Trusted by teams including:", "تعاونت مع فرق وبراندات منها:")}{" "}
          <span>Virone Media · SAMAA Pharmacies · Zahrat Haneen · ADFAZ · Al Rayyan Club · Infinix</span>
        </p>
      </section>

      <section className="process-strip" id="process">
        <p className="kicker">{t("HOW WE WORK", "إزاي بنشتغل سوا")}</p>
        <div className="process-row">
          {PROCESS_STEPS.map((step) => {
            const copy = ar ? step.ar : step.en;
            return (
              <div key={step.n} className="process-mini">
                <span className="process-num">{step.n}</span>
                <div>
                  <h3>{copy.title}</h3>
                  <p>{copy.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="packages-section" id="packages">
        <p className="kicker">{t("WAYS TO WORK TOGETHER", "أنظمة العمل")}</p>
        <h2>{t("Choose What Fits Your Brand", "اختار النظام المناسب لبراندك")}</h2>

        <div className="packages-grid">
          {ENGAGEMENT_PACKAGES.map((pkg) => {
            const copy = ar ? pkg.ar : pkg.en;
            return (
              <article key={pkg.key} className={"pkg-card" + (pkg.popular ? " is-popular" : "")}>
                <span className="pkg-badge">{copy.badge}</span>
                <h3>{copy.title}</h3>
                <p className="pkg-sub">{copy.subtitle}</p>
                <ul className="pkg-points">
                  {copy.points.map((pt, i) => (
                    <li key={i}>{pt}</li>
                  ))}
                </ul>
                <a
                  className={pkg.popular ? "btn primary pkg-btn" : "btn pkg-btn"}
                  href={waLink(copy.waMsg)}
                  target="_blank"
                  rel="noreferrer"
                >
                  {copy.cta}
                </a>
              </article>
            );
          })}
        </div>
      </section>

      {TESTIMONIALS.length > 0 && (
        <section className="testimonials-section" id="testimonials">
          <p className="kicker">{t("CLIENT FEEDBACK", "آراء العملاء")}</p>
          <h2>{t("What Brands Say", "ماذا يقول العملاء")}</h2>
          <div className="testimonials-grid">
            {TESTIMONIALS.map((item, idx) => (
              <blockquote key={idx} className="testimonial-card">
                <p>“{ar ? item.quoteAr : item.quoteEn}”</p>
                <footer>
                  <strong>{item.name}</strong>
                  <span>{item.role}{item.market ? ` · ${item.market}` : ""}</span>
                </footer>
              </blockquote>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

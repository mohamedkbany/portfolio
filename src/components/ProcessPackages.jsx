import { PROCESS_STEPS, ENGAGEMENT_PACKAGES, TESTIMONIALS } from "../siteConfig";

export default function ProcessPackages({ ar = false, onSelectPackage }) {
  const t = (en, arabic) => (ar ? arabic : en);

  return (
    <>
      <section className="process-section" id="process">
        <p className="kicker">{t("HOW WE WORK", "إزاي بنشتغل سوا")}</p>
        <h2>{t("From Brief to Launch-Ready Ad in 4 Clear Steps", "من الفكرة لإعلان جاهز للنشر في 4 خطوات واضحة")}</h2>
        <div className="process-grid">
          {PROCESS_STEPS.map((step) => {
            const copy = ar ? step.ar : step.en;
            return (
              <div key={step.n} className="process-card">
                <span className="process-num">{step.n}</span>
                <h3>{copy.title}</h3>
                <p>{copy.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="packages-section" id="packages">
        <p className="kicker">{t("WAYS TO COLLABORATE", "أنظمة العمل")}</p>
        <h2>{t("Flexible Options for Every Stage of Your Brand", "اختار نظام العمل المناسب لبراندك")}</h2>
        <p className="hint">
          {t(
            "Start with a single test commercial or lock in a monthly content partner. Pick an option below to pre-fill your brief.",
            "ابدأ بإعلان تجريبي واحد أو اشترك في باقة شهرية مستمرة لبراندك. اختار النظام المناسب وهيتجهّزلك البريف فوراً."
          )}
        </p>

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
                <button
                  type="button"
                  className={pkg.popular ? "btn primary pkg-btn" : "btn pkg-btn"}
                  onClick={() => onSelectPackage && onSelectPackage(pkg.key)}
                >
                  {copy.cta}
                </button>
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

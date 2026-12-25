import { Link } from "react-router-dom";
import { CASE_STUDIES } from "../siteConfig";

export default function CaseStudies({ ar = false, onOpenSector, onOpenBrandByMatch }) {
  const t = (en, arabic) => (ar ? arabic : en);
  const prefix = ar ? "/ar" : "";

  function handleAction(cs) {
    if (cs.brandMatch && onOpenBrandByMatch && onOpenBrandByMatch(cs.brandMatch)) {
      return;
    }
    if (cs.sector && onOpenSector) {
      onOpenSector(cs.sector);
    }
  }

  return (
    <section className="case-section" id="case-studies">
      <p className="kicker">{t("SPOTLIGHT BREAKDOWNS", "نظرة عن قرب")}</p>
      <h2>{t("How Creative Strategy Drives Brand Work", "إزاي الفكرة والتنفيذ بيفرقوا مع البراندات")}</h2>
      <p className="hint">
        {t(
          "Real brand collaborations across Egypt, Saudi Arabia, the UAE and Qatar — from goal to final cut.",
          "أعمال وتعاونات حقيقية مع براندات في مصر والسعودية والإمارات وقطر — من الهدف لحد التسليم النهائي."
        )}
      </p>

      <div className="case-grid">
        {CASE_STUDIES.map((cs) => {
          const copy = ar ? cs.ar : cs.en;
          const opensModal = Boolean(cs.sector || cs.brandMatch);
          return (
            <article key={cs.id} className="case-card">
              <div className="case-top">
                <span className="case-tag">{copy.tag}</span>
                <h3>{copy.title}</h3>
                <p className="case-client">{copy.client}</p>
              </div>
              <dl className="case-steps">
                <div>
                  <dt>{t("Goal", "الهدف")}</dt>
                  <dd>{copy.goal}</dd>
                </div>
                <div>
                  <dt>{t("Execution", "التنفيذ")}</dt>
                  <dd>{copy.execution}</dd>
                </div>
                <div>
                  <dt>{t("Deliverable", "النتيجة")}</dt>
                  <dd>{copy.deliverable}</dd>
                </div>
              </dl>
              <div className="case-foot">
                {opensModal ? (
                  <button type="button" className="case-btn" onClick={() => handleAction(cs)}>
                    <span>▶</span> {copy.cta}
                  </button>
                ) : (
                  <Link className="case-btn" to={`${prefix}${cs.route}`}>
                    <span>▶</span> {copy.cta}
                  </Link>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

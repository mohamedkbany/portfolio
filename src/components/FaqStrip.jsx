export default function FaqStrip({ items = [], ar = false, kicker, heading }) {
  if (!items.length) return null;
  const t = (en, arabic) => (ar ? arabic : en);

  return (
    <section className="faq-section" aria-label={heading || t("Frequently Asked Questions", "أسئلة شائعة")}>
      <p className="kicker">{kicker || t("FAQ", "أسئلة شائعة")}</p>
      <h2>{heading || t("Quick Answers", "إجابات سريعة")}</h2>
      <div className="faq-list">
        {items.map((item, idx) => {
          const q = item.q ?? (ar ? item.qAr : item.qEn);
          const a = item.a ?? (ar ? item.aAr : item.aEn);
          return (
            <details key={idx} className="faq-item">
              <summary>
                <span>{q}</span>
                <span className="faq-plus" aria-hidden="true">+</span>
              </summary>
              <p>{a}</p>
            </details>
          );
        })}
      </div>
    </section>
  );
}

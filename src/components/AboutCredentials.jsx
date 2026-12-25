import { EXPERIENCE_HIGHLIGHTS, PRODUCTION_TOOLS } from "../siteConfig";

export default function AboutCredentials({ ar = false, onDownloadCv }) {
  const t = (en, arabic) => (ar ? arabic : en);

  return (
    <section className="about-section" id="about">
      <div className="about-layout">
        <div className="about-story">
          <p className="kicker">{t("ABOUT MOHAMED KBANY", "من هو محمد قباني")}</p>
          <h2>{t("5 Years Crafting Ads Built for Egypt & the Gulf", "5 سنوات خبرة في صناعة إعلانات للسوق المصري والخليجي")}</h2>
          <p className="about-lead">
            {t(
              "Based in Cairo and working remotely with agencies and retail brands across Saudi Arabia, the UAE and Qatar. I handle the full production lifecycle — from hook strategy, storyboarding and voiceover direction to AI generation, motion graphics and final high-retention cut.",
              "مقيم في القاهرة وأعمل عن بُعد مع وكالات وبراندات في السعودية والإمارات وقطر. أدير دورة إنتاج الفيديو بالكامل — من الفكرة وبناء الهوك وتوجيه التعليق الصوتي، حتى التوليد بالذكاء الاصطناعي والموشن جرافيك والمونتاج النهائي المصمم لرفع الاحتفاظ بالمشاهد."
            )}
          </p>

          <div className="about-pillars">
            <div className="pillar">
              <strong>{t("Cultural Localization", "فهم عميق للذوق الخليجي والمصري")}</strong>
              <span>{t("Visual tone, pacing and dialect tailored for Saudi, Qatari, Emirati & Egyptian buyers.", "مراعاة الهوية البصرية واللهجة وإيقاع الإعلان المناسب لكل سوق.")}</span>
            </div>
            <div className="pillar">
              <strong>{t("9:16 Performance Mastery", "تخصص في محتوى 9:16 السريع")}</strong>
              <span>{t("Built natively for TikTok, Instagram Reels and Snapchat paid & organic feeds.", "مصمم خصيصاً لريلز وتيك توك وسناب شات لوقف التمرير من أول 3 ثواني.")}</span>
            </div>
          </div>

          <div className="tools-block">
            <p className="tools-label">{t("PRODUCTION & AI STACK", "الأدوات وتقنيات الذكاء الاصطناعي")}</p>
            <div className="tools-list">
              {PRODUCTION_TOOLS.map((tool) => (
                <span key={tool} className="tool-chip">{tool}</span>
              ))}
            </div>
          </div>

          <div className="about-actions">
            <a className="btn primary" href="#contact">
              {t("Start a Project", "ابدأ مشروعك الآن")}
            </a>
            <a
              className="btn"
              href="/mohamed_kbany.pdf"
              target="_blank"
              rel="noopener noreferrer"
              onClick={onDownloadCv}
            >
              {t("Download Full CV (PDF)", "تحميل السيرة الذاتية CV")}
            </a>
          </div>
        </div>

        <div className="about-exp">
          <p className="tools-label">{t("BRANDS & TEAMS WORKED WITH", "أبرز الجهات والبراندات")}</p>
          <div className="exp-list">
            {EXPERIENCE_HIGHLIGHTS.map((item) => (
              <div key={item.company} className="exp-row">
                <div>
                  <strong>{item.company}</strong>
                  <span>{ar ? item.roleAr : item.roleEn}</span>
                </div>
                <em className="exp-loc">{ar ? item.locationAr : item.locationEn}</em>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

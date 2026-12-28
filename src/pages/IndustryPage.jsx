import { Suspense, lazy, useEffect, useMemo, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { trackVisit, trackVideoPlay, trackWhatsappClick, getActiveCampaign } from "../analytics";
import { initClarity } from "../clarity";
import { thumb, embedUrl } from "../youtube";
import { SiteNav } from "../App";
import { INDUSTRIES, ORDER_DOC_ID, SITE_CONFIG_DOC_ID, normalizeVideoDoc, sectorList } from "../sectors";
import { getCachedVideos, fetchVideosDocs } from "../dataCache";
import { waLink } from "../siteConfig";
import seoContent from "../seoContent.json";
import VideoThumb from "../components/VideoThumb";
import FaqStrip from "../components/FaqStrip";
import SiteFooter from "../components/SiteFooter";

const PlayerOverlay = lazy(() => import("../PlayerOverlay"));

function parseDocs(docs) {
  const orderDoc = docs.find((d) => d.id === ORDER_DOC_ID) || {};
  const siteConfig = docs.find((d) => d.id === SITE_CONFIG_DOC_ID) || {};
  const all = docs
    .filter((v) => !v.id.startsWith("_") && !v.deleted)
    .map(normalizeVideoDoc)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  return { orderDoc, siteConfig, all };
}

const PAGE_SIZE = 24;

export default function IndustryPage({ ar = false }) {
  const { sector } = useParams();
  const key = (sector || "").toLowerCase();
  const meta = INDUSTRIES.find((i) => i.key === key);
  const copyPack = seoContent.industries[key];

  const initialParsed = useMemo(() => {
    const cached = getCachedVideos();
    return cached ? parseDocs(cached) : null;
  }, []);

  const [videos, setVideos] = useState(() => initialParsed?.all || []);
  const [savedOrder, setSavedOrder] = useState(() => initialParsed?.orderDoc || {});
  const [loading, setLoading] = useState(() => !initialParsed);
  const [shown, setShown] = useState(PAGE_SIZE);
  const [playing, setPlaying] = useState(null);

  const t = (en, arabic) => (ar ? arabic : en);
  const prefix = ar ? "/ar" : "";

  useEffect(() => {
    document.documentElement.lang = ar ? "ar" : "en";
    document.documentElement.dir = ar ? "rtl" : "ltr";
    try { window.dispatchEvent(new Event("mk-lang")); } catch {}
  }, [ar]);

  useEffect(() => {
    setPlaying(null);
    setShown(PAGE_SIZE);
  }, [key]);

  useEffect(() => {
    trackVisit();
    fetchVideosDocs()
      .then((docs) => {
        const p = parseDocs(docs);
        setSavedOrder(p.orderDoc);
        setVideos(p.all);
        const camp = getActiveCampaign();
        initClarity(p.siteConfig?.clarityId, { lang: ar ? "ar" : "en", industry: key, client: camp.clientTag || camp.utmCampaign || "" });
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const items = useMemo(
    () => (meta ? sectorList(videos, key, savedOrder.sectors && savedOrder.sectors[key]) : []),
    [videos, key, savedOrder, meta]
  );

  // VideoObject JSON-LD for all videos featured on this industry landing page.
  useEffect(() => {
    if (!meta || !copyPack) return undefined;
    const id = "industry-video-jsonld";
    const drop = () => { const old = document.getElementById(id); if (old) old.remove(); };
    const toDate = (v) => {
      if (v == null) return null;
      if (typeof v === "number") return new Date(v < 1e12 ? v * 1000 : v);
      if (typeof v === "string") { const ts = Date.parse(v); return Number.isNaN(ts) ? null : new Date(ts); }
      if (typeof v === "object" && v.seconds != null) return new Date(v.seconds * 1000);
      return null;
    };
    const label = ar ? copyPack.ar.name : copyPack.en.name;
    const graph = items
      .map((v) => {
        const when = toDate(v.createdAt);
        const image = thumb(v.url);
        if (!when || !image || !v.title || Number.isNaN(when.getTime())) return null;
        return {
          "@type": "VideoObject",
          name: v.title,
          description: `${v.title} — ${label}`,
          thumbnailUrl: image,
          uploadDate: when.toISOString(),
          embedUrl: embedUrl(v.url) || undefined,
          inLanguage: ar ? "ar" : "en",
          creator: { "@type": "Person", name: ar ? "محمد القباني" : "Mohamed Kbany" },
        };
      })
      .filter(Boolean);
    drop();
    if (!graph.length) return undefined;
    const script = document.createElement("script");
    script.id = id;
    script.type = "application/ld+json";
    script.textContent = JSON.stringify({ "@context": "https://schema.org", "@graph": graph });
    document.head.appendChild(script);
    return drop;
  }, [items, ar, meta, copyPack]);

  if (!meta || !copyPack) {
    return <Navigate to={`${prefix}/works`} replace />;
  }

  const copy = ar ? copyPack.ar : copyPack.en;
  const otherLang = ar ? `/industries/${key}` : `/ar/industries/${key}`;
  const otherIndustries = INDUSTRIES.filter((i) => i.key !== key);

  function rememberLanguage() {
    try { localStorage.setItem("mk_language", ar ? "en" : "ar"); } catch {}
  }

  function open(v) {
    setPlaying(v);
    trackVideoPlay(v);
  }

  return (
    <section className="works industry-page" dir={ar ? "rtl" : "ltr"}>
      <div className="works-top">
        <Link to={ar ? "/ar" : "/"} className="back-btn">
          {ar ? "→" : "←"} {t("Home", "الرئيسية")}
        </Link>
        <SiteNav ar={ar} />
        <Link className="lang-switch" to={otherLang} onClick={rememberLanguage} hrefLang={ar ? "en" : "ar"}>
          {ar ? "English" : "العربية"}
        </Link>
      </div>

      <nav className="breadcrumb" aria-label={t("Breadcrumb", "مسار الصفحة")}>
        <Link to={ar ? "/ar" : "/"}>{t("Home", "الرئيسية")}</Link>
        <span aria-hidden="true">›</span>
        <Link to={`${prefix}/works`}>{t("Work", "الأعمال")}</Link>
        <span aria-hidden="true">›</span>
        <span aria-current="page">{copy.name}</span>
      </nav>

      <header className="industry-hero">
        <h1>{copy.h1}</h1>
        <p className="works-intro">{copy.subtitle}</p>
        <div className="industry-hero-actions">
          <a
            className="btn primary"
            href={waLink(copy.waMsg)}
            target="_blank"
            rel="noreferrer"
            onClick={() => trackWhatsappClick("industry_hero", { sector: key, label: copy.name })}
          >
            {copy.cta}
          </a>
          <Link className="btn" to={`${prefix}/works`}>
            {t("View All Works", "تصفح كل الأعمال")}
          </Link>
        </div>
      </header>

      <div className="gallery shorts-gallery">
        {loading &&
          Array.from({ length: 6 }).map((_, i) => (
            <div key={"sk" + i} className="card skeleton" aria-hidden="true">
              <span className="sk-img" />
              <span className="sk-line" />
            </div>
          ))}
        {!loading &&
          items.slice(0, shown).map((v) => (
            <button type="button" key={v.id} className="card" onClick={() => open(v)}>
              <span className="card-media-wrap">
                <VideoThumb url={v.url} alt={v.title || copy.name} />
                <span className="play" aria-hidden="true">▶</span>
              </span>
              {v.title && <span className="card-title">{v.title}</span>}
            </button>
          ))}
        {!loading && items.length === 0 && (
          <div className="empty-filter">
            <p className="hint">{t("More work for this industry is being curated.", "جارٍ إضافة أعمال جديدة لهذا المجال.")}</p>
            <Link className="btn" to={`${prefix}/works`}>{t("Browse all works", "تصفح كل الأعمال")}</Link>
          </div>
        )}
      </div>

      {!loading && items.length > shown && (
        <div className="load-more-wrap">
          <button type="button" className="btn" onClick={() => setShown((n) => n + PAGE_SIZE)}>
            {t("Load more work", "عرض المزيد من الأعمال")}
          </button>
        </div>
      )}

      <div className="industry-details-wrap">
        <section className="industry-highlights" aria-label={t("What you get", "ما تحصل عليه")}>
          <p className="kicker">{t("DELIVERABLES", "ما يشمله التنفيذ")}</p>
          <h2>{t(`Built for ${copy.name} Brands`, `مصمم لبراندات ${copy.name}`)}</h2>
          <ul className="industry-hl-list">
            {copy.highlights.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ul>
          <a
            className="btn primary industry-mid-cta"
            href={waLink(copy.waMsg)}
            target="_blank"
            rel="noreferrer"
            onClick={() => trackWhatsappClick("industry_mid", { sector: key, label: copy.name })}
          >
            {copy.cta}
          </a>
        </section>

        <FaqStrip
          items={copy.faq}
          ar={ar}
          kicker={t("FAQ", "أسئلة شائعة")}
          heading={t(`${copy.name} Video Ads FAQ`, `أسئلة شائعة حول إعلانات ${copy.name}`)}
        />

        <nav className="other-industries" aria-label={t("Other industries", "مجالات أخرى")}>
          <p className="kicker">{t("EXPLORE OTHER INDUSTRIES", "تصفح مجالات أخرى")}</p>
          <div className="other-ind-links">
            {otherIndustries.map((ind) => (
              <Link key={ind.key} to={`${prefix}/industries/${ind.key}`} className="sector-pill">
                {ar ? ind.ar : ind.en}
              </Link>
            ))}
          </div>
        </nav>
      </div>

      <div className="works-footer-wrap">
        <SiteFooter ar={ar} />
      </div>

      {playing && (
        <Suspense fallback={null}>
          <PlayerOverlay
            video={playing}
            playlist={items}
            suggestions={items.filter((x) => x.id !== playing.id).slice(0, 3)}
            onClose={() => setPlaying(null)}
            onPick={(v) => setPlaying(v)}
          />
        </Suspense>
      )}
    </section>
  );
}

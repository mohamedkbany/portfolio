import { Suspense, lazy, useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams, Link } from "react-router-dom";
import { trackVisit, trackVideoPlay, trackSectorOpen, getActiveCampaign } from "../analytics";
import { initClarity } from "../clarity";
import { thumb, embedUrl } from "../youtube";
import { SiteNav } from "../App";
import { useOwner } from "../ownerTools";
import { INDUSTRIES, ORDER_DOC_ID, SITE_CONFIG_DOC_ID, industryOrder, normalizeVideoDoc, sectorList } from "../sectors";
import { getCachedVideos, fetchVideosDocs, invalidateVideosCache } from "../dataCache";
import VideoThumb from "../components/VideoThumb";
import SiteFooter from "../components/SiteFooter";

const PlayerOverlay = lazy(() => import("../PlayerOverlay"));
const OwnerBar = lazy(() => import("../ownerControls").then((m) => ({ default: m.OwnerBar })));
const CardControls = lazy(() => import("../ownerControls").then((m) => ({ default: m.CardControls })));

const CATS = [
  { key: "ai", en: "AI Ads", ar: "إعلانات AI", shortEn: "AI", shortAr: "AI" },
  { key: "motion", en: "Motion Magic", ar: "موشن جرافيك", shortEn: "Motion", shortAr: "موشن" },
  { key: "editing", en: "Video Editing", ar: "مونتاج", shortEn: "Editing", shortAr: "مونتاج" },
  { key: "tv", en: "TV & Broadcast", ar: "تلفزيون وبث", shortEn: "TV", shortAr: "تلفزيون" },
];

const TITLES = {
  ai: ["AI Works", "أعمال الذكاء الاصطناعي"],
  motion: ["Motion Works", "أعمال الموشن جرافيك"],
  editing: ["Editing Works", "أعمال المونتاج"],
  tv: ["TV & Broadcast Works", "أعمال التلفزيون والبث"],
};

const WORKS_INTROS = {
  all: [
    "Selected AI video ads, motion graphics, social edits, and TV commercials produced for brands in Egypt, Saudi Arabia, the UAE, and Qatar.",
    "مختارات من إعلانات الذكاء الاصطناعي والموشن جرافيك والمونتاج والإعلانات التلفزيونية لبراندات في مصر والسعودية والإمارات وقطر.",
  ],
  ai: [
    "AI-generated commercial films and product ads for perfume, pharmacy, beauty, and fashion brands — without costly studio shoots.",
    "إعلانات منتجات وأفلام تجارية بالذكاء الاصطناعي لبراندات العطور والصيدليات والتجميل والأزياء بدون تكاليف تصوير معقدة.",
  ],
  motion: [
    "Cinematic motion graphics, animated product offers, and brand promos built for high clarity on social media and screens.",
    "موشن جرافيك سينمائي وإعلانات عروض متحركة وهوية بصرية قوية للسوشيال ميديا والشاشات الإعلانية.",
  ],
  editing: [
    "Fast-paced video editing, sound design, color grading, and captions engineered for retention on Reels, TikTok, and YouTube.",
    "مونتاج فيديو احترافي وتصحيح ألوان وهندسة صوت مصمم لرفع الاحتفاظ بالمشاهد على ريلز وتيك توك ويوتيوب.",
  ],
  tv: [
    "Broadcast-ready TV commercials and hero brand films crafted for television channels, streaming platforms, and major campaigns.",
    "إعلانات تلفزيونية وأفلام براند بجودة البث للتلفزيون والمنصات الرقمية والحملات الموسمية الكبرى.",
  ],
};

const PAGE_SIZE = 24;

function parseDocs(docs) {
  const orderDoc = docs.find((d) => d.id === ORDER_DOC_ID) || {};
  const siteConfig = docs.find((d) => d.id === SITE_CONFIG_DOC_ID) || {};
  const raw = docs.filter((v) => !v.id.startsWith("_")).map(normalizeVideoDoc);
  const all = raw.filter((v) => !v.deleted).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  return { orderDoc, siteConfig, raw, all };
}

export default function Works({ ar = false, hub = false }) {
  const { cat: paramCat } = useParams();
  const cat = hub ? "all" : paramCat || "ai";

  // Hydrate instantly from cache so switching between Home / All / AI / Motion / Editing / TV is 0ms.
  const initialParsed = useMemo(() => {
    const cached = getCachedVideos();
    return cached ? parseDocs(cached) : null;
  }, []);

  const [videos, setVideos] = useState(() => initialParsed?.all || []);
  const [savedOrder, setSavedOrder] = useState(() => initialParsed?.orderDoc || {});
  const [allRaw, setAllRaw] = useState(() => initialParsed?.raw || []);
  const [loading, setLoading] = useState(() => !initialParsed);
  // A refused Firestore read (quota/429) is not an empty category. Keep whatever the
  // page already has — the library inlined at build time — instead of blanking it.
  const [loadFailed, setLoadFailed] = useState(false);
  const [shown, setShown] = useState(PAGE_SIZE);
  const [playing, setPlaying] = useState(null);
  const [kind, setKind] = useState("short");
  const owner = useOwner();
  const [search, setSearch] = useSearchParams();

  const activeSector = search.get("sector") || "";
  const t = (en, arabic) => (ar ? arabic : en);
  const prefix = ar ? "/ar" : "";

  const basePool = useMemo(() => {
    const publicVids = videos.filter((v) => v.category && v.category !== "home");
    if (cat === "all") return publicVids;
    return publicVids.filter((v) => v.category === cat);
  }, [videos, cat]);

  const orderedIndustries = useMemo(() => {
    const keys = industryOrder(savedOrder.industries);
    return keys
      .map((k) => {
        const meta = INDUSTRIES.find((x) => x.key === k);
        if (!meta) return null;
        const matched = sectorList(basePool, k, savedOrder.sectors && savedOrder.sectors[k]).filter(
          (v) => cat === "all" || v.category === cat
        );
        return { ...meta, hasItems: matched.length > 0 };
      })
      .filter(Boolean);
  }, [basePool, cat, savedOrder]);

  const filteredBySector = useMemo(() => {
    if (!activeSector) return basePool;
    const matched = sectorList(basePool, activeSector, savedOrder.sectors && savedOrder.sectors[activeSector]);
    return cat === "all" ? matched : matched.filter((v) => v.category === cat);
  }, [basePool, activeSector, savedOrder, cat]);

  const formats = ["short", "long"].filter((type) =>
    filteredBySector.some((v) => (v.type || "short") === type)
  );
  const activeKind = formats.includes(kind) ? kind : formats[0] || "short";
  const shownList = useMemo(
    () => filteredBySector.filter((v) => (v.type || "short") === activeKind),
    [filteredBySector, activeKind]
  );
  const visible = shownList.slice(0, shown);

  useEffect(() => {
    document.documentElement.lang = ar ? "ar" : "en";
    document.documentElement.dir = ar ? "rtl" : "ltr";
    try { window.dispatchEvent(new Event("mk-lang")); } catch {}
  }, [ar]);

  useEffect(() => {
    const pid = search.get("project");
    if (!pid) return;
    const selected = videos.find((v) => v.id === pid && (cat === "all" || v.category === cat));
    if (selected) {
      setKind(selected.type || "short");
      setPlaying(selected);
      trackVideoPlay(selected);
    }
  }, [videos, cat, search]);

  useEffect(() => {
    setShown(PAGE_SIZE);
    setPlaying(null);
  }, [cat, activeKind, activeSector]);

  function loadVideos(force = false) {
    if (force) {
      invalidateVideosCache();
      setLoading(true);
    }
    return fetchVideosDocs({ force })
      .then((docs) => {
        const p = parseDocs(docs);
        setSavedOrder(p.orderDoc);
        setAllRaw(p.raw);
        setVideos(p.all);
        setLoadFailed(false);
        const camp = getActiveCampaign();
        initClarity(p.siteConfig?.clarityId, { lang: ar ? "ar" : "en", section: cat, client: camp.clientTag || camp.utmCampaign || "" });
      })
      .catch(() => {
        setLoadFailed(true);
        // Never leave the page blank: fall back to the build-time copy of the library.
        const snap = getCachedVideos();
        if (snap && snap.length) {
          const p = parseDocs(snap);
          setSavedOrder(p.orderDoc);
          setAllRaw(p.raw);
          setVideos(p.all);
        }
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    trackVisit();
    loadVideos(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // VideoObject markup for the videos on this page.
  useEffect(() => {
    const id = "works-video-jsonld";
    const drop = () => { const old = document.getElementById(id); if (old) old.remove(); };
    const toDate = (v) => {
      if (v == null) return null;
      if (typeof v === "number") return new Date(v < 1e12 ? v * 1000 : v);
      if (typeof v === "string") { const ts = Date.parse(v); return Number.isNaN(ts) ? null : new Date(ts); }
      if (typeof v === "object" && v.seconds != null) return new Date(v.seconds * 1000);
      return null;
    };
    const items = visible
      .map((v) => {
        const when = toDate(v.createdAt);
        const image = thumb(v.url);
        if (!when || !image || !v.title || Number.isNaN(when.getTime())) return null;
        const catMeta = CATS.find((c) => c.key === v.category) || CATS[0];
        return {
          "@type": "VideoObject",
          name: v.title,
          description: `${v.title} — ${ar ? catMeta.ar : catMeta.en}`,
          thumbnailUrl: image,
          uploadDate: when.toISOString(),
          embedUrl: embedUrl(v.url) || undefined,
          inLanguage: ar ? "ar" : "en",
          creator: { "@type": "Person", name: ar ? "محمد القباني" : "Mohamed Kbany" },
        };
      })
      .filter(Boolean);
    drop();
    if (!items.length) return undefined;
    const script = document.createElement("script");
    script.id = id;
    script.type = "application/ld+json";
    script.textContent = JSON.stringify({ "@context": "https://schema.org", "@graph": items });
    document.head.appendChild(script);
    return drop;
  }, [visible, ar]);

  const sectorQs = activeSector ? `?sector=${encodeURIComponent(activeSector)}` : "";
  const otherLang =
    (hub ? (ar ? "/works" : "/ar/works") : ar ? `/works/${cat}` : `/ar/works/${cat}`) + sectorQs;

  function setSectorFilter(key) {
    const next = new URLSearchParams(search);
    if (!key || key === activeSector) next.delete("sector");
    else {
      next.set("sector", key);
      const found = INDUSTRIES.find((x) => x.key === key);
      trackSectorOpen(key, found ? (ar ? found.ar : found.en) : key);
    }
    setSearch(next, { replace: true });
  }

  function open(v) {
    setPlaying(v);
    trackVideoPlay(v);
  }

  function suggestionsFor(v) {
    const others = videos.filter((x) => x.id !== v.id && x.category && x.category !== "home");
    const byCat = {};
    others.forEach((x) => { (byCat[x.category] = byCat[x.category] || []).push(x); });
    const cats = Object.keys(byCat).filter((c) => c !== v.category);
    for (let i = cats.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cats[i], cats[j]] = [cats[j], cats[i]];
    }
    const out = [];
    for (const c of cats) {
      if (out.length >= 3) break;
      const arr = byCat[c];
      out.push(arr[Math.floor(Math.random() * arr.length)]);
    }
    const same = (byCat[v.category] || []).filter((x) => !out.includes(x));
    while (out.length < 3 && same.length) out.push(same.splice(Math.floor(Math.random() * same.length), 1)[0]);
    return out.slice(0, 3);
  }

  const galleryClass =
    activeKind === "short" ? "gallery shorts-gallery" : "gallery long-gallery";

  return (
    <section className="works" dir={ar ? "rtl" : "ltr"}>
      <div className="works-top">
        <Link to={ar ? "/ar" : "/"} className="back-btn">
          {ar ? "→" : "←"} {t("Back", "رجوع")}
        </Link>
        <SiteNav ar={ar} />
        <Link
          className="lang-switch"
          to={otherLang}
          hrefLang={ar ? "en" : "ar"}
          onClick={() => { try { localStorage.setItem("mk_language", ar ? "en" : "ar"); } catch {} }}
        >
          {ar ? "English" : "العربية"}
        </Link>
      </div>

      <h1>{hub ? t("Selected Video Work", "كل الأعمال") : (TITLES[cat] || TITLES.ai)[ar ? 1 : 0]}</h1>
      {WORKS_INTROS[hub ? "all" : cat] && (
        <p className="works-intro">{WORKS_INTROS[hub ? "all" : cat][ar ? 1 : 0]}</p>
      )}

      <div className="category-links" role="navigation" aria-label={t("Work categories", "أقسام الأعمال")}>
        <Link to={`${prefix}/works`} className={hub ? "tab active" : "tab"}>
          {t("All", "الكل")}
        </Link>
        {CATS.map((c) => (
          <Link
            key={c.key}
            to={`${prefix}/works/${c.key}`}
            className={!hub && c.key === cat ? "tab active" : "tab"}
          >
            {ar ? c.ar : c.en}
          </Link>
        ))}
      </div>

      {!loading && orderedIndustries.some((i) => i.hasItems) && (
        <div className="works-subbar">
          <div className="industry-filter-bar" role="group" aria-label={t("Filter by industry", "تصفية حسب المجال")}>
            <button
              type="button"
              aria-pressed={!activeSector}
              className={"sector-pill" + (!activeSector ? " active" : "")}
              onClick={() => setSectorFilter("")}
            >
              {t("All Industries", "كل المجالات")}
            </button>
            {orderedIndustries
              .filter((ind) => ind.hasItems || ind.key === activeSector)
              .map((ind) => (
                <button
                  type="button"
                  key={ind.key}
                  aria-pressed={activeSector === ind.key}
                  className={"sector-pill" + (activeSector === ind.key ? " active" : "")}
                  onClick={() => setSectorFilter(ind.key)}
                >
                  {ar ? ind.ar : ind.en}
                </button>
              ))}
          </div>

          {formats.length > 1 && (
            <div className="format-toggle" role="group" aria-label={t("Video format", "مقاس الفيديو")}>
              {formats.map((type) => (
                <button
                  type="button"
                  key={type}
                  aria-pressed={activeKind === type}
                  className={activeKind === type ? "fmt-btn active" : "fmt-btn"}
                  onClick={() => setKind(type)}
                >
                  {type === "short" ? t("Short 9:16", "قصير 9:16") : t("Long 16:9", "طويل 16:9")}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {owner && !hub && (
        <Suspense fallback={null}>
          <OwnerBar category={cat} allVideos={allRaw} onChanged={() => loadVideos(true)} defaultType={activeKind || "short"} />
        </Suspense>
      )}

      <div className={galleryClass}>
        {loading &&
          Array.from({ length: 8 }).map((_, i) => (
            <div key={"sk" + i} className="card skeleton" aria-hidden="true">
              <span className="sk-img" />
              <span className="sk-line" />
            </div>
          ))}
        {!loading &&
          visible.map((v, i) => {
            const cMeta = CATS.find((c) => c.key === v.category);
            const cardEl = (
              <button type="button" key={v.id} className="card" onClick={() => open(v)}>
                <span className="card-media-wrap">
                  <VideoThumb url={v.url} alt={v.title || "video"} />
                  {hub && cMeta && <span className="card-cat-badge">{ar ? cMeta.shortAr : cMeta.shortEn}</span>}
                  <span className="play" aria-hidden="true">▶</span>
                </span>
                {v.title && <span className="card-title">{v.title}</span>}
              </button>
            );
            return owner && !hub ? (
              <div key={v.id} style={{ position: "relative" }}>
                {cardEl}
                <Suspense fallback={null}>
                  <CardControls list={shownList} allVideos={allRaw} index={i} onChanged={() => loadVideos(true)} />
                </Suspense>
              </div>
            ) : (
              cardEl
            );
          })}
        {!loading && !loadFailed && shownList.length === 0 && (
          <div className="empty-filter">
            <p className="hint">{t("No videos match this filter yet.", "لا توجد فيديوهات مطابقة لهذا الاختيار حالياً.")}</p>
            {activeSector && (
              <button type="button" className="btn" onClick={() => setSectorFilter("")}>
                {t("Show all industries", "عرض كل المجالات")}
              </button>
            )}
          </div>
        )}
      </div>

      {!loading && shownList.length > shown && (
        <button type="button" className="btn load-more" onClick={() => setShown((n) => n + PAGE_SIZE)}>
          {t("Load more", "عرض المزيد")}
        </button>
      )}

      <div className="works-footer-wrap">
        <SiteFooter ar={ar} />
      </div>

      {playing && (
        <Suspense fallback={null}>
          <PlayerOverlay
            video={playing}
            playlist={shownList}
            suggestions={suggestionsFor(playing)}
            onClose={() => setPlaying(null)}
            onPick={(v) => setPlaying(v)}
          />
        </Suspense>
      )}
    </section>
  );
}

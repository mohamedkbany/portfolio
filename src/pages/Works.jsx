import { useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams, Link, useNavigate } from "react-router-dom";
import { db } from "../firebase";
import { collection, getDocs } from "firebase/firestore";
import { trackVisit, trackVideoPlay } from "../analytics";
import { thumb, embedUrl } from "../youtube";
import PlayerOverlay from "../PlayerOverlay";
import { SiteNav } from "../App";
import { useOwner, OwnerBar, CardControls } from "../ownerTools";
import { INDUSTRIES, ORDER_DOC_ID, industryOrder, sectorList } from "../sectors";
import { defaultWaLink, waLink } from "../siteConfig";
import VideoThumb from "../components/VideoThumb";
import SiteFooter from "../components/SiteFooter";

const CATS = [
  { key: "ai", en: "AI Creative Solutions", ar: "حلول إبداعية بالذكاء الاصطناعي", shortEn: "AI", shortAr: "AI" },
  { key: "motion", en: "Motion Magic", ar: "موشن جرافيك", shortEn: "Motion", shortAr: "موشن" },
  { key: "editing", en: "Video Editing", ar: "مونتاج الفيديو", shortEn: "Editing", shortAr: "مونتاج" },
  { key: "tv", en: "TV & Broadcast", ar: "تلفزيون وبث", shortEn: "TV", shortAr: "تلفزيون" },
];

const TITLES = {
  ai: ["AI Works", "أعمال الذكاء الاصطناعي"],
  motion: ["Motion Works", "أعمال الموشن جرافيك"],
  editing: ["Editing Works", "أعمال المونتاج"],
  tv: ["TV & Broadcast Works", "أعمال التلفزيون والبث"],
};

const PAGE_SIZE = 24;

export default function Works({ ar = false, hub = false }) {
  const { cat: paramCat } = useParams();
  const cat = hub ? "all" : paramCat || "ai";
  const navigate = useNavigate();
  const [videos, setVideos] = useState([]);
  const [savedOrder, setSavedOrder] = useState({});
  const [loading, setLoading] = useState(true);
  const [shown, setShown] = useState(PAGE_SIZE);
  const [playing, setPlaying] = useState(null);
  const [kind, setKind] = useState("short");
  const owner = useOwner();
  const [allRaw, setAllRaw] = useState([]);
  const [search, setSearch] = useSearchParams();

  const activeSector = search.get("sector") || "";
  const t = (en, arabic) => (ar ? arabic : en);
  const prefix = ar ? "/ar" : "";

  // Base pool for this route: all non-home works on /works hub, or one category on /works/:cat.
  const basePool = useMemo(() => {
    const publicVids = videos.filter((v) => v.category && v.category !== "home");
    if (cat === "all") return publicVids;
    return publicVids.filter((v) => v.category === cat);
  }, [videos, cat]);

  // Industry list ordered by owner's saved preference, with live counts for the current pool.
  const orderedIndustries = useMemo(() => {
    const keys = industryOrder(savedOrder.industries);
    return keys
      .map((k) => {
        const meta = INDUSTRIES.find((x) => x.key === k);
        if (!meta) return null;
        const matched = sectorList(basePool, k, savedOrder.sectors && savedOrder.sectors[k]).filter(
          (v) => cat === "all" || v.category === cat
        );
        return { ...meta, count: matched.length };
      })
      .filter(Boolean);
  }, [basePool, cat, savedOrder]);

  // Apply industry filter if selected.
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

  // The URL decides the language, so the document follows it: the CSS and the
  // shared WhatsApp button both read lang/dir from here.
  useEffect(() => {
    document.documentElement.lang = ar ? "ar" : "en";
    document.documentElement.dir = ar ? "rtl" : "ltr";
    try { window.dispatchEvent(new Event("mk-lang")); } catch (e) {}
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
  }, [cat, activeKind, activeSector]);

  function loadVideos() {
    setLoading(true);
    return getDocs(collection(db, "videos"))
      .then((s) => {
        const docs = s.docs.map((d) => ({ id: d.id, ...d.data() }));
        setSavedOrder(docs.find((d) => d.id === ORDER_DOC_ID) || {});
        const raw = docs
          .filter((v) => !v.id.startsWith("_"))
          .map((v) =>
            v.id === "OHkdV3yEbsNBHUsfCDXW"
              ? { ...v, url: "https://res.cloudinary.com/m6ukdjvl/video/upload/v1795649072/1-virone-ad23.mp4" }
              : v
          );
        setAllRaw(raw);
        const all = raw.filter((v) => !v.deleted);
        setVideos(all.sort((a, b) => (a.order ?? 0) - (b.order ?? 0)));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    trackVisit();
    loadVideos();
    setPlaying(null);
  }, [cat]);

  // VideoObject markup for the videos on this page. Google's video results need
  // a name, a thumbnail and an upload date, so a video without a real date in
  // the database is left out rather than published with a made-up one.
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

  const currentCatMeta = CATS.find((c) => c.key === cat);
  const currentSectorMeta = INDUSTRIES.find((i) => i.key === activeSector);
  const sectorQs = activeSector ? `?sector=${encodeURIComponent(activeSector)}` : "";
  const otherLang =
    (hub ? (ar ? "/works" : "/ar/works") : ar ? `/works/${cat}` : `/ar/works/${cat}`) + sectorQs;

  const galleryWaHref = (() => {
    if (currentSectorMeta) {
      const label = ar ? currentSectorMeta.ar : currentSectorMeta.en;
      return waLink(
        ar
          ? `مرحباً محمد! شفت أعمالك في مجال "${label}" على البورتفوليو ومهتم نعمل إعلان مشابه.`
          : `Hello Mohamed! I saw your "${label}" work on your portfolio and I'd like to discuss a similar project.`
      );
    }
    if (currentCatMeta) {
      const label = ar ? currentCatMeta.ar : currentCatMeta.en;
      return waLink(
        ar
          ? `مرحباً محمد! شفت أعمالك في "${label}" على البورتفوليو ومهتم نعمل مشروع مشابه.`
          : `Hello Mohamed! I saw your "${label}" work on your portfolio and I'd like to discuss a similar project.`
      );
    }
    return defaultWaLink(ar);
  })();

  function setSectorFilter(key) {
    const next = new URLSearchParams(search);
    if (!key || key === activeSector) next.delete("sector");
    else next.set("sector", key);
    setSearch(next, { replace: true });
  }

  function open(v) {
    setPlaying(v);
    trackVideoPlay(v);
  }

  function handleRequestSimilar() {
    setPlaying(null);
    navigate(`${ar ? "/ar" : "/"}#contact`);
  }

  // Three genuinely different pieces: one from each other category first, so the
  // end card never offers three videos from the same series.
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
      {/* The page title is the page's h1 for search; these rules keep it
          crisp and consistent across EN and AR. */}
      <style>{`.works h1{font-size:48px;margin:28px 0 22px}@media(max-width:650px){.works h1{font-size:32px;margin:20px 0 16px}}`}</style>
      <div className="works-top">
        <Link to={ar ? "/ar" : "/"} className="back-btn">
          {ar ? "→" : "←"} {t("Back", "رجوع")}
        </Link>
        <SiteNav ar={ar} />
        <Link className="lang-switch" to={otherLang}>
          {ar ? "English" : "العربية"}
        </Link>
      </div>

      <h1>{hub ? t("All Selected Works", "كل الأعمال المختارة") : (TITLES[cat] || TITLES.ai)[ar ? 1 : 0]}</h1>

      {hub &&
        (ar ? (
          <div className="works-intro">
            <p>أعمال إعلانات مختارة لبراندات العطور والصيدليات والتجميل والأزياء والإلكترونيات والأغذية في السعودية والإمارات وقطر.</p>
            <p>اختار القسم أو فلتر حسب مجال نشاطك لمشاهدة الأعمال الأقرب لبراندك.</p>
          </div>
        ) : (
          <p className="works-intro">
            Selected ad work for perfume, pharmacy, beauty, fashion, electronics and food brands across Saudi Arabia, the UAE and Qatar. Filter by format or industry below.
          </p>
        ))}

      <div className="category-links" role="navigation" aria-label={t("Work categories", "أقسام الأعمال")}>
        <Link to={`${prefix}/works`} className={hub ? "tab active" : "tab"}>
          {t("All Works", "كل الأعمال")}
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

      {!loading && orderedIndustries.some((i) => i.count > 0) && (
        <div className="industry-filter-bar" role="group" aria-label={t("Filter by industry", "تصفية حسب المجال")}>
          <button
            type="button"
            aria-pressed={!activeSector}
            className={"sector-pill" + (!activeSector ? " active" : "")}
            onClick={() => setSectorFilter("")}
          >
            {t("All Industries", "كل المجالات")}
            <span>{basePool.length}</span>
          </button>
          {orderedIndustries
            .filter((ind) => ind.count > 0 || ind.key === activeSector)
            .map((ind) => (
              <button
                type="button"
                key={ind.key}
                aria-pressed={activeSector === ind.key}
                className={"sector-pill" + (activeSector === ind.key ? " active" : "")}
                onClick={() => setSectorFilter(ind.key)}
              >
                {ar ? ind.ar : ind.en}
                <span>{ind.count}</span>
              </button>
            ))}
        </div>
      )}

      {formats.length > 1 && (
        <div className="cat-tabs">
          {formats.map((type) => (
            <button
              type="button"
              key={type}
              className={activeKind === type ? "tab active" : "tab"}
              onClick={() => setKind(type)}
            >
              {type === "short" ? t("Short Videos (9:16)", "فيديوهات قصيرة (9:16)") : t("Long Videos (16:9)", "فيديوهات طويلة (16:9)")}
            </button>
          ))}
        </div>
      )}

      <a className="audit-gallery-contact" href={galleryWaHref} target="_blank" rel="noreferrer">
        {currentSectorMeta
          ? t(
              `Request a ${currentSectorMeta.en} video on WhatsApp ↗`,
              `اطلب فيديو لمجال ${currentSectorMeta.ar} على واتساب ↗`
            )
          : t("Discuss a similar project on WhatsApp ↗", "اتكلم معايا على واتساب عن مشروع مشابه ↗")}
      </a>

      {owner && !hub && (
        <OwnerBar category={cat} allVideos={allRaw} onChanged={loadVideos} defaultType={activeKind || "short"} />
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
                <CardControls list={shownList} allVideos={allRaw} index={i} onChanged={loadVideos} />
              </div>
            ) : (
              cardEl
            );
          })}
        {!loading && shownList.length === 0 && (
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
          {t(`Load more (${shownList.length - shown} left)`, `شوف أكتر (فاضل ${shownList.length - shown})`)}
        </button>
      )}

      <div className="works-footer-wrap">
        <SiteFooter ar={ar} />
      </div>

      {playing && (
        <PlayerOverlay
          key={playing.id || playing.url}
          video={playing}
          playlist={shownList}
          suggestions={suggestionsFor(playing)}
          onClose={() => setPlaying(null)}
          onPick={(v) => setPlaying(v)}
          onRequestSimilar={handleRequestSimilar}
        />
      )}
    </section>
  );
}

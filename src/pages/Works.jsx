import { useEffect, useState } from "react";
import { useParams, useSearchParams, Link } from "react-router-dom";
import { db } from "../firebase";
import { collection, getDocs } from "firebase/firestore";
import { trackVisit, trackVideoPlay } from "../analytics";
import { thumb, thumbFallback, embedUrl } from "../youtube";
import PlayerOverlay from "../PlayerOverlay";
import { WA, SiteNav } from "../App";
import { useOwner, OwnerBar, CardControls } from "../ownerTools";

const CATS = [
  { key: "ai", en: "AI Creative Solutions", ar: "حلول إبداعية بالذكاء الاصطناعي" },
  { key: "motion", en: "Motion Magic", ar: "موشن جرافيك" },
  { key: "editing", en: "Video Editing", ar: "مونتاج الفيديو" },
  { key: "tv", en: "TV & Broadcast", ar: "تلفزيون وبث" },
];

const TITLES = {
  ai: ["AI Works", "أعمال الذكاء الاصطناعي"],
  motion: ["Motion Works", "أعمال الموشن جرافيك"],
  editing: ["Editing Works", "أعمال المونتاج"],
  tv: ["TV & Broadcast Works", "أعمال التلفزيون والبث"],
};

const PAGE_SIZE = 24;

export default function Works({ ar = false, hub = false }) {
  const { cat = "ai" } = useParams();
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [shown, setShown] = useState(PAGE_SIZE);
  const [playing, setPlaying] = useState(null);
  const [kind, setKind] = useState("short");
  const owner = useOwner();
  const [allRaw, setAllRaw] = useState([]);
  const [search] = useSearchParams();
  const t = (en, arabic) => (ar ? arabic : en);
  const formats = ["short", "long"].filter(type => videos.some(v => v.category === cat && (v.type || "short") === type));
  const activeKind = formats.includes(kind) ? kind : formats[0];
  const categoryVideos = videos.filter(v => v.category === cat);
  const shownList = videos.filter(v => v.category === cat && (v.type || "short") === activeKind);
  const visible = shownList.slice(0, shown);

  // The URL decides the language, so the document follows it: the CSS and the
  // shared WhatsApp button both read lang/dir from here.
  useEffect(() => {
    document.documentElement.lang = ar ? "ar" : "en";
    document.documentElement.dir = ar ? "rtl" : "ltr";
    try { window.dispatchEvent(new Event("mk-lang")); } catch (e) {}
  }, [ar]);

  useEffect(() => {
    const selected = videos.find(v => v.id === search.get("project") && v.category === cat);
    if (selected) { setKind(selected.type || "short"); setPlaying(selected); trackVideoPlay(selected); }
  }, [videos, cat, search]);
  useEffect(() => { setShown(PAGE_SIZE); }, [cat, activeKind]);

  function loadVideos() {
    setLoading(true);
    return getDocs(collection(db, "videos")).then((s) => {
      const raw = s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((v) => !v.id.startsWith("_")).map(v => v.id === "OHkdV3yEbsNBHUsfCDXW" ? {...v,url:"https://res.cloudinary.com/m6ukdjvl/video/upload/v1795649072/1-virone-ad23.mp4"} : v);
      setAllRaw(raw);
      const all = raw.filter((v) => !v.deleted);
      setVideos(all.sort((a, b) => (a.order ?? 0) - (b.order ?? 0)));
    }).catch(() => {}).finally(() => setLoading(false));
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
      if (typeof v === "string") { const t = Date.parse(v); return Number.isNaN(t) ? null : new Date(t); }
      if (typeof v === "object" && v.seconds != null) return new Date(v.seconds * 1000);
      return null;
    };
    const items = visible.map((v) => {
      const when = toDate(v.createdAt);
      const image = thumb(v.url);
      if (!when || !image || !v.title || Number.isNaN(when.getTime())) return null;
      return {
        "@type": "VideoObject",
        name: v.title,
        description: `${v.title} — ${ar ? current.ar : current.en}`,
        thumbnailUrl: image,
        uploadDate: when.toISOString(),
        embedUrl: embedUrl(v.url) || undefined,
        inLanguage: ar ? "ar" : "en",
        creator: { "@type": "Person", name: ar ? "محمد القباني" : "Mohamed Kbany" }
      };
    }).filter(Boolean);
    drop();
    if (!items.length) return undefined;
    const script = document.createElement("script");
    script.id = id;
    script.type = "application/ld+json";
    script.textContent = JSON.stringify({ "@context": "https://schema.org", "@graph": items });
    document.head.appendChild(script);
    return drop;
  }, [videos, cat, ar, activeKind, shown]);

  const current = CATS.find((c) => c.key === cat) || CATS[0];
  const here = hub ? (ar ? "/ar/works" : "/works") : (ar ? `/ar/works/${cat}` : `/works/${cat}`);
  const otherLang = hub ? (ar ? "/works" : "/ar/works") : (ar ? `/works/${cat}` : `/ar/works/${cat}`);

  function open(v) {
    setPlaying(v);
    trackVideoPlay(v);
  }

  // Three genuinely different pieces: one from each other category first, so the
  // end card never offers three videos from the same series.
  function suggestionsFor(v) {
    const others = videos.filter((x) => x.id !== v.id && x.category && x.category !== "home");
    const byCat = {};
    others.forEach((x) => { (byCat[x.category] = byCat[x.category] || []).push(x); });
    const cats = Object.keys(byCat).filter((c) => c !== v.category);
    for (let i = cats.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cats[i], cats[j]] = [cats[j], cats[i]]; }
    const out = [];
    for (const c of cats) { if (out.length >= 3) break; const arr = byCat[c]; out.push(arr[Math.floor(Math.random() * arr.length)]); }
    const same = (byCat[v.category] || []).filter((x) => !out.includes(x));
    while (out.length < 3 && same.length) out.push(same.splice(Math.floor(Math.random() * same.length), 1)[0]);
    return out.slice(0, 3);
  }

  return (
    <section className="works" dir={ar ? "rtl" : "ltr"}>
      {/* The page title is the page's h1 for search; these rules keep it
          exactly the size and spacing the h3 had. */}
      <style>{`.works h1{font-size:48px;margin:33px 0 48px}@media(max-width:650px){.works h1{font-size:36px}}`}</style>
      <div className="works-top">
        <Link to={ar ? "/ar" : "/"} className="back-btn">{ar ? "→" : "←"} {t("Back", "رجوع")}</Link>
        <SiteNav ar={ar} />
        <Link className="lang-switch" to={otherLang}>{ar ? "English" : "العربية"}</Link>
      </div>
      <h1>{hub ? t("Selected Video Work", "أعمال مختارة") : TITLES[cat][ar ? 1 : 0]}</h1>
      {hub && (ar ? (
        // Arabic: one thought per paragraph, so the two sentences are not one
        // block. Same words as the English line, only split where the full
        // stop already falls.
        <div className="works-intro">
          <p>أعمال إعلانات مختارة لبراندات العطور والصيدليات والتجميل والأزياء والإلكترونيات والأغذية في السعودية والإمارات وقطر.</p>
          <p>اختار القسم: إعلانات بالذكاء الاصطناعي، موشن جرافيك، مونتاج، أو إعلانات تلفزيونية.</p>
        </div>
      ) : (
        <p className="works-intro">
          Selected ad work for perfume, pharmacy, beauty, fashion, electronics and food brands across Saudi Arabia, the UAE and Qatar. Choose a section: AI ads, motion graphics, video editing or TV commercials.
        </p>
      ))}
      <div className="category-links">
        {CATS.map((c) => (
          <Link key={c.key} to={`${ar ? "/ar" : ""}/works/${c.key}`} className={c.key === cat ? "tab active" : "tab"}>{ar ? c.ar : c.en}</Link>
        ))}
      </div>
      <div className="cat-tabs">{formats.map(type => <button key={type} className={activeKind===type?"tab active":"tab"} onClick={()=>setKind(type)}>{type === "short" ? t("Short Videos", "فيديوهات قصيرة") : t("Long Videos", "فيديوهات طويلة")}</button>)}</div>
      <a className="audit-gallery-contact" href={WA} target="_blank" rel="noreferrer">{t("Discuss a similar project on WhatsApp ↗", "اتكلم معايا على واتساب عن مشروع مشابه ↗")}</a>
      {owner && <OwnerBar category={cat} allVideos={allRaw} onChanged={loadVideos} defaultType={activeKind || "short"} />}
      <div className={activeKind==="short"?"gallery shorts-gallery":"gallery"}>
        {loading && Array.from({ length: 8 }).map((_, i) => (
          <div key={"sk" + i} className="card skeleton" aria-hidden="true"><span className="sk-img" /><span className="sk-line" /></div>
        ))}
        {!loading && visible.map((v, i) => { const cardEl = (
          <button key={v.id} className="card" onClick={() => open(v)}>
            {thumb(v.url) && <img src={thumb(v.url)} onError={thumbFallback} alt={v.title || "video"} loading="lazy" />}
            <span className="play">▶</span>
            {v.title && <span className="card-title">{v.title}</span>}
          </button>); return owner ? <div key={v.id} style={{ position: "relative" }}>{cardEl}<CardControls list={shownList} allVideos={allRaw} index={i} onChanged={loadVideos} /></div> : cardEl; })}
        {!loading && categoryVideos.length === 0 && <p className="hint">{t("No videos in this category yet.", "لسه مفيش فيديوهات في القسم ده.")}</p>}
      </div>
      {!loading && shownList.length > shown && (
        <button className="btn load-more" onClick={() => setShown((n) => n + PAGE_SIZE)}>
          {t(`Load more (${shownList.length - shown} left)`, `شوف أكتر (فاضل ${shownList.length - shown})`)}
        </button>
      )}

      {playing && (
        <PlayerOverlay
          key={playing.id || playing.url}
          video={playing}
          suggestions={suggestionsFor(playing)}
          onClose={() => setPlaying(null)}
          onPick={(v) => setPlaying(v)}
        />
      )}
    </section>
  );
}

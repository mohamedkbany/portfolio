import { useMemo, useState } from "react";
import { db } from "../firebase";
import { collection, addDoc, updateDoc, doc, serverTimestamp, setDoc, writeBatch } from "firebase/firestore";
import { thumb, ytId, thumbFallback } from "../youtube";
import { INDUSTRIES, ORDER_DOC_ID, SUGGESTED_OCCASION_RE, industryOrder, sectorList } from "../sectors";
import { invalidateVideosCache } from "../dataCache";
import { fetchYouTubeTitle } from "../adminAnalytics";

const CATS = ["ai", "motion", "editing", "tv", "home"];
const ORDER_SECTIONS = [
  { key: "home", en: "Home — Selection", ar: "الرئيسية — المختارات", cat: "home" },
  { key: "ai:short", en: "AI — Shorts", ar: "AI — ريلز قصيرة", cat: "ai", type: "short" },
  { key: "ai:long", en: "AI — Long", ar: "AI — فيديوهات طويلة", cat: "ai", type: "long" },
  { key: "motion", en: "Motion", ar: "موشن جرافيك", cat: "motion" },
  { key: "editing", en: "Video Editing", ar: "مونتاج", cat: "editing" },
  { key: "tv", en: "TV & Broadcast", ar: "تلفزيون وبث", cat: "tv" },
];
const PINNED_YT = "po4fm-j5pt8";
const isDirectVideoUrl = (u) => /^https?:\/\/.+\.(mp4|webm|mov)(\?.*)?$/i.test(String(u || "").trim());
const orderNum = (v) => (typeof v.order === "number" ? v.order : Number(v.order) || 0);

function sectionList(videos, s) {
  return videos
    .filter((v) => !v.id.startsWith("_") && !v.deleted && v.category === s.cat && (!s.type || (v.type || "short") === s.type))
    .sort((a, b) => orderNum(a) - orderNum(b));
}

function moveIn(list, index, dir) {
  const j = index + dir;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[index], next[j]] = [next[j], next[index]];
  return next;
}

function moveToIndex(list, from, to) {
  const clamped = Math.max(0, Math.min(list.length - 1, to));
  if (from === clamped || from < 0 || from >= list.length) return list;
  const next = [...list];
  const [picked] = next.splice(from, 1);
  next.splice(clamped, 0, picked);
  return next;
}

function moveTop(list, index) {
  return moveToIndex(list, index, 0);
}

// Reusable Direct Position (#) Jump Box
function PosInput({ index, total, onJump }) {
  const [val, setVal] = useState(String(index + 1));
  const [editing, setEditing] = useState(false);

  function commit() {
    setEditing(false);
    const n = parseInt(val, 10);
    if (Number.isFinite(n) && n >= 1 && n <= total && n - 1 !== index) {
      onJump(n - 1);
    }
  }

  return (
    <input
      type="number"
      min={1}
      max={total}
      className="order-pos-input"
      value={editing ? val : String(index + 1)}
      onFocus={() => { setVal(String(index + 1)); setEditing(true); }}
      onChange={(e) => setVal(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }}
      title="اكتب الرقم للانتقال مباشرة"
      aria-label="Position"
    />
  );
}

export default function LibraryOrderView({ videos, reload, setMsg, msg, ar }) {
  const t = (en, arabic) => (ar ? arabic : en);
  const [subTab, setSubTab] = useState("library");

  // --- Single Add & Library Search/Filter ---
  const [catFilter, setCatFilter] = useState("ai");
  const [fmtFilter, setFmtFilter] = useState("all");
  const [searchQ, setSearchQ] = useState("");
  const [untaggedLibOnly, setUntaggedLibOnly] = useState(false);
  const [form, setForm] = useState({ url: "", title: "", type: "short", category: "ai", sectors: [] });
  const [fetchingTitle, setFetchingTitle] = useState(false);
  const [tagEditId, setTagEditId] = useState(null);
  const [busy, setBusy] = useState(false);

  // --- Bulk Import (up to 20 URLs at once) ---
  const [bulkText, setBulkText] = useState("");
  const [bulkCat, setBulkCat] = useState("ai");
  const [bulkType, setBulkType] = useState("short");
  const [bulkSectors, setBulkSectors] = useState([]);
  const [bulkItems, setBulkItems] = useState([]);
  const [bulkFetching, setBulkFetching] = useState(false);

  // --- Order & Industries ---
  const [sect, setSect] = useState("ai:short");
  const [drafts, setDrafts] = useState({});
  const [sectorKey, setSectorKey] = useState(INDUSTRIES[0].key);
  const [sectorDraft, setSectorDraft] = useState(null);
  const [indDraft, setIndDraft] = useState(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQ, setPickerQ] = useState("");
  const [untaggedPickerOnly, setUntaggedPickerOnly] = useState(false);
  const [dragIdx, setDragIdx] = useState(null);

  const activeAll = useMemo(
    () => videos.filter((v) => !v.id.startsWith("_") && !v.deleted),
    [videos]
  );

  const existingYtIds = useMemo(() => {
    const s = new Set();
    activeAll.forEach((v) => {
      const id = ytId(v.url);
      if (id) s.add(id);
    });
    return s;
  }, [activeAll]);

  const libShown = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return activeAll
      .filter((v) => {
        if (catFilter !== "all" && v.category !== catFilter) return false;
        if (fmtFilter !== "all" && (v.type || "short") !== fmtFilter) return false;
        if (untaggedLibOnly && Array.isArray(v.sectors) && v.sectors.length > 0) return false;
        if (!q) return true;
        return (
          (v.title || "").toLowerCase().includes(q) ||
          (v.url || "").toLowerCase().includes(q) ||
          (v.id || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => orderNum(a) - orderNum(b));
  }, [activeAll, catFilter, fmtFilter, searchQ, untaggedLibOnly]);

  // --- Single Add Helpers ---
  async function autoFetchSingleTitle(urlVal) {
    const target = urlVal || form.url;
    if (!ytId(target)) return;
    setFetchingTitle(true);
    const title = await fetchYouTubeTitle(target);
    if (title) setForm((f) => ({ ...f, title: f.title || title }));
    setFetchingTitle(false);
  }

  function toggleFormSector(key) {
    setForm((f) => ({
      ...f,
      sectors: f.sectors.includes(key) ? f.sectors.filter((k) => k !== key) : [...f.sectors, key],
    }));
  }

  async function addSingleVideo(e) {
    e.preventDefault();
    const url = form.url.trim();
    if (!ytId(url) && !isDirectVideoUrl(url)) {
      setMsg(t("Enter a valid YouTube URL or direct .mp4 link.", "أدخل رابط يوتيوب صحيح أو رابط .mp4 مباشر."));
      return;
    }
    setBusy(true);
    try {
      const catDocs = activeAll.filter((v) => v.category === form.category);
      const minOrder = catDocs.length ? Math.min(...catDocs.map(orderNum)) : 0;
      await addDoc(collection(db, "videos"), {
        url,
        title: form.title.trim(),
        type: form.type,
        category: form.category,
        ...(form.sectors.length ? { sectors: form.sectors } : {}),
        order: minOrder - 1,
        views: 0,
        createdAt: serverTimestamp(),
      });
      invalidateVideosCache();
      setForm({ url: "", title: "", type: form.type, category: form.category, sectors: [] });
      setMsg(t("Video added to top of section ✓", "تمت إضافة الفيديو في أول القسم ✓"));
      reload();
    } catch (err) {
      setMsg("Error: " + (err.message || "failed"));
    }
    setBusy(false);
  }

  async function saveVideoInline(v) {
    setBusy(true);
    try {
      await updateDoc(doc(db, "videos", v.id), {
        title: (v.title || "").trim(),
        category: v.category || "ai",
        type: v.type || "short",
      });
      invalidateVideosCache();
      setMsg(t("Saved ✓", "تم الحفظ ✓"));
      reload();
    } catch (e) {
      setMsg("Error: " + (e.message || "failed"));
    }
    setBusy(false);
  }

  async function toggleVideoSector(v, key) {
    if (busy) return;
    setBusy(true);
    try {
      const cur = Array.isArray(v.sectors) ? v.sectors : [];
      const next = cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key];
      await updateDoc(doc(db, "videos", v.id), { sectors: next });
      invalidateVideosCache();
      reload({ ...v, sectors: next });
      setMsg(t("Industries updated ✓", "تم تحديث المجالات ✓"));
    } catch (e) {
      setMsg("Error: " + (e.message || "failed"));
    }
    setBusy(false);
  }

  async function pinLibVideoTop(v) {
    setBusy(true);
    try {
      const sameCat = activeAll.filter((x) => x.category === v.category);
      const minOrder = sameCat.length ? Math.min(...sameCat.map(orderNum)) : 0;
      await updateDoc(doc(db, "videos", v.id), { order: minOrder - 1 });
      invalidateVideosCache();
      setMsg(t("Pinned to #1 ✓", "تم التثبيت في المركز #1 ✓"));
      reload();
    } catch (e) {
      setMsg("Error: " + (e.message || "failed"));
    }
    setBusy(false);
  }

  async function softDeleteVideo(v) {
    if (!window.confirm(t(`Hide "${v.title || v.url}" from site? (Can be restored in Settings)`, `إخفاء "${v.title || v.url}" من الموقع؟ (يمكنك استرجاعه من الإعدادات)`))) return;
    setBusy(true);
    try {
      await updateDoc(doc(db, "videos", v.id), { deleted: true, deletedAt: serverTimestamp() });
      invalidateVideosCache();
      setMsg(t("Video hidden (restorable in Settings).", "تم إخفاء الفيديو (يمكن استرجاعه من الإعدادات)."));
      reload();
    } catch (e) {
      setMsg("Error: " + (e.message || "failed"));
    }
    setBusy(false);
  }

  // --- Bulk Importer Helpers ---
  async function parseBulkUrls() {
    const lines = bulkText
      .split(/\r?\n|,|\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const seen = new Set();
    const parsed = [];
    for (const raw of lines) {
      const id = ytId(raw);
      if (!id || seen.has(id)) continue;
      seen.add(id);
      const isShortUrl = /youtube\.com\/shorts\//i.test(raw);
      parsed.push({
        id,
        url: isShortUrl ? `https://youtube.com/shorts/${id}` : `https://youtu.be/${id}`,
        title: "",
        category: bulkCat,
        type: isShortUrl ? "short" : bulkType,
        sectors: [...bulkSectors],
        duplicate: existingYtIds.has(id),
      });
      if (parsed.length >= 20) break;
    }
    if (!parsed.length) {
      setMsg(t("No valid YouTube URLs found.", "لم يتم العثور على روابط يوتيوب صالحة."));
      return;
    }
    setBulkFetching(true);
    setMsg(t(`Fetching titles for ${parsed.length} videos...`, `جارٍ جلب عناوين ${parsed.length} فيديو من يوتيوب...`));
    const withTitles = await Promise.all(
      parsed.map(async (item) => {
        const title = await fetchYouTubeTitle(item.url);
        return { ...item, title: title || item.id };
      })
    );
    setBulkItems(withTitles);
    setBulkFetching(false);
    setMsg(t(`Ready! Review and click Save Batch.`, `جاهز! راجع العناوين والمجالات واضغط حفظ الدفعة.`));
  }

  async function saveBulkBatch() {
    const toAdd = bulkItems.filter((x) => !x.duplicate);
    if (!toAdd.length) {
      setMsg(t("All videos are already in the library.", "كل هذه الفيديوهات موجودة بالفعل في المكتبة."));
      return;
    }
    setBusy(true);
    try {
      const batch = writeBatch(db);
      const minByCat = {};
      CATS.forEach((c) => {
        const docs = activeAll.filter((v) => v.category === c);
        minByCat[c] = docs.length ? Math.min(...docs.map(orderNum)) : 0;
      });
      // Reverse order so the first pasted video gets the lowest order (#1)
      [...toAdd].reverse().forEach((item) => {
        const nextOrd = (minByCat[item.category] ?? 0) - 1;
        minByCat[item.category] = nextOrd;
        const ref = doc(db, "videos", `yt_${item.id}`);
        batch.set(
          ref,
          {
            url: item.url,
            title: item.title.trim() || item.id,
            category: item.category,
            type: item.type,
            ...(item.sectors.length ? { sectors: item.sectors } : {}),
            order: nextOrd,
            views: 0,
            deleted: false,
            createdAt: serverTimestamp(),
          },
          { merge: true }
        );
      });
      await batch.commit();
      invalidateVideosCache();
      setBulkText("");
      setBulkItems([]);
      setMsg(t(`Added ${toAdd.length} videos in one batch ✓`, `تمت إضافة ${toAdd.length} فيديو دفعة واحدة بنجاح ✓`));
      reload();
    } catch (e) {
      setMsg("Error: " + (e.message || "failed"));
    }
    setBusy(false);
  }

  // --- Order & Industries Data ---
  const orderDoc = videos.find((v) => v.id === ORDER_DOC_ID) || {};
  const def = ORDER_SECTIONS.find((s) => s.key === sect) || ORDER_SECTIONS[0];
  const full = sectionList(videos, def);
  const pinned = def.key === "home" ? full.find((v) => ytId(v.url) === PINNED_YT) : null;
  const autoList = pinned ? full.filter((v) => v !== pinned) : full;
  const secList = drafts[def.key] || autoList;
  const secDirty = !!drafts[def.key];

  const sectorsMap = orderDoc.sectors || {};
  const sectorItems = sectorDraft || sectorList(videos, sectorKey, sectorsMap[sectorKey]);
  const industries = indDraft || industryOrder(orderDoc.industries);
  const sectorDirty = !!sectorDraft;
  const indDirty = !!indDraft;

  const sectorObj = (k) => INDUSTRIES.find((x) => x.key === k) || { key: k, en: k, ar: k };
  const sectorName = (k) => {
    const o = sectorObj(k);
    return ar ? o.ar : o.en;
  };

  const activeLibrary = activeAll.filter((v) => v.category !== "home");
  const currentSectorIds = new Set(sectorItems.map((v) => v.id));
  const addCandidates = activeLibrary.filter((v) => {
    if (currentSectorIds.has(v.id)) return false;
    if (untaggedPickerOnly && Array.isArray(v.sectors) && v.sectors.length > 0) return false;
    if (!pickerQ.trim()) return true;
    const q = pickerQ.trim().toLowerCase();
    return (v.title || "").toLowerCase().includes(q) || (v.category || "").toLowerCase().includes(q);
  });
  const suggestedOccasions =
    sectorKey === "occasions"
      ? activeLibrary.filter((v) => !currentSectorIds.has(v.id) && SUGGESTED_OCCASION_RE.test(v.title || ""))
      : [];

  function setSecDraft(next) {
    setDrafts((d) => ({ ...d, [def.key]: next }));
    setMsg("");
  }

  async function saveSectionOrder() {
    if (busy) return;
    setBusy(true);
    try {
      const values = secList.map(orderNum).sort((a, b) => a - b);
      const distinct = new Set(values).size === values.length;
      const targets = distinct ? values : values.map((_, i) => (values[0] || 0) + i);
      const ops = secList.map((v, i) => ({ v, order: targets[i] })).filter(({ v, order }) => orderNum(v) !== order);
      if (!ops.length) {
        setMsg(t("Nothing changed.", "لم يتغير الترتيب بعد."));
        setBusy(false);
        return;
      }
      const batch = writeBatch(db);
      ops.forEach(({ v, order }) => batch.update(doc(db, "videos", v.id), { order }));
      await batch.commit();
      invalidateVideosCache();
      setDrafts({});
      setMsg(t("Section order saved live ✓", "تم حفظ ترتيب القسم على الموقع ✓"));
      reload();
    } catch (e) {
      setMsg("Error: " + (e.message || "failed"));
    }
    setBusy(false);
  }

  async function saveIndustriesOrder() {
    if (busy) return;
    setBusy(true);
    try {
      await setDoc(doc(db, "videos", ORDER_DOC_ID), { category: "_order", industries }, { merge: true });
      invalidateVideosCache();
      setIndDraft(null);
      setMsg(t("Industry buttons order saved ✓", "تم حفظ ترتيب أزرار المجالات ✓"));
      reload();
    } catch (e) {
      setMsg("Error: " + (e.message || "failed"));
    }
    setBusy(false);
  }

  async function saveSectorOrder() {
    if (busy) return;
    setBusy(true);
    try {
      const next = { ...sectorsMap, [sectorKey]: sectorItems.map((v) => v.id) };
      await setDoc(doc(db, "videos", ORDER_DOC_ID), { category: "_order", sectors: next }, { merge: true });
      invalidateVideosCache();
      setSectorDraft(null);
      setMsg(t(`Saved order for ${sectorName(sectorKey)} ✓`, `تم حفظ ترتيب مجال ${sectorName(sectorKey)} ✓`));
      reload();
    } catch (e) {
      setMsg("Error: " + (e.message || "failed"));
    }
    setBusy(false);
  }

  async function addVideoToSector(v) {
    if (busy) return;
    setBusy(true);
    try {
      const cur = Array.isArray(v.sectors) ? v.sectors : [];
      const nextSectors = cur.includes(sectorKey) ? cur : [...cur, sectorKey];
      const nextIds = [v.id, ...sectorItems.map((x) => x.id).filter((id) => id !== v.id)];
      const batch = writeBatch(db);
      batch.update(doc(db, "videos", v.id), { sectors: nextSectors });
      batch.set(doc(db, "videos", ORDER_DOC_ID), { category: "_order", sectors: { ...sectorsMap, [sectorKey]: nextIds } }, { merge: true });
      await batch.commit();
      invalidateVideosCache();
      setSectorDraft(null);
      setMsg(t(`Added to #1 of ${sectorName(sectorKey)} ✓`, `تمت الإضافة لأول ${sectorName(sectorKey)} ✓`));
      reload();
    } catch (e) {
      setMsg("Error: " + (e.message || "failed"));
    }
    setBusy(false);
  }

  async function removeVideoFromSector(v) {
    if (busy || String(v.id).startsWith("sector-")) return;
    setBusy(true);
    try {
      const cur = Array.isArray(v.sectors) ? v.sectors : [];
      const nextSectors = cur.filter((k) => k !== sectorKey);
      const nextIds = sectorItems.map((x) => x.id).filter((id) => id !== v.id);
      const batch = writeBatch(db);
      batch.update(doc(db, "videos", v.id), { sectors: nextSectors });
      batch.set(doc(db, "videos", ORDER_DOC_ID), { category: "_order", sectors: { ...sectorsMap, [sectorKey]: nextIds } }, { merge: true });
      await batch.commit();
      invalidateVideosCache();
      setSectorDraft(null);
      setMsg(t("Removed from this industry (kept in library).", "تمت الإزالة من هذا المجال فقط (الفيديو باقٍ في المكتبة)."));
      reload();
    } catch (e) {
      setMsg("Error: " + (e.message || "failed"));
    }
    setBusy(false);
  }

  async function autoAddOccasions() {
    if (busy || !suggestedOccasions.length) return;
    setBusy(true);
    try {
      const batch = writeBatch(db);
      suggestedOccasions.forEach((v) => {
        const cur = Array.isArray(v.sectors) ? v.sectors : [];
        if (!cur.includes("occasions")) batch.update(doc(db, "videos", v.id), { sectors: [...cur, "occasions"] });
      });
      await batch.commit();
      invalidateVideosCache();
      setSectorDraft(null);
      setMsg(t(`Added ${suggestedOccasions.length} occasions videos ✓`, `تمت إضافة ${suggestedOccasions.length} فيديو مناسبات ✓`));
      reload();
    } catch (e) {
      setMsg("Error: " + (e.message || "failed"));
    }
    setBusy(false);
  }

  return (
    <div>
      <div className="view-head">
        <h3>🎬 {t("Library & Ordering", "المكتبة والترتيب")}</h3>
        <span className="muted">
          {t("Total active:", "الإجمالي الفعّال:")} {activeAll.length}
        </span>
      </div>

      <div className="cat-tabs" style={{ marginBottom: 16 }}>
        {[
          ["library", `📚 ${t("Library & Quick Add", "المكتبة وإضافة فيديو")}`],
          ["bulk", `⚡ ${t("Bulk Import (10x)", "إضافة جماعية (10 روابط)")}`],
          ["industries", `📂 ${t("10 Industries Order", "ترتيب الـ 10 مجالات")}`],
          ["sections", `↕ ${t("Sections Order", "ترتيب الأقسام")}`],
        ].map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            className={subTab === k ? "tab active" : "tab"}
            onClick={() => { setSubTab(k); setMsg(""); }}
          >
            {lbl}
          </button>
        ))}
      </div>

      {msg && <p className="msg">{msg}</p>}

      {/* SUBTAB 1: LIBRARY & QUICK ADD */}
      {subTab === "library" && (
        <div>
          <form className="panel add-form" onSubmit={addSingleVideo}>
            <input
              placeholder={t("Paste YouTube URL or .mp4 link", "الصق رابط يوتيوب أو .mp4")}
              value={form.url}
              onChange={(e) => setForm({ ...form, url: e.target.value })}
              onBlur={(e) => { if (!form.title && ytId(e.target.value)) autoFetchSingleTitle(e.target.value); }}
              required
            />
            <input
              placeholder={t("Video Title (auto-fetched)", "عنوان الفيديو (يُجلب تلقائياً)")}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
            <button
              type="button"
              className="btn"
              disabled={fetchingTitle || !ytId(form.url)}
              onClick={() => autoFetchSingleTitle(form.url)}
            >
              {fetchingTitle ? "…" : `✨ ${t("Auto Title", "جلب العنوان")}`}
            </button>
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {CATS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              <option value="short">Short 9:16</option>
              <option value="long">Long 16:9</option>
            </select>
            <button className="btn primary" type="submit" disabled={busy}>
              + {t("Add to Top", "إضافة للأول")}
            </button>
            <div className="admin-sector-picker">
              <span className="muted">{t("Industries:", "المجالات:")}</span>
              {INDUSTRIES.map((ind) => (
                <button
                  key={ind.key}
                  type="button"
                  className={form.sectors.includes(ind.key) ? "sector-chip active" : "sector-chip"}
                  onClick={() => toggleFormSector(ind.key)}
                >
                  {ar ? ind.ar : ind.en}
                </button>
              ))}
            </div>
          </form>

          {/* Search & Filters */}
          <div className="panel" style={{ padding: 14 }}>
            <div className="add-form" style={{ marginBottom: 10 }}>
              <input
                placeholder={t("🔍 Search library by title or YouTube ID...", "🔍 ابحث بالاسم أو كود اليوتيوب...")}
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
              />
              <select value={fmtFilter} onChange={(e) => setFmtFilter(e.target.value)}>
                <option value="all">{t("All Formats", "كل المقاسات")}</option>
                <option value="short">Short 9:16</option>
                <option value="long">Long 16:9</option>
              </select>
              <button
                type="button"
                className={untaggedLibOnly ? "sector-chip active" : "sector-chip"}
                onClick={() => setUntaggedLibOnly((u) => !u)}
              >
                {untaggedLibOnly ? `✓ ${t("Untagged only", "بدون مجال فقط")}` : t("Untagged only", "بدون مجال فقط")}
              </button>
            </div>
            <div className="cat-tabs" style={{ margin: 0 }}>
              <button type="button" className={catFilter === "all" ? "tab active" : "tab"} onClick={() => setCatFilter("all")}>
                {t("All", "الكل")} ({activeAll.length})
              </button>
              {CATS.map((c) => (
                <button key={c} type="button" className={catFilter === c ? "tab active" : "tab"} onClick={() => setCatFilter(c)}>
                  {c} ({activeAll.filter((v) => v.category === c).length})
                </button>
              ))}
            </div>
          </div>

          <div className="admin-list">
            {libShown.slice(0, 80).map((v) => {
              const vSectors = Array.isArray(v.sectors) ? v.sectors : [];
              return (
                <div key={v.id} className="admin-row-wrap">
                  <div className="admin-row">
                    {thumb(v.url) && <img src={thumb(v.url)} onError={thumbFallback} alt="" />}
                    <input value={v.title ?? ""} onChange={(e) => reload({ ...v, title: e.target.value })} />
                    <select
                      className="inline-select"
                      value={v.category || "ai"}
                      onChange={(e) => reload({ ...v, category: e.target.value })}
                      title={t("Category", "القسم")}
                    >
                      {CATS.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <select
                      className="inline-select"
                      value={v.type || "short"}
                      onChange={(e) => reload({ ...v, type: e.target.value })}
                      title={t("Format", "المقاس")}
                    >
                      <option value="short">9:16</option>
                      <option value="long">16:9</option>
                    </select>
                    <span className="muted">👁 {v.views || 0}</span>
                    <button type="button" className="btn" onClick={() => setTagEditId(tagEditId === v.id ? null : v.id)}>
                      {t("Industries", "مجالات")} ({vSectors.length})
                    </button>
                    <button type="button" className="btn" disabled={busy} onClick={() => pinLibVideoTop(v)}>
                      Top
                    </button>
                    <button type="button" className="btn primary" disabled={busy} onClick={() => saveVideoInline(v)}>
                      {t("Save", "حفظ")}
                    </button>
                    <button type="button" className="btn danger" disabled={busy} onClick={() => softDeleteVideo(v)}>
                      ✕
                    </button>
                  </div>
                  {tagEditId === v.id && (
                    <div className="admin-sector-picker">
                      {INDUSTRIES.map((ind) => (
                        <button
                          key={ind.key}
                          type="button"
                          disabled={busy}
                          className={vSectors.includes(ind.key) ? "sector-chip active" : "sector-chip"}
                          onClick={() => toggleVideoSector(v, ind.key)}
                        >
                          {vSectors.includes(ind.key) ? "✓ " : "+ "}
                          {ar ? ind.ar : ind.en}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            {libShown.length === 0 && <p className="muted">{t("No matching videos.", "لا توجد فيديوهات مطابقة.")}</p>}
          </div>
        </div>
      )}

      {/* SUBTAB 2: BULK YOUTUBE IMPORT */}
      {subTab === "bulk" && (
        <div className="panel">
          <h4>⚡ {t("Bulk YouTube Importer (Up to 20 URLs)", "إضافة دفعة روابط يوتيوب مرة واحدة (حتى 20 فيديو)")}</h4>
          <p className="muted" style={{ marginBottom: 12 }}>
            {t(
              "Paste your daily batch of Unlisted YouTube links (one per line). Titles & thumbnails are fetched automatically and duplicates are blocked.",
              "الصق الدفعة اليومية من روابط اليوتيوب (رابط في كل سطر) — هيجيب العناوين والصور تلقائياً ويمنع التكرار، وتضيفهم كلهم بضغطة واحدة!"
            )}
          </p>

          <textarea
            className="bulk-textarea"
            rows={6}
            dir="ltr"
            placeholder={"https://youtu.be/...\nhttps://youtube.com/shorts/...\nhttps://youtu.be/..."}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
          />

          <div className="add-form" style={{ marginTop: 10 }}>
            <select value={bulkCat} onChange={(e) => setBulkCat(e.target.value)}>
              {CATS.map((c) => <option key={c} value={c}>{t("Default section:", "القسم الافتراضي:")} {c}</option>)}
            </select>
            <select value={bulkType} onChange={(e) => setBulkType(e.target.value)}>
              <option value="short">{t("Default: Short 9:16", "المقاس الافتراضي: قصير 9:16")}</option>
              <option value="long">{t("Default: Long 16:9", "المقاس الافتراضي: طويل 16:9")}</option>
            </select>
            <button type="button" className="btn primary" disabled={bulkFetching || !bulkText.trim()} onClick={parseBulkUrls}>
              {bulkFetching ? t("Fetching titles...", "جارٍ جلب العناوين...") : `✨ ${t("Fetch Titles & Preview", "جلب العناوين والمعاينة")}`}
            </button>
          </div>

          <div className="admin-sector-picker" style={{ marginTop: 8 }}>
            <span className="muted">{t("Default industries for batch:", "مجالات افتراضية للدفعة:")}</span>
            {INDUSTRIES.map((ind) => (
              <button
                key={ind.key}
                type="button"
                className={bulkSectors.includes(ind.key) ? "sector-chip active" : "sector-chip"}
                onClick={() =>
                  setBulkSectors((cur) => (cur.includes(ind.key) ? cur.filter((k) => k !== ind.key) : [...cur, ind.key]))
                }
              >
                {ar ? ind.ar : ind.en}
              </button>
            ))}
          </div>

          {bulkItems.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <div className="view-head">
                <strong>
                  {t("Preview", "معاينة الدفعة")} ({bulkItems.filter((x) => !x.duplicate).length} {t("new", "جديد")})
                </strong>
                <button type="button" className="btn primary" disabled={busy} onClick={saveBulkBatch}>
                  {busy ? t("Saving...", "جارٍ الحفظ...") : `🚀 ${t("Save All to Portfolio", "حفظ الدفعة كلها في البورتفوليو")}`}
                </button>
              </div>
              <div className="admin-list">
                {bulkItems.map((item, idx) => (
                  <div key={item.id} className="admin-row-wrap">
                    <div className="admin-row" style={{ opacity: item.duplicate ? 0.5 : 1 }}>
                      <img src={thumb(item.url)} onError={thumbFallback} alt="" />
                      <input
                        value={item.title}
                        onChange={(e) =>
                          setBulkItems((arr) => arr.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)))
                        }
                      />
                      <select
                        className="inline-select"
                        value={item.category}
                        onChange={(e) =>
                          setBulkItems((arr) => arr.map((x, i) => (i === idx ? { ...x, category: e.target.value } : x)))
                        }
                      >
                        {CATS.map((c) => <option key={c} value={c}>{c}</option>)}
                      </select>
                      <select
                        className="inline-select"
                        value={item.type}
                        onChange={(e) =>
                          setBulkItems((arr) => arr.map((x, i) => (i === idx ? { ...x, type: e.target.value } : x)))
                        }
                      >
                        <option value="short">9:16</option>
                        <option value="long">16:9</option>
                      </select>
                      {item.duplicate && <span className="lead-pill">{t("Already exists", "موجود مسبقاً")}</span>}
                      <button
                        type="button"
                        className="btn danger"
                        onClick={() => setBulkItems((arr) => arr.filter((_, i) => i !== idx))}
                      >
                        ✕
                      </button>
                    </div>
                    {!item.duplicate && (
                      <div className="admin-sector-picker">
                        {INDUSTRIES.map((ind) => (
                          <button
                            key={ind.key}
                            type="button"
                            className={item.sectors.includes(ind.key) ? "sector-chip active" : "sector-chip"}
                            onClick={() =>
                              setBulkItems((arr) =>
                                arr.map((x, i) =>
                                  i === idx
                                    ? {
                                        ...x,
                                        sectors: x.sectors.includes(ind.key)
                                          ? x.sectors.filter((k) => k !== ind.key)
                                          : [...x.sectors, ind.key],
                                      }
                                    : x
                                )
                              )
                            }
                          >
                            {ar ? ind.ar : ind.en}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 3: 10 INDUSTRIES ORDER & VIDEOS */}
      {subTab === "industries" && (
        <div>
          <div className="panel">
            <h4>{t("The 10 Industry Buttons (Drag or type # to reorder)", "ترتيب أزرار الـ 10 مجالات (اسحب أو اكتب الرقم)")}</h4>
            {industries.map((k, i) => (
              <div
                key={k}
                className="order-row draggable-row"
                draggable
                onDragStart={() => setDragIdx(i)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIdx != null && dragIdx !== i) {
                    setIndDraft(moveToIndex(industries, dragIdx, i));
                    setMsg("");
                  }
                  setDragIdx(null);
                }}
              >
                <span className="drag-grip" aria-hidden="true">⋮⋮</span>
                <PosInput index={i} total={industries.length} onJump={(to) => setIndDraft(moveToIndex(industries, i, to))} />
                <span className="order-title">
                  {sectorName(k)} <span className="muted">· {sectorList(videos, k, sectorsMap[k]).length}</span>
                </span>
                <span className="order-tools">
                  <button type="button" className="btn" onClick={() => setIndDraft(moveIn(industries, i, -1))} disabled={i === 0}>↑</button>
                  <button type="button" className="btn" onClick={() => setIndDraft(moveIn(industries, i, 1))} disabled={i === industries.length - 1}>↓</button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => { setSectorKey(k); setSectorDraft(null); setPickerOpen(false); setMsg(""); }}
                  >
                    {t("Manage", "إدارة")}
                  </button>
                </span>
              </div>
            ))}
            <div className="order-actions">
              <button type="button" className="btn primary" onClick={saveIndustriesOrder} disabled={busy || !indDirty}>
                {busy ? t("Saving...", "جارٍ الحفظ...") : t("Save button order", "حفظ ترتيب الأزرار")}
              </button>
              <button type="button" className="btn" onClick={() => setIndDraft(null)} disabled={!indDirty}>
                {t("Discard", "تراجع")}
              </button>
            </div>
          </div>

          <div className="panel">
            <h4>
              {t(`Videos inside "${sectorName(sectorKey)}"`, `فيديوهات مجال «${sectorName(sectorKey)}»`)} ({sectorItems.length})
            </h4>
            <p className="muted" style={{ marginBottom: 10 }}>
              {t(
                "Drag rows, type a position number (#), or click Top — then Save.",
                "اسحب أي فيديو بالماوس أو اكتب رقم ترتيبه مباشرة أو اضغط Top ثم احفظ."
              )}
            </p>
            <div className="cat-tabs">
              {industries.map((k) => (
                <button
                  key={k}
                  type="button"
                  className={k === sectorKey ? "tab active" : "tab"}
                  onClick={() => { setSectorKey(k); setSectorDraft(null); setPickerOpen(false); setMsg(""); }}
                >
                  {sectorName(k)}
                </button>
              ))}
            </div>

            <div className="order-actions" style={{ marginBottom: 12 }}>
              <button type="button" className="btn primary" onClick={() => setPickerOpen((o) => !o)}>
                {pickerOpen ? t("Hide picker", "إخفاء القائمة") : `+ ${t("Add existing video", "إضافة فيديو من المكتبة")}`}
              </button>
              {suggestedOccasions.length > 0 && (
                <button type="button" className="btn" disabled={busy} onClick={autoAddOccasions}>
                  ✨ {t(`Auto-add ${suggestedOccasions.length} occasions`, `إضافة تلقائية (${suggestedOccasions.length} مناسبات)`)}
                </button>
              )}
            </div>

            {pickerOpen && (
              <div className="admin-add-picker">
                <div className="add-form" style={{ marginBottom: 10 }}>
                  <input
                    placeholder={t("Search library by title...", "ابحث في المكتبة بالاسم...")}
                    value={pickerQ}
                    onChange={(e) => setPickerQ(e.target.value)}
                  />
                  <button
                    type="button"
                    className={untaggedPickerOnly ? "sector-chip active" : "sector-chip"}
                    onClick={() => setUntaggedPickerOnly((u) => !u)}
                  >
                    {untaggedPickerOnly ? `✓ ${t("Untagged only", "بدون مجال فقط")}` : t("Untagged only", "بدون مجال فقط")}
                  </button>
                </div>
                <div className="admin-picker-list">
                  {addCandidates.slice(0, 30).map((v) => (
                    <div key={v.id} className="order-row">
                      {thumb(v.url) && <img src={thumb(v.url)} onError={thumbFallback} alt="" />}
                      <span className="order-title">
                        {v.title || ytId(v.url) || v.id} <span className="muted">· {v.category}</span>
                      </span>
                      <button type="button" className="btn primary" disabled={busy} onClick={() => addVideoToSector(v)}>
                        + {t("Add", "إضافة")}
                      </button>
                    </div>
                  ))}
                  {addCandidates.length === 0 && <p className="muted">{t("No matching videos.", "لا توجد نتائج.")}</p>}
                </div>
              </div>
            )}

            {sectorItems.map((v, i) => (
              <div
                key={v.id}
                className="order-row draggable-row"
                draggable
                onDragStart={() => setDragIdx(i)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIdx != null && dragIdx !== i) {
                    setSectorDraft(moveToIndex(sectorItems, dragIdx, i));
                    setMsg("");
                  }
                  setDragIdx(null);
                }}
              >
                <span className="drag-grip" aria-hidden="true">⋮⋮</span>
                {thumb(v.url) && <img src={thumb(v.url)} onError={thumbFallback} alt="" />}
                <PosInput index={i} total={sectorItems.length} onJump={(to) => setSectorDraft(moveToIndex(sectorItems, i, to))} />
                <span className="order-title">{v.title || ytId(v.url) || v.id}</span>
                <span className="order-tools">
                  <button type="button" className="btn" onClick={() => setSectorDraft(moveTop(sectorItems, i))} disabled={i === 0}>Top</button>
                  <button type="button" className="btn" onClick={() => setSectorDraft(moveIn(sectorItems, i, -1))} disabled={i === 0}>↑</button>
                  <button type="button" className="btn" onClick={() => setSectorDraft(moveIn(sectorItems, i, 1))} disabled={i === sectorItems.length - 1}>↓</button>
                  {!String(v.id).startsWith("sector-") && (
                    <button type="button" className="btn danger" disabled={busy} onClick={() => removeVideoFromSector(v)} title={t("Remove from this industry", "إزالة من المجال فقط")}>
                      ✕
                    </button>
                  )}
                </span>
              </div>
            ))}

            <div className="order-actions">
              <button type="button" className="btn primary" onClick={saveSectorOrder} disabled={busy || !sectorDirty}>
                {busy ? t("Saving...", "جارٍ الحفظ...") : t("Save industry order", "حفظ ترتيب المجال")}
              </button>
              <button type="button" className="btn" onClick={() => setSectorDraft(null)} disabled={!sectorDirty}>
                {t("Discard", "تراجع")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 4: SECTIONS ORDER */}
      {subTab === "sections" && (
        <div className="panel">
          <div className="cat-tabs">
            {ORDER_SECTIONS.map((s) => (
              <button
                key={s.key}
                type="button"
                className={s.key === sect ? "tab active" : "tab"}
                onClick={() => { setSect(s.key); setMsg(""); }}
              >
                {ar ? s.ar : s.en} ({sectionList(videos, s).length})
              </button>
            ))}
          </div>
          {pinned && (
            <div className="order-row">
              {thumb(pinned.url) && <img src={thumb(pinned.url)} onError={thumbFallback} alt="" />}
              <span className="order-num">1</span>
              <span className="order-title">{pinned.title || "Fixed first card"}</span>
              <span className="order-pinned">{t("Pinned hero card", "مثبت في البداية")}</span>
            </div>
          )}
          {secList.map((v, i) => (
            <div
              key={v.id}
              className="order-row draggable-row"
              draggable
              onDragStart={() => setDragIdx(i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragIdx != null && dragIdx !== i) {
                  setSecDraft(moveToIndex(secList, dragIdx, i));
                }
                setDragIdx(null);
              }}
            >
              <span className="drag-grip" aria-hidden="true">⋮⋮</span>
              {thumb(v.url) && <img src={thumb(v.url)} onError={thumbFallback} alt="" />}
              <PosInput index={i} total={secList.length} onJump={(to) => setSecDraft(moveToIndex(secList, i, to))} />
              <span className="order-title">{v.title || ytId(v.url) || v.id}</span>
              <span className="order-tools">
                <button type="button" className="btn" onClick={() => setSecDraft(moveTop(secList, i))} disabled={i === 0}>Top</button>
                <button type="button" className="btn" onClick={() => setSecDraft(moveIn(secList, i, -1))} disabled={i === 0}>↑</button>
                <button type="button" className="btn" onClick={() => setSecDraft(moveIn(secList, i, 1))} disabled={i === secList.length - 1}>↓</button>
              </span>
            </div>
          ))}
          {secList.length === 0 && <p className="muted">{t("No videos in this section.", "لا توجد فيديوهات في هذا القسم.")}</p>}
          <div className="order-actions">
            <button type="button" className="btn primary" onClick={saveSectionOrder} disabled={busy || !secDirty}>
              {busy ? t("Saving...", "جارٍ الحفظ...") : t("Save order", "حفظ الترتيب")}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setDrafts((d) => { const n = { ...d }; delete n[def.key]; return n; })}
              disabled={!secDirty}
            >
              {t("Discard", "تراجع")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

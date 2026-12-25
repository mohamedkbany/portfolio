// Industry (sector) definitions and the ordering rules shared by the home page,
// industry landing pages, and the admin panel, so all read the same saved order.
//
// The order the owner sets lives in one document in the videos collection,
// "videos/_order". Documents whose id starts with "_" are never treated as
// videos by any page, so it is invisible on the site.
//
//   { category: "_order",
//     industries: ["perfume", "pharmacy", ...],            // the industry buttons
//     sectors: { pharmacy: ["id", "id", ...], ... } }      // the videos inside one industry
//
// Anything missing from a saved list keeps its automatic position, so a list
// that was never saved looks cleanly sorted.

import {
  PREVIEW_LOCAL_EXTRAS,
  PREVIEW_LOGO_EXTRAS,
  PREVIEW_SECTOR_ORDER,
  PREVIEW_TITLE_OVERRIDES,
} from "./previewSectorPlan";

export const ORDER_DOC_ID = "_order";

// Strongest commercial order for Egypt & Gulf brands (10 industries = 5 balanced 2-col rows).
export const INDUSTRIES = [
  { key: "perfume", en: "Perfume", ar: "العطور" },
  { key: "pharmacy", en: "Pharmacy", ar: "الصيدليات" },
  { key: "occasions", en: "Holidays & Events", ar: "المناسبات والأعياد" },
  { key: "trends", en: "Trends", ar: "تريند" },
  { key: "fashion", en: "Fashion", ar: "الأزياء" },
  { key: "beauty", en: "Beauty", ar: "التجميل" },
  { key: "ugc", en: "UGC", ar: "UGC" },
  { key: "food", en: "Food & drinks", ar: "الأكل والمشروبات" },
  { key: "electronics", en: "Electronics", ar: "الإلكترونيات" },
  { key: "sports", en: "Sports", ar: "الرياضة" },
];

// Pattern used in Admin to suggest existing Gulf National Day / Eid / Ramadan / Seasonal videos for "occasions".
export const SUGGESTED_OCCASION_RE =
  /eid|ramadan|national|founding|sports day|white friday|holiday|عيد|رمضان|وطني|تأسيس|الاتحاد|مناسبة|الجمعة/i;

// UGC videos that live on Cloudinary rather than in Firestore. They belong to
// the UGC industry and can be ordered with the rest of it.
export const SECTOR_EXTRAS_RAW = [{"id": "sector-zahra-0", "title": "Zahrat Haneen - Huggies UGC", "url": "https://res.cloudinary.com/vgnnxs1g/video/upload/v1795386347/zahrat_haneen/ygzlkpcsu7isnxehe9yx.mp4", "category": "ai", "type": "short"}, {"id": "sector-zahra-1", "title": "Zahrat Haneen - Garnier Color Naturals UGC", "url": "https://res.cloudinary.com/vgnnxs1g/video/upload/v1795386351/zahrat_haneen/bjz3fnpp0sxmd3xl1cvh.mp4", "category": "ai", "type": "short"}, {"id": "sector-zahra-2", "title": "Zahrat Haneen - Sunsilk UGC", "url": "https://res.cloudinary.com/vgnnxs1g/video/upload/v1795386353/zahrat_haneen/yvzfzmk2ak0sbkyx4pon.mp4", "category": "ai", "type": "short"}, {"id": "sector-zahra-3", "title": "Zahrat Haneen - Isilac UGC", "url": "https://res.cloudinary.com/vgnnxs1g/video/upload/v1795386355/zahrat_haneen/sidudt4nrazk2yj5moul.mp4", "category": "ai", "type": "short"}, {"id": "sector-zahra-4", "title": "Zahrat Haneen - NAN Optipro UGC", "url": "https://res.cloudinary.com/vgnnxs1g/video/upload/v1795386357/zahrat_haneen/fnvmcmh9giksxgbw4xut.mp4", "category": "ai", "type": "short"}, {"id": "sector-zahra-5", "title": "Zahrat Haneen - Bambi UGC", "url": "https://res.cloudinary.com/vgnnxs1g/video/upload/v1795386359/zahrat_haneen/izcstjonfhaljlhfg6qx.mp4", "category": "ai", "type": "short"}];
export const SECTOR_EXTRAS = SECTOR_EXTRAS_RAW.map((v, i) => ({ ...v, sectors: ["ugc"], sectorRank: { ugc: i * 2 + 0.5 } }));

// The rank is stored as a number on newer videos and as a numeric string on
// older ones, so it is always read as a number here.
export function rankOf(v, key) {
  const r = v && v.sectorRank && v.sectorRank[key];
  if (r == null) return 999;
  const n = Number(r);
  return Number.isFinite(n) ? n : 999;
}

function createdMs(v) {
  const c = v && v.createdAt;
  if (c == null) return 0;
  if (typeof c === "number") return c < 1e12 ? c * 1000 : c;
  if (typeof c === "string") {
    const t = Date.parse(c);
    return Number.isNaN(t) ? 0 : t;
  }
  if (typeof c === "object" && c.seconds != null) return c.seconds * 1000;
  return 0;
}

// Every video that belongs to one industry, in the order a visitor sees:
// 1) Owner's saved order in videos/_order,
// 2) Explicit sectorRank,
// 3) Most watched,
// 4) Newest uploads first (so newly added work surfaces near the top instead of random doc IDs),
// 5) Category order fallback.
export function sectorList(all, key, savedOrder) {
  const pool = [...(all || []), ...SECTOR_EXTRAS, ...PREVIEW_LOGO_EXTRAS, ...PREVIEW_LOCAL_EXTRAS];
  const previewIds = PREVIEW_SECTOR_ORDER[key];
  if (Array.isArray(previewIds)) {
    const byId = new Map();
    for (const v of pool) {
      if (!v || !v.id || byId.has(v.id)) continue;
      const overrideTitle = PREVIEW_TITLE_OVERRIDES[v.id];
      byId.set(v.id, overrideTitle ? { ...v, title: overrideTitle } : v);
    }
    const ordered = [];
    const seen = new Set();
    for (const id of previewIds) {
      if (seen.has(id)) continue;
      const item = byId.get(id);
      if (item) {
        seen.add(id);
        ordered.push(item);
      }
    }
    return ordered;
  }

  const items = pool.filter((v) => Array.isArray(v.sectors) && v.sectors.includes(key));
  const pos = new Map((Array.isArray(savedOrder) ? savedOrder : []).map((id, i) => [id, i]));
  return items.sort((a, b) => {
    const pa = pos.has(a.id) ? pos.get(a.id) : Infinity;
    const pb = pos.has(b.id) ? pos.get(b.id) : Infinity;
    if (pa !== pb) return pa < pb ? -1 : 1;
    const ra = rankOf(a, key), rb = rankOf(b, key);
    if (ra !== rb) return ra - rb;
    const dv = (b.views || 0) - (a.views || 0);
    if (dv !== 0) return dv;
    const dt = createdMs(b) - createdMs(a);
    if (dt !== 0) return dt;
    return (a.order ?? 9999) - (b.order ?? 9999);
  });
}

// The industry keys in display order: the saved order first, then any industry
// the saved list does not mention, in the default order.
export function industryOrder(saved) {
  const known = INDUSTRIES.map((i) => i.key);
  const list = (Array.isArray(saved) ? saved : []).filter((k) => known.includes(k));
  known.forEach((k) => { if (!list.includes(k)) list.push(k); });
  return list;
}

// Industry (sector) definitions and the ordering rules shared by the home page
// and the admin panel, so both read the same saved order.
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
// that was never saved looks exactly as it did before.

export const ORDER_DOC_ID = "_order";

// The industry buttons, in the order used when nothing has been saved yet.
export const INDUSTRIES = [
  { key: "perfume", en: "Perfume", ar: "العطور" },
  { key: "pharmacy", en: "Pharmacy", ar: "الصيدليات" },
  { key: "beauty", en: "Beauty", ar: "التجميل" },
  { key: "fashion", en: "Fashion", ar: "الأزياء" },
  { key: "sports", en: "Sports", ar: "الرياضة" },
  { key: "electronics", en: "Electronics", ar: "الإلكترونيات" },
  { key: "food", en: "Food & drinks", ar: "الأكل والمشروبات" },
  { key: "ugc", en: "UGC", ar: "UGC" },
];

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

// Every video that belongs to one industry, in the order a visitor sees:
// the saved order first, then the automatic rank, then the most watched.
export function sectorList(all, key, savedOrder) {
  const pool = [...(all || []), ...SECTOR_EXTRAS];
  const items = pool.filter((v) => Array.isArray(v.sectors) && v.sectors.includes(key));
  const pos = new Map((Array.isArray(savedOrder) ? savedOrder : []).map((id, i) => [id, i]));
  return items.sort((a, b) => {
    const pa = pos.has(a.id) ? pos.get(a.id) : Infinity;
    const pb = pos.has(b.id) ? pos.get(b.id) : Infinity;
    if (pa !== pb) return pa < pb ? -1 : 1;
    const ra = rankOf(a, key), rb = rankOf(b, key);
    if (ra !== rb) return ra - rb;
    return (b.views || 0) - (a.views || 0);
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

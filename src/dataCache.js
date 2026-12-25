// In-memory + localStorage stale-while-revalidate cache for public portfolio collections.
// Zero top-level Firebase imports: cached reads resolve in 0ms and Firebase is loaded
// dynamically in the background only when a fresh network fetch is needed.

const TTL_MS = 10 * 60 * 1000; // 10 minutes fresh window
const LS_VIDEOS = "mk_cache_videos_v1";
const LS_LOGOS = "mk_cache_logos_v1";

let memVideos = null;
let memVideosAt = 0;
let inflightVideos = null;

let memLogos = null;
let memLogosAt = 0;
let inflightLogos = null;

async function loadFirestore() {
  const { db, collection, getDocs } = await import("./firebase-client");
  return { db, collection, getDocs };
}

function readStorage(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.data)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeStorage(key, data) {
  try {
    // Strip Firestore Timestamp prototype methods cleanly into plain JSON-safe values
    // (createdAt.seconds survives JSON serialization for VideoObject JSON-LD).
    localStorage.setItem(key, JSON.stringify({ at: Date.now(), data }));
  } catch {}
}

export function getCachedVideos() {
  if (memVideos) return memVideos;
  const stored = readStorage(LS_VIDEOS);
  if (stored) {
    memVideos = stored.data;
    memVideosAt = stored.at || 0;
    return memVideos;
  }
  return null;
}

export function getCachedLogos() {
  if (memLogos) return memLogos;
  const stored = readStorage(LS_LOGOS);
  if (stored) {
    memLogos = stored.data;
    memLogosAt = stored.at || 0;
    return memLogos;
  }
  return null;
}

export function invalidateVideosCache() {
  memVideos = null;
  memVideosAt = 0;
  inflightVideos = null;
  try { localStorage.removeItem(LS_VIDEOS); } catch {}
}

export function fetchVideosDocs({ force = false } = {}) {
  if (!force) {
    getCachedVideos();
    if (memVideos && Date.now() - memVideosAt < TTL_MS) {
      return Promise.resolve(memVideos);
    }
    if (inflightVideos) return inflightVideos;
  }

  const req = loadFirestore()
    .then(({ db, collection, getDocs }) => getDocs(collection(db, "videos")))
    .then((snap) => {
      const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      memVideos = docs;
      memVideosAt = Date.now();
      writeStorage(LS_VIDEOS, docs);
      return docs;
    })
    .finally(() => {
      if (inflightVideos === req) inflightVideos = null;
    });

  inflightVideos = req;
  return req;
}

export function fetchLogosDocs({ force = false } = {}) {
  if (!force) {
    getCachedLogos();
    if (memLogos && Date.now() - memLogosAt < TTL_MS) {
      return Promise.resolve(memLogos);
    }
    if (inflightLogos) return inflightLogos;
  }

  const req = loadFirestore()
    .then(({ db, collection, getDocs }) => getDocs(collection(db, "Logos")))
    .then((snap) => {
      const docs = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      memLogos = docs;
      memLogosAt = Date.now();
      writeStorage(LS_LOGOS, docs);
      return docs;
    })
    .finally(() => {
      if (inflightLogos === req) inflightLogos = null;
    });

  inflightLogos = req;
  return req;
}

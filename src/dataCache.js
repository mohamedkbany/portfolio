// In-memory + localStorage stale-while-revalidate cache for public portfolio collections.
// Zero top-level Firebase SDK imports: cached reads resolve in 0ms and the SDK is loaded
// dynamically in the background only when a fresh network fetch is needed. The project id
// and web API key come from the dependency-free metadata module.
import { FB_PROJECT_ID, FB_API_KEY } from "./firebase-meta";

// The public site must not re-read the whole collection on every visit: Firestore's
// free daily read quota is what took the site down once. A browser keeps its copy for
// half a day and refreshes it quietly in the background after that.
const TTL_MS = 12 * 60 * 60 * 1000;
const SNAPSHOT_URL = "/data/videos.json";
// The admin keeps one Firestore document holding the whole library (written after every
// edit). One document read replaces the 217-document collection read for every visitor.
const SNAPSHOT_DOC_URL = `https://firestore.googleapis.com/v1/projects/${FB_PROJECT_ID}/databases/(default)/documents/videos/_snapshot?key=${FB_API_KEY}`;
const LS_VIDEOS = "mk_cache_videos_v2";
const LS_LOGOS = "mk_cache_logos_v1";

let memVideos = null;
let memVideosAt = 0;
let inflightVideos = null;
let snapshotPromise = null;
let docSnapshotPromise = null;

let memLogos = null;
let memLogosAt = 0;
let inflightLogos = null;

async function loadFirestore() {
  const { db, collection, getDocs } = await import("./firebase-lite");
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

// A build-time copy of the collection, served as a static file. It is the last
// resort when Firestore refuses to answer (quota exhausted, offline, outage), so the
// portfolio still renders for a visitor with an empty cache.
function loadSnapshot() {
  if (!snapshotPromise) {
    snapshotPromise = fetch(SNAPSHOT_URL, { cache: "force-cache" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => (j && Array.isArray(j.videos) ? j.videos : null))
      .catch(() => null);
  }
  return snapshotPromise;
}

// The admin-written single document. Its payload is the same array of documents the
// collection read returns, so everything downstream is unchanged.
function loadDocSnapshot() {
  if (!docSnapshotPromise) {
    docSnapshotPromise = fetch(SNAPSHOT_DOC_URL, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        const raw = j && j.fields && j.fields.payload && j.fields.payload.stringValue;
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) && parsed.length ? parsed : null;
      })
      .catch(() => null);
  }
  return docSnapshotPromise;
}

function writeStorage(key, data) {
  try {
    // Strip Firestore Timestamp prototype methods cleanly into plain JSON-safe values
    // (createdAt.seconds survives JSON serialization for VideoObject JSON-LD).
    localStorage.setItem(key, JSON.stringify({ at: Date.now(), data }));
  } catch {}
}

// Every prerendered page carries the library inline (window.__MK_SNAPSHOT__), so a
// cold visitor paints the real cards immediately and needs no network read at all.
function readInlineSnapshot() {
  try {
    const snap = typeof window !== "undefined" ? window.__MK_SNAPSHOT__ : null;
    if (!snap || !Array.isArray(snap.videos) || !snap.videos.length) return null;
    return { data: snap.videos, at: typeof snap.at === "number" ? snap.at : Date.now() };
  } catch {
    return null;
  }
}

export function getCachedVideos() {
  if (memVideos) return memVideos;
  const stored = readStorage(LS_VIDEOS);
  if (stored) {
    memVideos = stored.data;
    memVideosAt = stored.at || 0;
    return memVideos;
  }
  const inline = readInlineSnapshot();
  if (inline) {
    memVideos = inline.data;
    memVideosAt = inline.at;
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

function fetchVideosVia(loader) {
  const req = loader()
    .then((docs) => {
      if (!docs || !docs.length) throw new Error("empty library");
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

function fetchVideosFromSnapshotDoc() {
  return fetchVideosVia(async () => {
    const docs = await loadDocSnapshot();
    if (!docs) throw new Error("no snapshot document");
    return docs;
  });
}

function fetchVideosFromFirestore() {
  return fetchVideosVia(() =>
    loadFirestore()
      .then(({ db, collection, getDocs }) => getDocs(collection(db, "videos")))
      .then((snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() })))
  );
}

// Cheapest source first: the single document, then the full collection.
function fetchVideosBest() {
  return fetchVideosFromSnapshotDoc().catch(() => fetchVideosFromFirestore());
}

// Quiet refresh: never blocks a render and never throws away the copy we already have.
function refreshVideosInBackground() {
  if (inflightVideos) return;
  fetchVideosBest().catch(() => {});
}

export async function fetchVideosDocs({ force = false } = {}) {
  const cached = force ? null : getCachedVideos();
  if (cached) {
    if (Date.now() - memVideosAt > TTL_MS) refreshVideosInBackground();
    return cached;
  }
  if (!force && inflightVideos) return inflightVideos;
  try {
    return await fetchVideosBest();
  } catch (err) {
    const fallback = getCachedVideos() || (await loadSnapshot());
    if (fallback) {
      memVideos = fallback;
      memVideosAt = memVideosAt || 0;
      return fallback;
    }
    throw err;
  }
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

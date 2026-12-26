// Pure helpers for Admin Lead Intelligence, Visitor Journeys, Demand Breakdown,
// Smart Client Links, and YouTube oEmbed title fetching.
import { acceptedEvents, eventSession, VIEW_SECONDS } from "./traffic-policy";
import { INDUSTRIES } from "./sectors";
import { ytId } from "./youtube";

export const DAY = 86400000;
const CAIRO_DAY = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Africa/Cairo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export const tsOf = (e) => {
  if (!e || !e.createdAt) return 0;
  if (typeof e.createdAt.toMillis === "function") return e.createdAt.toMillis();
  if (typeof e.createdAt === "number") return e.createdAt < 1e12 ? e.createdAt * 1000 : e.createdAt;
  if (typeof e.createdAt === "object" && e.createdAt.seconds != null) return e.createdAt.seconds * 1000;
  const p = Date.parse(String(e.createdAt));
  return Number.isNaN(p) ? 0 : p;
};

export const cairoDay = (ms) => CAIRO_DAY.format(new Date(ms));

export function dayKey(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function relTime(ms, ar = true) {
  if (!ms) return "";
  const s = Math.max(1, Math.floor((Date.now() - ms) / 1000));
  if (s < 60) return ar ? `منذ ${s} ث` : `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return ar ? `منذ ${m} د` : `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return ar ? `منذ ${h} س` : `${h}h ago`;
  const d = Math.floor(h / 24);
  return ar ? `منذ ${d} يوم` : `${d}d ago`;
}

const OWNER_VISITORS = new Set(["v_twr65nxgfxhmxdzhpeo", "v_z8g8zooahomxe0vihi"]);

export function computeBotIds(events) {
  const vs = events.filter((e) => e.type === "visit" && e.createdAt);
  const engaged = new Set(events.filter((e) => e.type && e.type !== "visit").map((e) => e.visitorId));
  const bots = new Set();
  for (const v of vs) {
    const t = tsOf(v);
    const near = new Set(vs.filter((x) => Math.abs(tsOf(x) - t) <= 15000).map((x) => x.visitorId));
    if (near.size >= 2) near.forEach((id) => { if (!engaged.has(id)) bots.add(id); });
  }
  return bots;
}

export function cleanEvents(events) {
  const botIds = computeBotIds(events);
  return acceptedEvents(events).filter(
    (e) => e.createdAt && !e.ownerDevice && !OWNER_VISITORS.has(e.visitorId) && !botIds.has(e.visitorId)
  );
}

export function todaySummary(events, now) {
  const key = cairoDay(now);
  const real = cleanEvents(events).filter((e) => cairoDay(tsOf(e)) === key);
  const seen = new Set();
  let views = 0;
  real
    .filter((e) => e.type === "video_view" && e.trackingVersion === 2 && e.measuredSeconds >= VIEW_SECONDS)
    .forEach((e) => {
      const k = `${eventSession(e)}:${e.playbackId || e.id}`;
      if (seen.has(k)) return;
      seen.add(k);
      views += 1;
    });
  return {
    visits: real.filter((e) => e.type === "visit").length,
    views,
    whatsapp: real.filter((e) => e.type === "whatsapp_click").length,
    briefs: real.filter((e) => e.type === "brief_submitted").length,
    cv: real.filter((e) => e.type === "cv_download").length,
  };
}

const TARGET_MARKETS = new Set(["SA", "AE", "QA", "KW", "BH", "OM", "EG"]);

export function sectorDisplayName(key, ar = true) {
  const found = INDUSTRIES.find((i) => i.key === key);
  if (!found) return key || "";
  return ar ? found.ar : found.en;
}

export function buildVisitorJourneys(events, ar = true) {
  const shown = cleanEvents(events);
  const byVisitor = new Map();

  for (const e of shown) {
    const vid = e.visitorId || eventSession(e) || "anon";
    if (!byVisitor.has(vid)) {
      byVisitor.set(vid, {
        visitorId: vid,
        lastAt: 0,
        firstAt: Infinity,
        country: "",
        countryCode: "",
        city: "",
        device: "",
        os: "",
        source: "direct",
        clientTag: "",
        visits: 0,
        sectors: new Map(),
        categories: new Map(),
        videos: new Map(),
        brands: new Set(),
        packages: new Set(),
        whatsappClicks: [],
        briefs: [],
        cvDownloads: 0,
        emailActions: 0,
        maxScroll: 0,
        reelEvents: new Set(),
        totalWatchSec: 0,
        completedVideos: 0,
      });
    }
    const g = byVisitor.get(vid);
    const t = tsOf(e);
    if (t > g.lastAt) g.lastAt = t;
    if (t && t < g.firstAt) g.firstAt = t;

    if (e.country && !g.country) g.country = e.country;
    if (e.countryCode && !g.countryCode) g.countryCode = e.countryCode;
    if (e.city && !g.city) g.city = e.city;
    if (e.device && !g.device) g.device = e.device;
    if (e.os && !g.os) g.os = e.os;
    if (e.source && e.source !== "direct" && g.source === "direct") g.source = e.source;
    const tag = e.clientTag || e.utmCampaign || "";
    if (tag && !g.clientTag) g.clientTag = tag;

    if (e.type === "visit") {
      g.visits += 1;
      const indMatch = String(e.page || "").match(/\/industries\/([a-z]+)/);
      if (indMatch) g.sectors.set(indMatch[1], (g.sectors.get(indMatch[1]) || 0) + 1);
      const catMatch = String(e.page || "").match(/\/works\/([a-z]+)/);
      if (catMatch) g.categories.set(catMatch[1], (g.categories.get(catMatch[1]) || 0) + 1);
    } else if (e.type === "sector_open" && e.sector) {
      g.sectors.set(e.sector, (g.sectors.get(e.sector) || 0) + 2);
    } else if (e.type === "video_open" || e.type === "video_view" || e.type === "video_watch" || e.type === "video_play") {
      if (e.category && e.category !== "home") {
        g.categories.set(e.category, (g.categories.get(e.category) || 0) + 1);
      }
      const key = e.title || e.videoId || "";
      if (key) {
        const cur = g.videos.get(key) || { title: key, seconds: 0, completed: false };
        cur.seconds = Math.max(cur.seconds, Math.round(e.seconds || e.measuredSeconds || 0));
        if (e.completed) cur.completed = true;
        g.videos.set(key, cur);
      }
      if (e.type === "video_watch") {
        g.totalWatchSec += Math.round(e.seconds || 0);
        if (e.completed) g.completedVideos += 1;
      }
    } else if (e.type === "brand_open" && e.name) {
      g.brands.add(e.name);
    } else if (e.type === "cv_download") {
      g.cvDownloads += 1;
    } else if (e.type === "email_action") {
      g.emailActions += 1;
    } else if (e.type === "package_click") {
      g.packages.add(e.title || e.packageKey || "Package");
    } else if (e.type === "whatsapp_click") {
      g.whatsappClicks.push({
        source: e.source || "",
        label: e.title || e.label || e.brandName || e.sector || e.packageKey || "",
        at: t,
      });
    } else if (e.type === "brief_submitted") {
      g.briefs.push({
        id: e.id,
        industry: e.industry || "",
        industryLabel: e.industryLabel || sectorDisplayName(e.industry, ar),
        service: e.service || "",
        serviceLabel: e.serviceLabel || e.service || "",
        market: e.market || "",
        marketLabel: e.marketLabel || e.market || "",
        brandName: e.brandName || "",
        notes: e.notes || "",
        at: t,
        country: g.country,
        visitorId: vid,
      });
    } else if (e.type === "scroll_depth") {
      g.maxScroll = Math.max(g.maxScroll, Number(e.depth) || 0);
    } else if (e.type === "showreel_event" && e.action) {
      g.reelEvents.add(e.action);
    }
  }

  const list = [...byVisitor.values()].map((g) => {
    let score = 0;
    if (TARGET_MARKETS.has((g.countryCode || "").toUpperCase())) score += 10;
    if (g.clientTag) score += 10;
    if (g.sectors.size > 0) score += 15;
    if (g.videos.size >= 3) score += 15;
    else if (g.videos.size >= 1) score += 8;
    if (g.completedVideos > 0 || g.totalWatchSec >= 25) score += 12;
    if (g.maxScroll >= 75) score += 8;
    if (g.reelEvents.has("unmute") || g.reelEvents.has("progress_50")) score += 6;
    if (g.cvDownloads > 0 || g.emailActions > 0) score += 18;
    if (g.packages.size > 0) score += 20;
    if (g.whatsappClicks.length > 0) score += 35;
    if (g.briefs.length > 0) score += 45;
    score = Math.min(100, score);

    const topSectors = [...g.sectors.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([k]) => sectorDisplayName(k, ar));
    const topCats = [...g.categories.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([k]) => k.toUpperCase());

    const tier = score >= 50 ? "hot" : score >= 25 ? "warm" : "browse";
    const isGulf = ["SA", "AE", "QA", "KW", "BH", "OM"].includes((g.countryCode || "").toUpperCase());

    return {
      ...g,
      score,
      tier,
      isGulf,
      topSectors,
      topCats,
      videoList: [...g.videos.values()],
      brandList: [...g.brands],
      packageList: [...g.packages],
    };
  });

  return list.sort((a, b) => b.lastAt - a.lastAt);
}

export function extractBriefs(events, ar = true) {
  const shown = cleanEvents(events);
  const geoByVisitor = new Map();
  shown.forEach((e) => {
    if (e.visitorId && e.country && !geoByVisitor.has(e.visitorId)) {
      geoByVisitor.set(e.visitorId, { country: e.country, city: e.city || "", device: e.device || "", clientTag: e.clientTag || e.utmCampaign || "" });
    }
  });
  return shown
    .filter((e) => e.type === "brief_submitted")
    .map((e) => {
      const meta = geoByVisitor.get(e.visitorId) || {};
      return {
        id: e.id,
        at: tsOf(e),
        industry: e.industry || "",
        industryLabel: e.industryLabel || sectorDisplayName(e.industry, ar),
        service: e.service || "",
        serviceLabel: e.serviceLabel || e.service || "",
        market: e.market || "",
        marketLabel: e.marketLabel || e.market || "",
        brandName: e.brandName || "",
        notes: e.notes || "",
        country: e.country || meta.country || "",
        city: e.city || meta.city || "",
        device: e.device || meta.device || "",
        clientTag: e.clientTag || e.utmCampaign || meta.clientTag || "",
      };
    })
    .sort((a, b) => b.at - a.at);
}

export function buildDemandStats(events, ar = true) {
  const shown = cleanEvents(events);
  const sectorMap = new Map();
  const waMap = new Map();
  const pkgMap = new Map();
  const campaignHits = new Map();

  for (const e of shown) {
    if (e.type === "sector_open" && e.sector) {
      sectorMap.set(e.sector, (sectorMap.get(e.sector) || 0) + 1);
    } else if (e.type === "visit") {
      const m = String(e.page || "").match(/\/industries\/([a-z]+)/);
      if (m) sectorMap.set(m[1], (sectorMap.get(m[1]) || 0) + 1);
      const camp = (e.clientTag || e.utmCampaign || "").trim();
      if (camp) campaignHits.set(camp.toLowerCase(), (campaignHits.get(camp.toLowerCase()) || 0) + 1);
    } else if (e.type === "whatsapp_click") {
      const label = e.title || e.label || e.brandName || e.sector || e.packageKey || e.source || "General";
      waMap.set(label, (waMap.get(label) || 0) + 1);
    } else if (e.type === "package_click") {
      const label = e.title || e.packageKey || "Package";
      pkgMap.set(label, (pkgMap.get(label) || 0) + 1);
    }
  }

  return {
    topSectors: [...sectorMap.entries()]
      .map(([key, count]) => ({ key, label: sectorDisplayName(key, ar), count }))
      .sort((a, b) => b.count - a.count),
    topWhatsapp: [...waMap.entries()]
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10),
    topPackages: [...pkgMap.entries()]
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count),
    campaignHits,
  };
}

export async function fetchYouTubeTitle(rawUrl) {
  const id = ytId(rawUrl);
  if (!id) return "";
  try {
    const target = `https://www.youtube.com/watch?v=${id}`;
    const res = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(target)}&format=json`);
    if (!res.ok) return "";
    const data = await res.json();
    return String(data?.title || "").trim();
  } catch {
    return "";
  }
}

export function slugifyCampaign(str) {
  return String(str || "")
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^A-Za-z0-9_\-\u0600-\u06FF]/g, "")
    .slice(0, 60);
}

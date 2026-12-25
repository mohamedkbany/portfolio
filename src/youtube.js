export function ytId(url) {
  if (!url) return null;
  const m = url.match(/(?:shorts\/|watch\?v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}
export function thumb(url) {
  if (url === "https://res.cloudinary.com/m6ukdjvl/video/upload/v1795649072/1-virone-ad23.mp4") return "https://res.cloudinary.com/m6ukdjvl/image/upload/v1795649101/2-virone-ad23.jpg";
  if (typeof url === "string" && url.startsWith("/__local_video/")) {
    return url.replace("/__local_video/", "/__local_thumb/").replace(/\.mp4(\?.*)?$/i, ".jpg");
  }
  const id = ytId(url);
  // hqdefault exists for every video and loads much faster than maxresdefault (which 404s on many uploads).
  if (id) return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  if (/\.mp4(\?|$)/i.test(url || "") && url.includes("res.cloudinary.com")) {
    return url.replace("/video/upload/", "/video/upload/so_0,w_400,h_711,c_fill,f_auto,q_auto/").replace(/\.mp4(\?.*)?$/i, ".jpg");
  }
  return null;
}
export function thumbFallback(e) {
  const img = e.target;
  if (img.dataset.fb) return;
  img.dataset.fb = "1";
  if (/hqdefault\.jpg/.test(img.src)) img.src = img.src.replace("hqdefault.jpg", "mqdefault.jpg");
  else if (/maxresdefault\.jpg/.test(img.src)) img.src = img.src.replace("maxresdefault.jpg", "hqdefault.jpg");
}
export function embedUrl(url) {
  const id = ytId(url);
  return id ? `https://www.youtube.com/embed/${id}?autoplay=1&mute=1&rel=0` : null;
}

// Cloudinary delivery: same picture, auto format/quality. Adds f_auto,q_auto to
// untransformed URLs and to URLs that already carry a transform but are missing them.
export function opt(url, w = 240) {
  const m = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(?:(.*?)\/)?(v\d+\/.+)$/.exec(url || "");
  if (!m) return url;
  const [, base, transform, rest] = m;
  const parts = (transform || "").split(",").filter(Boolean);
  if (!parts.some((p) => p.startsWith("f_"))) parts.push("f_auto");
  if (!parts.some((p) => p.startsWith("q_"))) parts.push("q_auto");
  if (w && !parts.some((p) => /^w_\d/.test(p))) parts.push(`w_${w}`);
  return `${base}${parts.join(",")}/${rest}`;
}

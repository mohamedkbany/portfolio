// Preload the active lazy route chunk before createRoot().render() so inner
// prerendered pages (/works*, /industries/*) never flash an empty <div id="root">
// under <Suspense fallback={null}> on initial load or Googlebot rendering,
// while keeping the homepage bundle untouched.
let preloadedWorks = null;
let preloadedIndustry = null;

export function getPreloadedWorks() {
  return preloadedWorks;
}

export function getPreloadedIndustry() {
  return preloadedIndustry;
}

export async function preloadCurrentRoute(pathname = "/") {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  try {
    if (/^\/(?:ar\/)?works(?:\/|$)/.test(clean)) {
      const mod = await import("./pages/Works");
      preloadedWorks = mod.default;
    } else if (/^\/(?:ar\/)?industries\//.test(clean)) {
      const mod = await import("./pages/IndustryPage");
      preloadedIndustry = mod.default;
    }
  } catch {
    // Fall back to React.lazy inside <Suspense> if preloading fails.
  }
}

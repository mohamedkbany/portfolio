// Build-time prerender for the public pages.
//
// Vite builds a single-page app: every route used to be served the same empty
// HTML, so Google had nothing to read without running JavaScript. This script
// runs after `vite build`, opens each public route in headless Chrome against
// the freshly built files, and writes the rendered HTML back into dist as a
// real page per route (dist/works/ai/index.html and so on). React still takes
// over in the browser exactly as before; the markup only makes the server's
// HTML carry the page text (title, section name, video titles).
//
// VideoObject dates: each video's upload date is stored as createdAt in
// Firestore (pulled from YouTube), and the works pages read it at render
// time. Because the pages are built here, a data-only change in Firestore
// reaches the served HTML on the next build, which Vercel runs on a push
// to main.
//
// Each page is prerendered once per language: the English page at its own path
// and the Arabic page at the same path under /ar. The two are declared to
// Google as translations of each other with hreflang, and each one carries its
// own lang/dir, title and description.
//
// If the browser cannot run (build machine problem), the build still succeeds:
// each route falls back to the plain shell with its own title/description/
// canonical, which is what the site served before.

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const BASE = 'https://mohamedkbany.vercel.app';
const DIST = 'dist';
const pages = JSON.parse(fs.readFileSync('src/page-metadata.json', 'utf8'));

const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

// Structured data: who the site is about, and what each page is. Written into
// the served HTML so Google reads it without running JavaScript.
function jsonLd(page) {
  const url = BASE + page.path;
  const ar = page.lang === 'ar';
  const person = {
    "@type": "Person",
    "@id": BASE + "/#person",
    name: ar ? "محمد القباني" : "Mohamed Kbany",
    alternateName: ar ? "Mohamed Kbany" : "محمد القباني",
    jobTitle: ar ? "مونتير فيديو ومصمم إعلانات بالذكاء الاصطناعي" : "Video Editor & AI Ad Creator",
    url: ar ? BASE + "/ar" : BASE + "/",
    image: BASE + "/logo.webp",
    address: { "@type": "PostalAddress", addressCountry: "EG" },
    knowsLanguage: ["ar", "en"],
    knowsAbout: ["Video editing", "Motion graphics", "AI video ads", "TV commercials"]
  };
  const website = {
    "@type": "WebSite",
    "@id": BASE + "/#website",
    url: BASE + "/",
    name: "Mohamed Kbany",
    inLanguage: ["en", "ar"],
    publisher: { "@id": BASE + "/#person" }
  };
  const webpage = {
    "@type": page.path.includes("/works") ? "CollectionPage" : "WebPage",
    "@id": url + "#webpage",
    url,
    name: page.title,
    description: page.description,
    inLanguage: ar ? "ar" : "en",
    isPartOf: { "@id": BASE + "/#website" },
    about: { "@id": BASE + "/#person" },
    primaryImageOfPage: BASE + "/portfolio-share-v1.jpg"
  };
  const json = JSON.stringify({ "@context": "https://schema.org", "@graph": [person, website, webpage] });
  return `<script type="application/ld+json">${json}</script>`;
}

function headTags(page) {
  const t = escape(page.title), d = escape(page.description), url = BASE + page.path;
  const en = BASE + (page.lang === 'en' ? page.path : page.alt);
  const ar = BASE + (page.lang === 'ar' ? page.path : page.alt);
  return jsonLd(page) + `\n<title>${t}</title>
<meta name="description" content="${d}" />
<link rel="canonical" href="${url}" />
<link rel="alternate" hreflang="en" href="${en}" />
<link rel="alternate" hreflang="ar" href="${ar}" />
<link rel="alternate" hreflang="x-default" href="${en}" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="Mohamed Kbany" />
<meta property="og:locale" content="${page.lang === 'ar' ? 'ar_AR' : 'en_US'}" />
<meta property="og:title" content="${t}" />
<meta property="og:description" content="${d}" />
<meta property="og:url" content="${url}" />
<meta property="og:image" content="${BASE}/portfolio-share-v1.jpg" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="${page.lang === 'ar' ? 'محمد القباني، مونتاج وإعلانات بالذكاء الاصطناعي وموشن جرافيك' : 'Mohamed Kbany, Video Editing, AI Films and Motion Graphics'}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${t}" />
<meta name="twitter:description" content="${d}" />
<meta name="twitter:image" content="${BASE}/portfolio-share-v1.jpg" />`;
}

// Keep one title/description/canonical per route, whatever the page set itself.
function withHead(html, page) {
  const cleaned = html
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta name="description"[^>]*>/i, '')
    .replace(/<link rel="canonical"[^>]*>/gi, '')
    .replace(/<link rel="alternate"[^>]*>/gi, '')
    .replace(/<link[^>]*href="http:\/\/127\.0\.0\.1:[^"]*"[^>]*>/gi, '')
    .replace(/<link rel="stylesheet" as="style"([^>]*)>/gi, '<link rel="preload" as="style"$1>')
    .replace(/<meta (?:property|name)="(?:og|twitter):[^"]*"[^>]*>/gi, '')
    .replace(/<html[^>]*>/i, '');
  const lang = page.lang === 'ar' ? 'ar' : 'en';
  return cleaned.replace('</head>', headTags(page) + '\n</head>')
    .replace(/<!doctype html>/i, `<!doctype html>\n<html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">`);
}

// The page language comes from the URL (/ar/... is Arabic), so set it before the
// first paint: the CSS needs dir=rtl on the very first frame, not after React.
const LANG_GUARD = `<script>(function(){try{var p=location.pathname,ar=p==='/ar'||p.indexOf('/ar/')===0;document.documentElement.lang=ar?'ar':'en';document.documentElement.dir=ar?'rtl':'ltr';}catch(e){}})();</script>`;

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.pdf': 'application/pdf', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain', '.xml': 'application/xml', '.woff2': 'font/woff2' };

function startServer() {
  const server = http.createServer((req, res) => {
    let rel = '/';
    try { rel = decodeURIComponent(new URL(req.url, 'http://local').pathname); } catch (e) {}
    let file = path.join(DIST, rel);
    try {
      if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
    } catch (e) { file = path.join(DIST, 'index.html'); }
    res.setHeader('Content-Type', MIME[path.extname(file).toLowerCase()] || 'application/octet-stream');
    fs.createReadStream(file).on('error', () => res.end()).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port })));
}

async function renderRoutes() {
  const puppeteer = (await import('puppeteer-core')).default;
  const { server, port } = await startServer();
  const out = new Map();
  let browser;
  try {
    // Local runs use a normal Chrome; on the build machine the bundled
    // Chromium from @sparticuz/chromium carries the system libraries the
    // build image does not have.
    const args = ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars', '--disable-gpu', '--lang=en-US'];
    let executablePath = process.env.PUPPETEER_EXECUTABLE_PATH;
    if (!executablePath) {
      const chromium = (await import('@sparticuz/chromium')).default;
      executablePath = await chromium.executablePath();
      args.push(...chromium.args);
    }
    browser = await puppeteer.launch({ headless: true, executablePath, args });
    for (const page of pages) {
      const tab = await browser.newPage();
      await tab.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
      // notrack: a build-time visit is not a visitor.
      await tab.goto(`http://127.0.0.1:${port}${page.path}?notrack=1`, { waitUntil: 'networkidle2', timeout: 90000 });
      await tab.waitForFunction(() => {
        const root = document.getElementById('root');
        return !!root && root.children.length > 0;
      }, { timeout: 45000 });
      // Wait for the page's own data (videos, brand logos) to be on the page:
      // the shell renders before Firestore answers.
      const ready = page.path === '/' || page.path === '/ar'
        ? () => document.querySelectorAll('.logo-row .brand-card').length > 0 && document.querySelectorAll('.vid-strip .vid-thumb').length > 0
        : () => !!document.querySelector('.gallery .card:not(.skeleton)') && !document.querySelector('.gallery .skeleton');
      await tab.waitForFunction(ready, { timeout: 45000 }).catch(() => {});
      await tab.waitForFunction(() => !document.querySelector('.skeleton'), { timeout: 15000 }).catch(() => {});
      await tab.evaluate(() => new Promise((resolve) => {
        if (document.readyState === 'complete') resolve();
        else window.addEventListener('load', resolve, { once: true });
        setTimeout(resolve, 6000);
      }));
      await new Promise((r) => setTimeout(r, 300));
      out.set(page.path, await tab.evaluate(() => '<!doctype html>\n' + document.documentElement.outerHTML));
      await tab.close();
    }
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.close();
  }
  return out;
}

function outFile(p) {
  return p === '/' ? path.join(DIST, 'index.html') : path.join(DIST, p.slice(1), 'index.html');
}

async function main() {
  const built = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
  // Every path that is not a prerendered page (the admin app, unknown URLs)
  // keeps the plain shell, so it behaves exactly as before.
  fs.writeFileSync(path.join(DIST, 'app-shell.html'), built);

  let rendered = new Map();
  try {
    rendered = await renderRoutes();
  } catch (e) {
    console.warn('prerender skipped, writing plain shells:', e && e.message);
  }

  for (const page of pages) {
    const body = rendered.get(page.path);
    let html = withHead(body || built, page);
    if (body) html = html.replace('</body>', LANG_GUARD + '\n</body>');
    const file = outFile(page.path);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, html);
    console.log(`${page.path} (${page.lang}) -> ${file} (${body ? Math.round(html.length / 1024) + ' KB' : 'no prerender'})`);
  }

  // sitemap.xml for Google Search Console: one entry per public page, both
  // languages. hreflang pairs live in the page head.
  const urls = pages.map((p) => `  <url><loc>${BASE}${p.path}</loc><changefreq>weekly</changefreq><priority>${p.path === '/' || p.path === '/ar' ? '1.0' : '0.8'}</priority></url>`).join('\n');
  fs.writeFileSync(path.join(DIST, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
  console.log('dist/sitemap.xml');

  // A real 404: Vercel serves this file with HTTP status 404 for any URL that
  // is not one of the pages above, so Google stops seeing dead links as pages.
  fs.writeFileSync(path.join(DIST, '404.html'), `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta name="robots" content="noindex" />
<title>Page not found | Mohamed Kbany</title>
<link rel="icon" type="image/svg+xml" href="/favicon.svg" />
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#150a20;color:#f7f0fa;font:16px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif;text-align:center;padding:24px}a{color:#e0a6ef}h1{font-size:26px;margin:0 0 10px}p{color:#d3c4db;margin:0 0 22px}</style>
</head>
<body>
<div>
<h1>Page not found</h1>
<p>This page does not exist. <span lang="ar" dir="rtl">الصفحة غير موجودة.</span></p>
<p><a href="/">Home</a> &nbsp;·&nbsp; <a href="/ar">النسخة العربية</a> &nbsp;·&nbsp; <a href="/works">Work</a></p>
</div>
</body>
</html>
`);
  console.log('dist/404.html');
}

main().catch((e) => { console.error(e); process.exit(1); });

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

function headTags(page) {
  const t = escape(page.title), d = escape(page.description), url = BASE + page.path;
  return `<title>${t}</title>
<meta name="description" content="${d}" />
<link rel="canonical" href="${url}" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="Mohamed Kbany" />
<meta property="og:title" content="${t}" />
<meta property="og:description" content="${d}" />
<meta property="og:url" content="${url}" />
<meta property="og:image" content="${BASE}/portfolio-share-v1.jpg" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="Mohamed Kbany, Video Editing, AI Films and Motion Graphics" />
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
    .replace(/<meta (?:property|name)="(?:og|twitter):[^"]*"[^>]*>/gi, '');
  return cleaned.replace('</head>', headTags(page) + '\n</head>');
}

// The home page exists in Arabic and English, chosen in the browser before the
// first render. The prerendered text is the English page (the HTML's own
// language), so an Arabic visitor would see a flash of English. This clears the
// prerendered markup for them before the first paint; React renders the Arabic
// page immediately after, exactly as it does today. Google (English) keeps the
// text.
const HOME_GUARD = `<script>(function(){try{var q=new URLSearchParams(location.search),saved=null;try{saved=localStorage.getItem('mk_language');}catch(e){}var ok=['ar','en'];var l=ok.indexOf(q.get('lang'))>-1?q.get('lang'):(ok.indexOf(saved)>-1?saved:(((navigator.languages&&navigator.languages[0])||navigator.language||'en').toLowerCase().indexOf('ar')===0?'ar':'en'));document.documentElement.lang=l;document.documentElement.dir=l==='ar'?'rtl':'ltr';if(l==='ar'){var r=document.getElementById('root');if(r)r.textContent='';}}catch(e){}})();</script>`;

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
    const args = ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars', '--disable-gpu'];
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
      const ready = page.path === '/'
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
    if (page.path === '/' && body) html = html.replace('</body>', HOME_GUARD + '\n</body>');
    const file = page.path === '/' ? path.join(DIST, 'index.html') : path.join(DIST, page.path.slice(1), 'index.html');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, html);
    console.log(`${page.path} -> ${file} (${body ? Math.round(html.length / 1024) + ' KB' : 'no prerender'})`);
  }

  // sitemap.xml for Google Search Console: one entry per public page.
  const urls = pages.map((p) => `  <url><loc>${BASE}${p.path}</loc><changefreq>weekly</changefreq><priority>${p.path === '/' ? '1.0' : '0.8'}</priority></url>`).join('\n');
  fs.writeFileSync(path.join(DIST, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
  console.log('dist/sitemap.xml');
}

main().catch((e) => { console.error(e); process.exit(1); });

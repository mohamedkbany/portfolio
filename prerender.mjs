// Build-time prerender for all public bilingual pages (Home, Works, Services, and Industry landing pages).
//
// Vite builds a single-page app; this script runs after `vite build`, opens each
// public route in headless Chrome against the freshly built files, and writes the
// rendered HTML back into dist as a real static page per route.
//
// Each page ships with:
// - Reciprocal hreflang (en / ar / x-default) + canonical + Open Graph + Twitter cards
// - Rich JSON-LD @graph: Person, ProfessionalService (+ OfferCatalog), WebSite,
//   WebPage/CollectionPage, Showreel VideoObject (home), BreadcrumbList (inner pages),
//   and FAQPage (home & industry pages, synced 1:1 with visible <details> FAQs)
// - Bilingual xhtml:link sitemap.xml covering all 28 routes + real 404.html

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const BASE = 'https://mohamedkbany.vercel.app';
const DIST = 'dist';
const pages = JSON.parse(fs.readFileSync('src/page-metadata.json', 'utf8'));
const homeFaq = JSON.parse(fs.readFileSync('src/homeFaq.json', 'utf8'));
const seoContent = JSON.parse(fs.readFileSync('src/seoContent.json', 'utf8'));

// Extract any verified social URLs added to SOCIAL_LINKS in src/siteConfig.js for Person.sameAs.
function readSocialSameAs() {
  try {
    const src = fs.readFileSync('src/siteConfig.js', 'utf8');
    const block = src.match(/export const SOCIAL_LINKS\s*=\s*\[([\s\S]*?)\];/);
    if (!block) return [];
    const uncommented = block[1].replace(/\/\/.*$/gm, '');
    return [...uncommented.matchAll(/href:\s*["'](https?:\/\/[^"']+)["']/g)].map((m) => m[1]);
  } catch {
    return [];
  }
}
const SAME_AS = readSocialSameAs();

const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

const CAT_LABELS = {
  ai: { en: 'AI Video Ads', ar: 'إعلانات الذكاء الاصطناعي' },
  motion: { en: 'Motion Graphics', ar: 'الموشن جرافيك' },
  editing: { en: 'Video Editing', ar: 'مونتاج الفيديو' },
  tv: { en: 'TV & Broadcast', ar: 'التلفزيون والبث' },
};

function buildBreadcrumbs(page) {
  const ar = page.lang === 'ar';
  const homeUrl = ar ? BASE + '/ar' : BASE + '/';
  const worksUrl = ar ? BASE + '/ar/works' : BASE + '/works';
  const items = [{ '@type': 'ListItem', position: 1, name: ar ? 'الرئيسية' : 'Home', item: homeUrl }];

  const worksMatch = page.path.match(/^\/(?:ar\/)?works(?:\/([a-z]+))?$/);
  if (worksMatch) {
    items.push({ '@type': 'ListItem', position: 2, name: ar ? 'الأعمال' : 'Work', item: worksUrl });
    if (worksMatch[1] && CAT_LABELS[worksMatch[1]]) {
      items.push({
        '@type': 'ListItem',
        position: 3,
        name: ar ? CAT_LABELS[worksMatch[1]].ar : CAT_LABELS[worksMatch[1]].en,
        item: BASE + page.path,
      });
    }
    return { '@type': 'BreadcrumbList', '@id': BASE + page.path + '#breadcrumb', itemListElement: items };
  }

  const indMatch = page.path.match(/^\/(?:ar\/)?industries\/([a-z]+)$/);
  if (indMatch && seoContent.industries[indMatch[1]]) {
    const indCopy = seoContent.industries[indMatch[1]][ar ? 'ar' : 'en'];
    items.push({ '@type': 'ListItem', position: 2, name: ar ? 'الأعمال' : 'Work', item: worksUrl });
    items.push({ '@type': 'ListItem', position: 3, name: indCopy.name, item: BASE + page.path });
    return { '@type': 'BreadcrumbList', '@id': BASE + page.path + '#breadcrumb', itemListElement: items };
  }

  return null;
}

function buildFaqSchema(page) {
  const ar = page.lang === 'ar';
  let pairs = null;

  if (page.path === '/' || page.path === '/ar') {
    pairs = homeFaq.map((f) => ({
      q: ar ? f.qAr : f.qEn,
      a: ar ? f.aAr : f.aEn,
    }));
  } else {
    const indMatch = page.path.match(/^\/(?:ar\/)?industries\/([a-z]+)$/);
    if (indMatch && seoContent.industries[indMatch[1]]) {
      pairs = seoContent.industries[indMatch[1]][ar ? 'ar' : 'en'].faq;
    }
  }

  if (!pairs || !pairs.length) return null;
  return {
    '@type': 'FAQPage',
    '@id': BASE + page.path + '#faq',
    mainEntity: pairs.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a,
      },
    })),
  };
}

// Structured data: who the site is about, services, markets served, showreel, breadcrumbs & FAQs.
function jsonLd(page) {
  const url = BASE + page.path;
  const ar = page.lang === 'ar';
  const person = {
    '@type': 'Person',
    '@id': BASE + '/#person',
    name: ar ? 'محمد القباني' : 'Mohamed Kbany',
    alternateName: ar ? 'Mohamed Kbany' : 'محمد القباني',
    jobTitle: ar ? 'مونتير فيديو ومصمم إعلانات بالذكاء الاصطناعي' : 'Video Editor & AI Ad Creator',
    url: ar ? BASE + '/ar' : BASE + '/',
    image: BASE + '/logo.webp',
    email: 'mailto:melkbany27@gmail.com',
    telephone: '+201025510624',
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Cairo',
      addressCountry: 'EG',
    },
    knowsLanguage: ['ar', 'en'],
    knowsAbout: [
      'Video editing',
      'Motion graphics',
      'AI video ads',
      'AI UGC ads',
      'Perfume video ads',
      'Pharmacy motion graphics',
      'TV commercials',
    ],
    ...(SAME_AS.length ? { sameAs: SAME_AS } : {}),
  };

  const service = {
    '@type': 'ProfessionalService',
    '@id': BASE + '/#service',
    name: ar ? 'محمد القباني — إعلانات فيديو وذكاء اصطناعي وموشن جرافيك' : 'Mohamed Kbany — Video Ads, AI Content & Motion Graphics',
    url: ar ? BASE + '/ar' : BASE + '/',
    image: BASE + '/portfolio-share-v1.jpg',
    telephone: '+201025510624',
    email: 'melkbany27@gmail.com',
    founder: { '@id': BASE + '/#person' },
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Cairo',
      addressCountry: 'EG',
    },
    areaServed: [
      { '@type': 'Country', name: 'Egypt' },
      { '@type': 'Country', name: 'Saudi Arabia' },
      { '@type': 'Country', name: 'United Arab Emirates' },
      { '@type': 'Country', name: 'Qatar' },
    ],
    availableLanguage: ['Arabic', 'English'],
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: ar ? 'خدمات إنتاج الفيديو والإعلانات' : 'Video & Ad Production Services',
      itemListElement: [
        { '@type': 'Offer', itemOffered: { '@type': 'Service', name: ar ? 'إعلانات فيديو بالذكاء الاصطناعي' : 'AI Video Ads', url: BASE + (ar ? '/ar/works/ai' : '/works/ai') } },
        { '@type': 'Offer', itemOffered: { '@type': 'Service', name: ar ? 'موشن جرافيك وإعلانات منتجات' : 'Motion Graphics & Product Ads', url: BASE + (ar ? '/ar/works/motion' : '/works/motion') } },
        { '@type': 'Offer', itemOffered: { '@type': 'Service', name: ar ? 'مونتاج فيديو للإعلانات والسوشيال' : 'Video Editing for Ads & Social', url: BASE + (ar ? '/ar/works/editing' : '/works/editing') } },
        { '@type': 'Offer', itemOffered: { '@type': 'Service', name: ar ? 'مونتاج إعلانات تلفزيونية وبث' : 'TV & Broadcast Commercial Editing', url: BASE + (ar ? '/ar/works/tv' : '/works/tv') } },
      ],
    },
  };

  const website = {
    '@type': 'WebSite',
    '@id': BASE + '/#website',
    url: BASE + '/',
    name: 'Mohamed Kbany',
    inLanguage: ['en', 'ar'],
    publisher: { '@id': BASE + '/#person' },
  };

  const isCollection = page.path.includes('/works') || page.path.includes('/industries');
  const breadcrumb = buildBreadcrumbs(page);
  const webpage = {
    '@type': isCollection ? 'CollectionPage' : 'WebPage',
    '@id': url + '#webpage',
    url,
    name: page.title,
    description: page.description,
    inLanguage: ar ? 'ar' : 'en',
    isPartOf: { '@id': BASE + '/#website' },
    about: { '@id': BASE + '/#person' },
    primaryImageOfPage: BASE + '/portfolio-share-v1.jpg',
    ...(breadcrumb ? { breadcrumb: { '@id': breadcrumb['@id'] } } : {}),
  };

  const graph = [person, service, website, webpage];

  if (page.path === '/' || page.path === '/ar') {
    graph.push({
      '@type': 'VideoObject',
      '@id': BASE + '/#showreel-2026',
      name: ar ? 'ريل أعمال محمد القباني 2026' : 'Mohamed Kbany Showreel 2026',
      description: ar
        ? 'أعمال مختارة في إعلانات الذكاء الاصطناعي والموشن جرافيك والمونتاج لبراندات مصر والسعودية والإمارات وقطر.'
        : 'Selected AI video ads, motion graphics, and commercial editing for brands in Egypt, Saudi Arabia, the UAE, and Qatar.',
      thumbnailUrl: 'https://res.cloudinary.com/vgnnxs1g/image/upload/f_auto,q_auto,w_960/v1798282684/tnd0qzkm4njochovjdtg.jpg',
      contentUrl: 'https://res.cloudinary.com/vgnnxs1g/video/upload/v1798282712/g68sh1vcizla3ewufjae.mp4',
      uploadDate: '2026-12-26T10:58:32Z',
      duration: 'PT64S',
      inLanguage: ar ? 'ar' : 'en',
      creator: { '@id': BASE + '/#person' },
    });
  }

  if (breadcrumb) graph.push(breadcrumb);
  const faq = buildFaqSchema(page);
  if (faq) graph.push(faq);

  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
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

function findAssetChunk(prefix) {
  try {
    const files = fs.readdirSync(path.join(DIST, 'assets'));
    const hit = files.find((f) => f.startsWith(prefix + '-') && f.endsWith('.js'));
    return hit ? `/assets/${hit}` : '';
  } catch {
    return '';
  }
}

function routePreloadTag(pagePath, routeChunks) {
  const href = /^\/(?:ar\/)?works(?:\/|$)/.test(pagePath)
    ? routeChunks.works
    : /^\/(?:ar\/)?industries\//.test(pagePath)
      ? routeChunks.industry
      : '';
  return href ? `\n<link rel="modulepreload" crossorigin href="${href}" />` : '';
}

// Keep one title/description/canonical per route, whatever the page set itself.
function withHead(html, page, routeChunks) {
  const cleaned = html
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta name="description"[^>]*>/i, '')
    .replace(/<link rel="canonical"[^>]*>/gi, '')
    .replace(/<link rel="alternate"[^>]*>/gi, '')
    .replace(/<link[^>]*href="http:\/\/127\.0\.0\.1:[^"]*"[^>]*>/gi, '')
    .replace(/<link rel="modulepreload"[^>]*href="\/assets\/(?:Works|IndustryPage)-[^"]*"[^>]*>/gi, '')
    .replace(/<link rel="stylesheet" as="style"([^>]*)>/gi, '<link rel="preload" as="style"$1>')
    .replace(/<meta (?:property|name)="(?:og|twitter):[^"]*"[^>]*>/gi, '')
    .replace(/<html[^>]*>/i, '');
  const lang = page.lang === 'ar' ? 'ar' : 'en';
  return cleaned.replace('</head>', headTags(page) + routePreloadTag(page.path, routeChunks) + '\n</head>')
    .replace(/<!doctype html>/i, `<!doctype html>\n<html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">`);
}

// The page language comes from the URL (/ar/... is Arabic), so set it before the
// first paint: the CSS needs dir=rtl on the very first frame, not after React.
const LANG_GUARD = `<script>(function(){try{var p=location.pathname,ar=p==='/ar'||p.indexOf('/ar/')===0;document.documentElement.lang=ar?'ar':'en';document.documentElement.dir=ar?'rtl':'ltr';}catch(e){}})();</script>`;

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.pdf': 'application/pdf', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain', '.xml': 'application/xml', '.woff2': 'font/woff2' };

function startServer(indexHtml) {
  const server = http.createServer((req, res) => {
    let rel = '/';
    try { rel = decodeURIComponent(new URL(req.url, 'http://local').pathname); } catch {}
    let file = path.join(DIST, rel);
    let isFallback = false;
    try {
      if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        file = path.join(DIST, 'index.html');
        isFallback = true;
      }
    } catch {
      file = path.join(DIST, 'index.html');
      isFallback = true;
    }
    res.setHeader('Content-Type', MIME[path.extname(file).toLowerCase()] || 'application/octet-stream');
    if (isFallback || file === path.join(DIST, 'index.html')) {
      res.end(indexHtml);
      return;
    }
    fs.createReadStream(file).on('error', () => res.end()).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port })));
}

async function renderRoutes(indexHtml) {
  const puppeteer = (await import('puppeteer-core')).default;
  const { server, port } = await startServer(indexHtml);
  const out = new Map();
  let browser;
  try {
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
      // Wait for the page's own data (videos, brand logos) to be rendered.
      const ready = page.path === '/' || page.path === '/ar'
        ? () => document.querySelectorAll('.logo-row .brand-card').length > 0 && document.querySelectorAll('.vid-strip .vid-thumb').length > 0
        : () => (!!document.querySelector('.gallery .card:not(.skeleton)') || !!document.querySelector('.empty-filter')) && !document.querySelector('.gallery .skeleton');
      await tab.waitForFunction(ready, { timeout: 45000 }).catch(() => {});
      await tab.waitForFunction(() => !document.querySelector('.skeleton'), { timeout: 15000 }).catch(() => {});
      await tab.evaluate(() => new Promise((resolve) => {
        if (document.readyState === 'complete') resolve();
        else window.addEventListener('load', resolve, { once: true });
        setTimeout(resolve, 6000);
      }));
      await new Promise((r) => setTimeout(r, 200));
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

function priorityFor(p) {
  if (p === '/' || p === '/ar') return '1.0';
  if (p === '/works' || p === '/ar/works') return '0.9';
  return '0.8';
}

// The build-time copy of the video library is inlined into every page so a cold
// visitor renders the real cards on the first paint, with zero Firestore reads.
// Without it the client starts empty and any failed fetch leaves the page blank.
function snapshotTag() {
  try {
    const raw = fs.readFileSync(path.join(DIST, 'data', 'videos.json'), 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.videos) || !parsed.videos.length) return '';
    return `<script>window.__MK_SNAPSHOT__=${raw.replace(/<\//g, '<\\/')};</script>`;
  } catch {
    return '';
  }
}

async function main() {
  const built = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
  fs.writeFileSync(path.join(DIST, 'app-shell.html'), built);
  const SNAP = snapshotTag();
  const routeChunks = {
    works: findAssetChunk('Works'),
    industry: findAssetChunk('IndustryPage'),
  };
  const renderShell = SNAP ? built.replace('</head>', SNAP + '\n</head>') : built;

  let rendered = new Map();
  try {
    rendered = await renderRoutes(renderShell);
  } catch (e) {
    console.warn('prerender skipped, writing plain shells:', e && e.message);
  }

  for (const page of pages) {
    const body = rendered.get(page.path);
    let html = withHead(body || built, page, routeChunks);
    if (body) html = html.replace('</body>', LANG_GUARD + '\n</body>');
    if (SNAP && !html.includes('window.__MK_SNAPSHOT__')) {
      html = html.replace('</head>', SNAP + '\n</head>');
    }
    const file = outFile(page.path);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, html);
    console.log(`${page.path} (${page.lang}) -> ${file} (${body ? Math.round(html.length / 1024) + ' KB' : 'no prerender'})`);
  }

  // Bilingual xhtml:link hreflang sitemap.xml for Google Search Console.
  const lastmod = new Date().toISOString().slice(0, 10);
  const urls = pages.map((p) => {
    const enUrl = BASE + (p.lang === 'en' ? p.path : p.alt);
    const arUrl = BASE + (p.lang === 'ar' ? p.path : p.alt);
    return `  <url>
    <loc>${BASE}${p.path}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${priorityFor(p.path)}</priority>
    <xhtml:link rel="alternate" hreflang="en" href="${enUrl}" />
    <xhtml:link rel="alternate" hreflang="ar" href="${arUrl}" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${enUrl}" />
  </url>`;
  }).join('\n');

  fs.writeFileSync(
    path.join(DIST, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`
  );
  console.log(`dist/sitemap.xml (${pages.length} bilingual URLs)`);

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

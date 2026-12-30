// Last step of `npm run build`: writes a real HTML page for every public page in both languages, so a search engine or an
// AI crawler that does not run JavaScript gets the page's own title, description, canonical address, language links and text
// (before this, every address returned the same 62-word shell). The app itself starts exactly as before: React replaces #root.
//
//   dist/index.html            "/"          Arabic home (also what a signed-in person opens: the app takes over)
//   dist/pages/en.html          "/en"        English home
//   dist/pages/login.html       "/login"     ... and en-login, signup, en-signup, privacy, en-privacy, terms, en-terms, cookies, en-cookies
//   dist/app.html               every page of the signed-in app (no text of its own, not indexed)
//
// vercel.json maps the addresses to these files; any other address gets public/404.html with a 404 status.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const ORIGIN = 'https://anees-qa.site';
process.env.NODE_ENV ??= 'production'; // React's production build: no development warnings in the build log
const dist = new URL('../dist/', import.meta.url);
const { render, LOCALIZED_PATHS, localePath, PAGE_SEO } = await import(new URL('../dist-ssr/prerender.js', import.meta.url).href);
const template = readFileSync(new URL('index.html', dist), 'utf8');

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Replaces exactly one match: if the template changes shape, the build stops here instead of shipping a page without its tags. */
function swap(html, find, replacement) {
  const count = typeof find === 'string' ? html.split(find).length - 1 : (html.match(new RegExp(find.source, 'g')) || []).length;
  if (count !== 1) throw new Error(`prerender: expected one ${find} in dist/index.html, found ${count}`);
  return html.replace(find, () => replacement);
}

// The page's text for crawlers: pictures, drawings and the 3D canvas carry no text and would only be downloaded twice.
const textOnly = (markup) =>
  markup
    .replace(/<(svg|canvas|video|picture|iframe)\b[\s\S]*?<\/\1>/g, '')
    .replace(/<(img|source)\b[^>]*>/g, '');

// The signed-in app's pages: the same shell, kept out of search results.
let app = swap(template, '<meta name="robots" content="index, follow" />', '<meta name="robots" content="noindex" />');
app = swap(app, /\s*<link rel="canonical" href="[^"]*" \/>/, '');
writeFileSync(new URL('app.html', dist), app);

mkdirSync(new URL('pages/', dist), { recursive: true });
const written = [];
for (const base of LOCALIZED_PATHS) {
  const ar = `${ORIGIN}${localePath(base, 'ar')}`;
  const en = `${ORIGIN}${localePath(base, 'en')}`;
  for (const lang of ['ar', 'en']) {
    const url = localePath(base, lang);
    const { title, description } = PAGE_SEO[lang][base];
    const canonical = lang === 'ar' ? ar : en;
    // "/" stays without data-page-lang: it is also a signed-in person's home, which follows their own language choice.
    let html = swap(template, /<html lang="[^"]*">/, `<html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}"${url === '/' ? '' : ` data-page-lang="${lang}"`}>`);
    html = swap(html, /<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`);
    html = swap(html, /<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${esc(description)}" />`);
    html = swap(
      html,
      /<link rel="canonical" href="[^"]*" \/>/,
      [
        `<link rel="canonical" href="${canonical}" />`,
        `<link rel="alternate" hreflang="ar" href="${ar}" />`,
        `<link rel="alternate" hreflang="en" href="${en}" />`,
        `<link rel="alternate" hreflang="x-default" href="${en}" />`,
        // The home page's largest picture: announced here so the browser fetches it while the app is still loading.
        ...(base === '/'
          ? ['<link rel="preload" as="image" fetchpriority="high" imagesrcset="/images/landing-hero-1280.webp 1280w, /images/landing-hero.webp 1920w" imagesizes="100vw" />']
          : []),
      ].join('\n    ')
    );
    html = swap(html, /<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${esc(title)}" />`);
    html = swap(html, /<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${esc(description)}" />`);
    html = swap(html, /<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${canonical}" />`);
    html = swap(html, /<meta property="og:locale" content="[^"]*" \/>/, `<meta property="og:locale" content="${lang === 'ar' ? 'ar_QA' : 'en_US'}" />`);
    html = swap(html, /<meta property="og:locale:alternate" content="[^"]*" \/>/, `<meta property="og:locale:alternate" content="${lang === 'ar' ? 'en_US' : 'ar_QA'}" />`);
    html = swap(html, /<meta name="twitter:title" content="[^"]*" \/>/, `<meta name="twitter:title" content="${esc(title)}" />`);
    html = swap(html, '<div class="prerendered"></div>', `<div class="prerendered">${textOnly(render(url))}</div>`);
    const file = url === '/' ? 'index.html' : `pages/${url.slice(1).replace('/', '-')}.html`;
    writeFileSync(new URL(file, dist), html);
    written.push(`${url} -> ${file}`);
  }
}
console.log(`prerender: app.html and ${written.length} pages\n  ${written.join('\n  ')}`);

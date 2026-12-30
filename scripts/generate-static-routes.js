#!/usr/bin/env node
'use strict';

/*
 * Generates a real static HTML file per route (e.g. about/index.html,
 * services/seo/index.html) with that route's correct <title>, meta
 * description, canonical, OG tags, and (where applicable) FAQPage
 * JSON-LD baked into the raw <head>.
 *
 * Why: this is a single-page app served from one static index.html for
 * every URL. A crawler's first-pass fetch of the raw HTML only ever sees
 * the homepage's head tags, since the correct per-route values are only
 * applied client-side (setMeta()/setFaqSchema() in script.js) after the
 * JS runs. Google was collapsing routes into the homepage as duplicate
 * canonicals as a result, and separately reported "No items detected"
 * for FAQ structured data that only ever existed as a JS-injected
 * <script> tag, invisible to a raw-HTML fetch. The body is copied
 * through unchanged — client-side navigation (script.js's navigate())
 * still works exactly as before once JS loads, and setFaqSchema() stays
 * in script.js as the mechanism that keeps the live <head> correct when
 * navigating client-side between pages without a full reload.
 *
 * Neither ROUTES nor FAQ_SCHEMA_BY_PAGE is duplicated here: both are
 * extracted from script.js's own source text (not required as a module,
 * since script.js has top-level window/document references that would
 * throw in Node), so there is exactly one place this data can ever be
 * edited.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SCRIPT_JS_PATH = path.join(ROOT, 'script.js');
// The homepage (/) is now a standalone index.html; every other route is generated
// from site.html (the original single-page app, which still holds all other pages).
const INDEX_HTML_PATH = path.join(ROOT, 'site.html');
const VERCEL_JSON_PATH = path.join(ROOT, 'vercel.json');
const SITE_ORIGIN = 'https://xyloradigital.com';

/*
 * Vercel only auto-resolves a directory's index.html for a trailing-slash
 * request (e.g. /about/). The no-slash form used by ROUTES, the sitemap
 * and internal links does not, so vercel.json needs an explicit rewrite
 * per route (both forms) to that route's generated index.html. There is
 * no catch-all rewrite to index.html: a path that is not a real file or
 * one of these rewrites must 404 via /404.html. This check fails the build
 * loudly if a route in ROUTES doesn't have a matching pair of rewrites, so
 * a future route added to ROUTES without updating vercel.json can't ship
 * as a 404.
 */
function assertRewritesCoverRoutes(routes, nonHomeKeys) {
  const vercelConfig = JSON.parse(fs.readFileSync(VERCEL_JSON_PATH, 'utf8'));
  const sources = new Set((vercelConfig.rewrites || []).map((r) => r.source));

  const missing = [];
  for (const key of nonHomeKeys) {
    const routePath = routes[key].path;
    const withSlash = routePath.endsWith('/') ? routePath : routePath + '/';
    if (!sources.has(routePath)) missing.push(routePath);
    if (!sources.has(withSlash)) missing.push(withSlash);
  }

  if (missing.length > 0) {
    throw new Error(
      'generate-static-routes: vercel.json is missing explicit rewrites for: ' +
      missing.join(', ') +
      '. Add a rewrite for each (both with and without a trailing slash) ' +
      'pointing at its generated <path>/index.html. Do not add a catch-all rewrite to index.html.'
    );
  }
}

// Finds `marker` in `source`, then returns the source text of the balanced
// {...} block starting at marker's opening brace (skipping braces inside
// string literals). Used to pull one const's object-literal text out of
// script.js without executing the rest of that browser-dependent file.
function extractBalancedBlock(source, marker) {
  const markerIndex = source.indexOf(marker);
  if (markerIndex === -1) {
    throw new Error(`generate-static-routes: could not find "${marker}" in script.js`);
  }

  const braceStart = markerIndex + marker.length - 1; // index of the opening '{'

  let depth = 0;
  let inString = false;
  let quoteChar = '';
  let end = -1;

  for (let i = braceStart; i < source.length; i++) {
    const ch = source[i];
    const prev = source[i - 1];

    if (inString) {
      if (ch === quoteChar && prev !== '\\') inString = false;
      continue;
    }

    if (ch === "'" || ch === '"') {
      inString = true;
      quoteChar = ch;
      continue;
    }

    if (ch === '{') depth++;
    if (ch === '}') {
      depth--;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }

  if (end === -1) {
    throw new Error(`generate-static-routes: could not find matching closing brace for "${marker}"`);
  }

  return source.slice(braceStart, end + 1);
}

/*
 * Site-wide notice: every generated route gets an in-flow notice slot plus
 * the deferred banner script (/site-notice.js) as the first thing inside
 * <body>, so the notice lives in one file instead of being pasted into each
 * template. The slot holds layout until the deferred script swaps in the
 * fixed banner, which keeps first paint free of a CDN round-trip and avoids
 * CLS. The pages this build doesn't generate (index.html, agent-ready/,
 * agent-ready/terms/, privacy/, 404.html) include the same markup by hand.
 * A blocking tag already in the HTML is rewritten to defer.
 */
const SITE_NOTICE_TAG = '<script src="/site-notice.js" defer></script>';
const SITE_NOTICE_BLOCKING_TAG = '<script src="/site-notice.js"></script>';
const SITE_NOTICE_SLOT =
  '<div id="site-notice-slot" class="xsn-slot" aria-hidden="true">' +
  '<div class="xsn-inner">' +
  '<p class="xsn-text">We’re currently reviewing and updating our services. Some details on this site may change. For anything you’d like to know, email <a class="xsn-link" href="mailto:hello@xyloradigital.com">hello@xyloradigital.com</a>.</p>' +
  '<span class="xsn-close" aria-hidden="true">&times;</span>' +
  '</div></div>';
const SITE_NOTICE_SLOT_STYLE =
  '<style id="xsn-slot-style">' +
  '.xsn-slot{position:relative;background:#0D0F0E;color:#E9EEEB;border-bottom:2px solid #E8A020;font-family:"DM Sans",system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}' +
  '.xsn-slot .xsn-inner{position:relative;max-width:1200px;margin:0 auto;padding:9px 52px;text-align:center;font-size:14px;line-height:1.5;font-weight:400;letter-spacing:0}' +
  '.xsn-slot .xsn-text{margin:0}' +
  '.xsn-slot .xsn-link{color:#00B37E;font-weight:500;text-decoration:underline;text-underline-offset:2px;text-decoration-thickness:1px}' +
  '.xsn-slot .xsn-close{position:absolute;right:10px;top:50%;transform:translateY(-50%);width:36px;height:36px;display:flex;align-items:center;justify-content:center;font-size:22px;line-height:1;padding:0;background:none;border:0;color:#9AA8A1}' +
  '@media(max-width:680px){.xsn-slot .xsn-inner{padding:8px 46px 8px 16px;font-size:13px;text-align:left}.xsn-slot .xsn-close{right:6px}}' +
  '</style>';
function injectSiteNotice(html) {
  const bodyOpen = /<body[^>]*>/i;
  if (!bodyOpen.test(html)) {
    throw new Error('generate-static-routes: no <body> tag found to inject the site notice into');
  }
  if (html.includes(SITE_NOTICE_BLOCKING_TAG)) {
    html = html.split(SITE_NOTICE_BLOCKING_TAG).join(SITE_NOTICE_TAG);
  }
  const hasSlot = html.includes('id="site-notice-slot"');
  const hasScript = html.includes(SITE_NOTICE_TAG);
  const hasSlotStyle = html.includes('id="xsn-slot-style"') || html.includes('.xsn-slot{');
  let injection = '';
  if (!hasSlotStyle) injection += SITE_NOTICE_SLOT_STYLE + '\n';
  if (!hasSlot) injection += SITE_NOTICE_SLOT + '\n';
  if (!hasScript) injection += SITE_NOTICE_TAG;
  if (!injection) return html;
  return html.replace(bodyOpen, (m) => m + '\n' + injection);
}

/*
 * Shared home inner-page CSS is authored once in theme/home-theme.css and
 * inlined into any pages/*.html that contains a placeholder marker. Pages
 * never link /theme/home-theme.css, so there is no extra blocking request.
 */
const HOME_THEME_CSS_PATH = path.join(ROOT, 'theme', 'home-theme.css');
const HOME_THEME_MARKERS = [
  '<!-- INLINE:theme/home-theme.css -->',
  '/* INLINE:theme/home-theme.css */',
];
function inlineHomeTheme(html) {
  const marker = HOME_THEME_MARKERS.find((m) => html.includes(m));
  if (!marker) return html;
  if (!fs.existsSync(HOME_THEME_CSS_PATH)) {
    throw new Error('generate-static-routes: theme/home-theme.css is missing');
  }
  const css = fs.readFileSync(HOME_THEME_CSS_PATH, 'utf8');
  if (css.includes('</style')) {
    throw new Error('generate-static-routes: theme/home-theme.css must not contain </style');
  }
  const styleTag = '<style>\n' + css + '\n</style>';
  let out = html;
  for (const m of HOME_THEME_MARKERS) {
    out = out.split(m).join(styleTag);
  }
  if (HOME_THEME_MARKERS.some((m) => out.includes(m))) {
    throw new Error('generate-static-routes: home theme placeholder was not fully inlined');
  }
  if (/href=["']\/theme\/home-theme\.css["']/.test(out)) {
    throw new Error('generate-static-routes: pages must not link /theme/home-theme.css');
  }
  return out;
}

/*
 * Committed standalone pages (quote, privacy, prices, agent-ready, ai-check,
 * 404) are served by Vercel as-is. They ship with theme/home-theme.css already
 * inlined between HOME-THEME markers so a raw fetch never sees a placeholder
 * or an extra stylesheet request. The build refreshes that inlined block from
 * the shared CSS file and fails if a placeholder is left behind.
 */
const STANDALONE_THEME_PAGES = [
  'quote/index.html',
  'privacy/index.html',
  'prices/index.html',
  'agent-ready/index.html',
  'agent-ready/start/index.html',
  'agent-ready/terms/index.html',
  'ai-check/index.html',
  '404.html',
];
const HOME_THEME_START = '<!-- HOME-THEME:START -->';
const HOME_THEME_END = '<!-- HOME-THEME:END -->';

function refreshStandaloneHomeTheme() {
  if (!fs.existsSync(HOME_THEME_CSS_PATH)) {
    throw new Error('generate-static-routes: theme/home-theme.css is missing');
  }
  const css = fs.readFileSync(HOME_THEME_CSS_PATH, 'utf8');
  if (css.includes('</style')) {
    throw new Error('generate-static-routes: theme/home-theme.css must not contain </style');
  }
  const block = HOME_THEME_START + '\n<style>\n' + css + '\n</style>\n' + HOME_THEME_END;

  for (const rel of STANDALONE_THEME_PAGES) {
    const file = path.join(ROOT, rel);
    if (!fs.existsSync(file)) {
      throw new Error('generate-static-routes: missing standalone page ' + rel);
    }
    let html = fs.readFileSync(file, 'utf8');
    if (HOME_THEME_MARKERS.some((m) => html.includes(m))) {
      throw new Error('generate-static-routes: ' + rel + ' still has an unbuilt home theme placeholder');
    }
    if (/href=["']\/theme\/home-theme\.css["']/.test(html)) {
      throw new Error('generate-static-routes: ' + rel + ' must not link /theme/home-theme.css');
    }
    const start = html.indexOf(HOME_THEME_START);
    const end = html.indexOf(HOME_THEME_END);
    if (start === -1 || end === -1 || end < start) {
      throw new Error('generate-static-routes: ' + rel + ' is missing HOME-THEME markers');
    }
    const next = html.slice(0, start) + block + html.slice(end + HOME_THEME_END.length);
    if (next !== html) fs.writeFileSync(file, next, 'utf8');
    const written = fs.readFileSync(file, 'utf8');
    if (HOME_THEME_MARKERS.some((m) => written.includes(m)) || !written.includes(HOME_THEME_START)) {
      throw new Error('generate-static-routes: ' + rel + ' home theme was not inlined');
    }
    console.log('  ' + rel.padEnd(32) + ' -> inlined theme/home-theme.css');
  }
}

function extractRoutes(scriptSource) {
  const literal = extractBalancedBlock(scriptSource, 'const ROUTES = {');
  // Safe: this is our own authored source, extracted from our own repo file.
  return new Function('return (' + literal + ');')();
}

/*
 * FAQ_SCHEMA_BY_PAGE maps route keys to FAQPage JSON-LD, e.g.
 *   { 'lawyer-seo': LAWYER_SEO_FAQ_SCHEMA, ... }
 * Its values are bare identifiers, not inline literals, so unlike ROUTES
 * it can't be eval'd on its own — each identifier is a separate const
 * declared elsewhere in script.js. We pull the map as text to read its
 * keys and identifier names, then independently locate and eval each
 * identifier's own `const NAME = {...}` block. This walks whatever keys
 * actually exist in the map, so a page added to FAQ_SCHEMA_BY_PAGE later
 * is picked up with no changes here.
 */
function extractFaqSchemaByPage(scriptSource) {
  const mapLiteral = extractBalancedBlock(scriptSource, 'const FAQ_SCHEMA_BY_PAGE = {');
  const pairPattern = /'([^']+)'\s*:\s*([A-Za-z_$][A-Za-z0-9_$]*)/g;

  const result = {};
  let match;
  while ((match = pairPattern.exec(mapLiteral))) {
    const [, pageKey, identifier] = match;
    const identifierLiteral = extractBalancedBlock(scriptSource, `const ${identifier} = {`);
    result[pageKey] = new Function('return (' + identifierLiteral + ');')();
  }
  return result;
}

// Escape "<" so a JSON string containing "</script" (or "<!--") can't
// prematurely close the <script> tag it's embedded in.
function escapeJsonForScriptTag(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

function escapeHtmlText(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeAttr(str) {
  return String(str).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}

function replaceOrThrow(html, regex, replacement, label) {
  if (!regex.test(html)) {
    throw new Error(`generate-static-routes: expected tag not found while patching ${label}`);
  }
  return html.replace(regex, replacement);
}

// One <h1> per URL. /services and its subpages share pages/services.html, so the
// shared file keeps every section heading as an <h2> and this step promotes only
// the heading for the route being written. Category headings are filled in here
// because renderCat() otherwise injects them in the browser. Copy matches GROUPS
// in pages/services.html.
const SERVICE_H1_SWAP = {
  services: '<h2>Everything you need to win more customers.</h2>',
  'service-ai-website-assistant': '<h2>A front desk that never sleeps.</h2>',
  calculators: '<h2>Put numbers on it.</h2>',
};
const SERVICE_CATEGORY_H1 = {
  'service-marketing': {
    title: 'Marketing',
    lead: 'Get found and get your business online.',
  },
  'service-ai-automation': {
    title: 'AI &amp; Automation',
    lead: 'AI handles the replies, follow-ups and admin. We set it up and keep watch.',
  },
  'service-software-apps': {
    title: 'Software &amp; Apps',
    lead: 'Built with AI assistance. Scoped, checked and supported by our team.',
  },
};
const SINGLE_H1_ROUTES = new Set([
  'services',
  'service-marketing',
  'service-ai-automation',
  'service-software-apps',
  'service-ai-website-assistant',
  'calculators',
  'portfolio',
  'about',
  'contact',
  'pricing',
  'faq',
  'new-year',
]);

// pages/services.html is shared by several routes. Keep each in-content blog
// link only on the route it belongs to, so other generated service pages do
// not pick up a stray inbound link in the raw HTML.
const SHARED_SERVICE_BLOG_LINKS = [
  { id: 'ai-automation-blog-link', keepOn: 'service-ai-automation' },
  { id: 'calculators-blog-link', keepOn: 'calculators' },
];
function pruneSharedServiceBlogLinks(html, routeKey) {
  let out = html;
  for (const item of SHARED_SERVICE_BLOG_LINKS) {
    if (routeKey === item.keepOn) continue;
    const re = new RegExp('\\s*<p class="area-guide" id="' + item.id + '"[\\s\\S]*?<\\/p>');
    if (!re.test(out)) {
      throw new Error('generate-static-routes: expected #' + item.id + ' in shared services HTML for ' + routeKey);
    }
    out = out.replace(re, '');
  }
  if (routeKey === 'service-ai-automation' && !out.includes('id="ai-automation-blog-link"')) {
    throw new Error('generate-static-routes: /services/ai-automation is missing the automation blog link');
  }
  if (routeKey === 'calculators' && !out.includes('id="calculators-blog-link"')) {
    throw new Error('generate-static-routes: /calculators is missing the automation blog link');
  }
  return out;
}

function applyServicePageH1(html, routeKey) {
  const from = SERVICE_H1_SWAP[routeKey];
  if (from) {
    if (!html.includes(from)) {
      throw new Error('generate-static-routes: expected heading not found for ' + routeKey);
    }
    const to = from.replace('<h2>', '<h1>').replace('</h2>', '</h1>');
    return html.replace(from, to);
  }

  const category = SERVICE_CATEGORY_H1[routeKey];
  if (category) {
    const marker = '<div id="sgrid"></div>';
    const hits = html.split(marker).length - 1;
    if (hits !== 1) {
      throw new Error('generate-static-routes: expected one #sgrid for ' + routeKey + ', found ' + hits);
    }
    const block =
      '<div id="sgrid"><div class="rv"><div class="eyebrow">Services</div><h1>' +
      category.title +
      '</h1><p class="lead">' +
      category.lead +
      '</p></div></div>';
    return html.replace(marker, block);
  }

  return html;
}

function assertSingleH1(html, routeKey) {
  if (SINGLE_H1_ROUTES.has(routeKey)) {
    const count = (html.match(/<h1[\s>]/g) || []).length;
    if (count !== 1) {
      throw new Error('generate-static-routes: ' + routeKey + ' should have exactly one <h1>, found ' + count);
    }
  }
  return html;
}

function buildRouteHtml(baseHtml, route, faqSchema) {
  const canonicalUrl = SITE_ORIGIN + route.path;
  const title = escapeHtmlText(route.title);
  const titleAttr = escapeAttr(route.title);
  const descAttr = escapeAttr(route.desc);
  const canonicalAttr = escapeAttr(canonicalUrl);

  let out = baseHtml;

  out = replaceOrThrow(out, /<title>[^<]*<\/title>/, `<title>${title}</title>`, '<title>');
  out = replaceOrThrow(out, /(<meta name="description" content=")[^"]*(">)/, `$1${descAttr}$2`, 'meta[name=description]');
  out = replaceOrThrow(out, /(<link rel="canonical" href=")[^"]*(">)/, `$1${canonicalAttr}$2`, 'link[rel=canonical]');
  out = replaceOrThrow(out, /(<meta property="og:title" content=")[^"]*(">)/, `$1${titleAttr}$2`, 'meta[property=og:title]');
  out = replaceOrThrow(out, /(<meta property="og:description" content=")[^"]*(">)/, `$1${descAttr}$2`, 'meta[property=og:description]');
  out = replaceOrThrow(out, /(<meta property="og:url" content=")[^"]*(">)/, `$1${canonicalAttr}$2`, 'meta[property=og:url]');

  if (faqSchema) {
    const schemaScript = `<script type="application/ld+json" id="faq-schema">${escapeJsonForScriptTag(faqSchema)}</script>\n</head>`;
    out = replaceOrThrow(out, /<\/head>/, schemaScript, '</head> (FAQ schema injection)');
  }

  return out;
}

function main() {
  const scriptSource = fs.readFileSync(SCRIPT_JS_PATH, 'utf8');
  const ROUTES = extractRoutes(scriptSource);
  const faqSchemaByPage = extractFaqSchemaByPage(scriptSource);
  const baseHtml = fs.readFileSync(INDEX_HTML_PATH, 'utf8');

  const allKeys = Object.keys(ROUTES);
  const keysToGenerate = allKeys.filter((key) => key !== 'home');

  const expectedCount = allKeys.length - 1;
  if (keysToGenerate.length !== expectedCount) {
    throw new Error(
      `generate-static-routes: expected ${expectedCount} non-home routes, got ${keysToGenerate.length}`
    );
  }

  assertRewritesCoverRoutes(ROUTES, keysToGenerate);

  let written = 0;
  for (const key of keysToGenerate) {
    const route = ROUTES[key];
    if (!route || !route.path || !route.title || !route.desc) {
      throw new Error(`generate-static-routes: route "${key}" is missing path/title/desc`);
    }

    // Routes with a standalone redesigned page (pages/<key>.html) use that file as
    // their base instead of the single-page app template.
    const PAGE_ALIAS = { 'service-marketing': 'services', 'service-ai-automation': 'services', 'service-software-apps': 'services', 'service-ai-website-assistant': 'services', 'calculators': 'services' };
    const standalonePath = path.join(ROOT, 'pages', (PAGE_ALIAS[key] || key) + '.html');
    const routeBase = fs.existsSync(standalonePath) ? fs.readFileSync(standalonePath, 'utf8') : baseHtml;
    const builtHtml = applyServicePageH1(injectSiteNotice(buildRouteHtml(inlineHomeTheme(routeBase), route, faqSchemaByPage[key])), key);
    const prunedHtml = (PAGE_ALIAS[key] || key) === 'services' ? pruneSharedServiceBlogLinks(builtHtml, key) : builtHtml;
    const outHtml = assertSingleH1(prunedHtml, key);

    const relDir = route.path.replace(/^\/+/, '');
    const outDir = path.join(ROOT, relDir);
    const outFile = path.join(outDir, 'index.html');

    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(outFile, outHtml, 'utf8');
    written++;
    console.log(`  ${route.path.padEnd(32)} -> ${path.relative(ROOT, outFile)}`);
  }

  console.log(`\ngenerate-static-routes: wrote ${written} static route files (of ${allKeys.length} total routes, 'home' excluded).`);

  if (written !== expectedCount) {
    throw new Error(`generate-static-routes: wrote ${written} files but expected ${expectedCount}`);
  }

  console.log('\ngenerate-static-routes: refreshing inlined home theme on committed standalone pages');
  refreshStandaloneHomeTheme();
}

main();

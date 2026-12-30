#!/usr/bin/env node
'use strict';

/*
 * Builds the blog from Markdown files in content/blog/.
 *
 * Outputs (all generated, never committed — see .gitignore):
 *   blog/index.html            list of posts, newest first
 *   blog/<slug>/index.html     one page per post
 *   blog/rss.xml               RSS 2.0 feed
 *   blog/img/*                 resized WebP (+ JPEG for social cards) covers and body images
 *
 * And it updates, between marker comments:
 *   sitemap.xml  (<!-- blog:start --> ... <!-- blog:end -->)
 *   llms.txt     (<!-- blog:start --> ... <!-- blog:end -->)
 *
 * Runs after generate-static-routes.js in `npm run build` (Vercel runs this
 * on every deploy). The page shell — head, styles, nav, footer — comes from
 * pages/blog-template.html. The ProfessionalService JSON-LD is copied from
 * index.html so the business details stay in one place.
 *
 * Every post needs: title, description, date (YYYY-MM-DD), author, tags.
 * Optional: cover (path relative to content/blog/), coverAlt, updated, slug, seoTitle.
 * seoTitle, when set, is the full <title>, og:title and twitter:title, verbatim.
 * Otherwise the title tag is "Title | Xylora Digital". The H1 is always title.
 * A post with no cover uses /images/blog-og.png for og:image, twitter:image
 * and the Article image. Setting cover replaces that for the post.
 * The build fails loudly on a missing field, a bad date or a duplicate slug,
 * so a broken post can't ship silently.
 */

const fs = require('fs');
const path = require('path');
const matter = require('gray-matter');
const { Marked } = require('marked');
const sharp = require('sharp');
const { addPageTop } = require('./page-top');

const ROOT = path.join(__dirname, '..');
const CONTENT_DIR = path.join(ROOT, 'content', 'blog');
const OUT_DIR = path.join(ROOT, 'blog');
const IMG_OUT_DIR = path.join(OUT_DIR, 'img');
const TEMPLATE_PATH = path.join(ROOT, 'pages', 'blog-template.html');
const INDEX_HTML_PATH = path.join(ROOT, 'index.html');
const SITEMAP_PATH = path.join(ROOT, 'sitemap.xml');
const LLMS_PATH = path.join(ROOT, 'llms.txt');

/*
 * Shared home inner-page CSS is authored once in theme/home-theme.css and
 * inlined into pages/blog-template.html at build time. Blog pages never link
 * /theme/home-theme.css, so there is no extra blocking request.
 */
const HOME_THEME_CSS_PATH = path.join(ROOT, 'theme', 'home-theme.css');
const HOME_THEME_MARKERS = [
  '<!-- INLINE:theme/home-theme.css -->',
  '/* INLINE:theme/home-theme.css */',
];
function inlineHomeTheme(html) {
  const marker = HOME_THEME_MARKERS.find((m) => html.includes(m));
  if (!marker) fail('pages/blog-template.html is missing the theme/home-theme.css inline placeholder');
  if (!fs.existsSync(HOME_THEME_CSS_PATH)) fail('theme/home-theme.css is missing');
  const css = fs.readFileSync(HOME_THEME_CSS_PATH, 'utf8');
  if (css.includes('</style')) fail('theme/home-theme.css must not contain </style');
  const styleTag = '<style>\n' + css + '\n</style>';
  let out = html;
  for (const m of HOME_THEME_MARKERS) {
    out = out.split(m).join(styleTag);
  }
  if (HOME_THEME_MARKERS.some((m) => out.includes(m))) {
    fail('home theme placeholder was not fully inlined');
  }
  if (/href=["']\/theme\/home-theme\.css["']/.test(out)) {
    fail('blog pages must not link /theme/home-theme.css');
  }
  return out;
}

const SITE = 'https://xyloradigital.com';
const BLOG_URL = SITE + '/blog';
const BLOG_TITLE = 'Blog | Xylora Digital';
const BLOG_DESC =
  'Practical guides on websites, SEO, AI and automation for small businesses in the Blue Mountains, Sydney and Western Sydney.';
const BUSINESS_ID = SITE + '/#business';
const LLMS_RECENT_COUNT = 10;
const IMG_WIDTHS = [640, 1280];
const OG_SIZE = { width: 1200, height: 630 };
// Social card when a post has no cover. A cover in the post's frontmatter
// still replaces this for that post's og:image, twitter:image and Article image.
const DEFAULT_SHARE_IMAGE = SITE + '/images/blog-og.png';
const DEFAULT_SHARE_ALT = 'Xylora Digital Blog';
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// ---------- small helpers ----------

const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const jsonForScript = (v) => JSON.stringify(v, null, 1).replace(/</g, '\\u003c');
const ldScript = (v) => `<script type="application/ld+json">${jsonForScript(v)}</script>`;

function fail(msg) {
  throw new Error('build-blog: ' + msg);
}

// gray-matter turns `2026-12-04` into a Date at UTC midnight; a quoted string stays a string.
function toIsoDate(value, field, file) {
  let iso;
  if (value instanceof Date && !isNaN(value)) iso = value.toISOString().slice(0, 10);
  else if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) iso = value.trim();
  else fail(`${file}: "${field}" must be a date written as YYYY-MM-DD`);
  if (isNaN(new Date(iso + 'T00:00:00Z'))) fail(`${file}: "${field}" is not a real date (${iso})`);
  return iso;
}

const displayDate = (iso) =>
  new Date(iso + 'T00:00:00Z').toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

// Minutes east of UTC for Australia/Sydney at this instant (600 or 660).
function sydneyOffsetMinutes(date) {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Australia/Sydney',
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const map = {};
  for (const part of dtf.formatToParts(date)) {
    if (part.type !== 'literal') map[part.type] = part.value;
  }
  // Some ICU builds report midnight as hour 24.
  const hour = map.hour === '24' ? 0 : Number(map.hour);
  const asUtc = Date.UTC(+map.year, +map.month - 1, +map.day, hour, +map.minute, +map.second);
  return Math.round((asUtc - date.getTime()) / 60000);
}

// RSS dates are local midnight in Sydney, so summer dates use +11:00 (AEDT)
// and winter dates use +10:00 (AEST). The clocks change at 2am, so midnight
// on a changeover day still uses the offset from before the change.
const rfc822 = (iso) => {
  const utcMidnight = Date.parse(iso + 'T00:00:00Z');
  let offset = sydneyOffsetMinutes(new Date(utcMidnight + 3 * 60 * 60 * 1000));
  let instant = new Date(utcMidnight - offset * 60000);
  offset = sydneyOffsetMinutes(instant);
  instant = new Date(utcMidnight - offset * 60000);
  return instant.toUTCString();
};

function readingMinutes(markdown) {
  const words = markdown.replace(/```[\s\S]*?```/g, ' ').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

// Replace a marked region in a text file, or insert one before `fallbackAnchor`.
function replaceBetweenMarkers(source, start, end, body, fallbackAnchor, label) {
  const block = `${start}\n${body}${body ? '\n' : ''}${end}`;
  const s = source.indexOf(start);
  const e = source.indexOf(end);
  if (s !== -1 && e !== -1 && e > s) return source.slice(0, s) + block + source.slice(e + end.length);
  if (fallbackAnchor === null) return source.replace(/\s*$/, '\n\n') + block + '\n';
  const at = source.lastIndexOf(fallbackAnchor);
  if (at === -1) fail(`could not find where to add blog entries in ${label}`);
  return source.slice(0, at) + block + '\n' + source.slice(at);
}

// ---------- images ----------

const imageCache = new Map(); // abs source path -> result

/*
 * Turns one source image into resized WebP files (and optionally a 1200x630
 * JPEG for Open Graph / Twitter). Returns the public URLs plus intrinsic size
 * so pages can set width/height and avoid layout shift.
 */
async function processImage(absPath, baseName, { og = false } = {}) {
  const key = absPath + (og ? '#og' : '');
  if (imageCache.has(key)) return imageCache.get(key);
  if (!fs.existsSync(absPath)) fail(`image not found: ${path.relative(ROOT, absPath)}`);

  const meta = await sharp(absPath).metadata();
  const srcW = meta.width;
  const widths = [...new Set(IMG_WIDTHS.map((w) => Math.min(w, srcW)))];
  const variants = [];
  for (const w of widths) {
    const file = `${baseName}-${w}.webp`;
    await sharp(absPath).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: 78 }).toFile(path.join(IMG_OUT_DIR, file));
    variants.push({ w, url: `/blog/img/${file}` });
  }
  const largest = variants[variants.length - 1];
  const height = Math.round((meta.height / srcW) * largest.w);

  let ogUrl = null;
  if (og) {
    const file = `${baseName}-og.jpg`;
    await sharp(absPath).rotate().resize({ ...OG_SIZE, fit: 'cover' }).jpeg({ quality: 80, mozjpeg: true }).toFile(path.join(IMG_OUT_DIR, file));
    ogUrl = `${SITE}/blog/img/${file}`;
  }

  const result = {
    src: largest.url,
    srcset: variants.map((v) => `${v.url} ${v.w}w`).join(', '),
    width: largest.w,
    height,
    ogUrl,
  };
  imageCache.set(key, result);
  return result;
}

const imgTag = (img, alt, { sizes, eager = false } = {}) =>
  `<img src="${img.src}" srcset="${img.srcset}" sizes="${sizes}" width="${img.width}" height="${img.height}" alt="${esc(alt)}"` +
  (eager ? ' fetchpriority="high" decoding="async"' : ' loading="lazy" decoding="async"') +
  '>';

// ---------- load posts ----------

async function loadPosts() {
  if (!fs.existsSync(CONTENT_DIR)) return [];
  const files = fs.readdirSync(CONTENT_DIR).filter((f) => f.endsWith('.md') && f.toLowerCase() !== 'readme.md');
  const posts = [];
  const slugs = new Set();

  for (const file of files) {
    const raw = fs.readFileSync(path.join(CONTENT_DIR, file), 'utf8');
    const { data, content } = matter(raw);

    for (const field of ['title', 'description', 'date', 'author', 'tags']) {
      if (data[field] === undefined || data[field] === null || data[field] === '') fail(`${file}: missing "${field}"`);
    }
    const tags = Array.isArray(data.tags) ? data.tags.map(String) : String(data.tags).split(',').map((t) => t.trim()).filter(Boolean);
    const slug = data.slug ? String(data.slug) : file.replace(/\.md$/, '');
    if (!SLUG_RE.test(slug)) fail(`${file}: slug "${slug}" must be lowercase letters, numbers and hyphens only`);
    if (slugs.has(slug)) fail(`duplicate slug "${slug}"`);
    slugs.add(slug);

    posts.push({
      file,
      slug,
      title: String(data.title),
      seoTitle: data.seoTitle != null && String(data.seoTitle).trim() !== '' ? String(data.seoTitle).trim() : null,
      description: String(data.description),
      date: toIsoDate(data.date, 'date', file),
      updated: data.updated ? toIsoDate(data.updated, 'updated', file) : null,
      author: String(data.author),
      tags,
      cover: data.cover ? String(data.cover) : null,
      coverAlt: data.coverAlt ? String(data.coverAlt) : String(data.title),
      markdown: content,
      url: `${BLOG_URL}/${slug}`,
    });
  }

  // Newest first; same-day posts fall back to title so the order is stable.
  posts.sort((a, b) => (a.date === b.date ? a.title.localeCompare(b.title) : a.date < b.date ? 1 : -1));
  return posts;
}

// ---------- render ----------

async function renderBody(post) {
  // Pre-process relative images in the Markdown so they're resized to WebP too.
  const relImages = new Map();
  const imgRe = /!\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g;
  let m;
  let i = 0;
  while ((m = imgRe.exec(post.markdown))) {
    const href = m[1];
    if (/^(https?:)?\/\//i.test(href) || href.startsWith('/') || href.startsWith('data:') || relImages.has(href)) continue;
    relImages.set(href, await processImage(path.join(CONTENT_DIR, href), `${post.slug}-body-${++i}`));
  }

  const md = new Marked({ gfm: true });
  md.use({
    renderer: {
      image({ href, title, text }) {
        const local = relImages.get(href);
        const tag = local
          ? imgTag(local, text, { sizes: '(max-width: 760px) 100vw, 716px' })
          : `<img src="${esc(href)}" alt="${esc(text)}" loading="lazy" decoding="async">`;
        return title ? `<figure>${tag}<figcaption>${esc(title)}</figcaption></figure>` : tag;
      },
      link({ href, title, tokens }) {
        const text = this.parser.parseInline(tokens);
        const external = /^https?:\/\//i.test(href) && !href.startsWith(SITE);
        return `<a href="${esc(href)}"${title ? ` title="${esc(title)}"` : ''}${external ? ' target="_blank" rel="noopener"' : ''}>${text}</a>`;
      },
    },
  });
  return md.parse(post.markdown);
}

function fillTemplate(template, tokens) {
  let out = template;
  for (const [k, v] of Object.entries(tokens)) out = out.split(`{{${k}}}`).join(v);
  const left = out.match(/\{\{[A-Z_]+\}\}/);
  if (left) fail(`template placeholder ${left[0]} was not filled`);
  return out;
}

function socialMeta({ type, title, description, url, image, imageAlt, extra = '' }) {
  const lines = [
    `<meta property="og:type" content="${type}">`,
    `<meta property="og:site_name" content="Xylora Digital">`,
    `<meta property="og:locale" content="en_AU">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(description)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
  ];
  if (image) {
    lines.push(
      `<meta property="og:image" content="${esc(image)}">`,
      `<meta property="og:image:width" content="${OG_SIZE.width}">`,
      `<meta property="og:image:height" content="${OG_SIZE.height}">`,
      `<meta property="og:image:alt" content="${esc(imageAlt)}">`
    );
  }
  lines.push(
    `<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">`,
    `<meta name="twitter:title" content="${esc(title)}">`,
    `<meta name="twitter:description" content="${esc(description)}">`
  );
  if (image) lines.push(`<meta name="twitter:image" content="${esc(image)}">`, `<meta name="twitter:image:alt" content="${esc(imageAlt)}">`);
  return lines.join('\n') + (extra ? '\n' + extra : '');
}

const breadcrumbs = (items) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: it.url })),
});

function listPageHtml(template, posts, businessLd) {
  const items = posts.length
    ? posts
        .map((p) => {
          const thumb = p.coverImg
            ? `<div class="bl-thumb">${imgTag(p.coverImg, p.coverAlt, { sizes: '(max-width: 640px) 100vw, 240px' })}</div>`
            : '';
          return `<article class="bl-item${thumb ? '' : ' no-img'}">
  ${thumb ? `<a href="/blog/${p.slug}" tabindex="-1" aria-hidden="true" class="bl-thumb-link">${thumb}</a>` : ''}
  <div>
    <time class="bl-date" datetime="${p.date}">${displayDate(p.date)}</time>
    <h2><a href="/blog/${p.slug}">${esc(p.title)}</a></h2>
    <p>${esc(p.description)}</p>
    <a class="bl-more" href="/blog/${p.slug}" aria-label="Read: ${esc(p.title)}">Read post →</a>
  </div>
</article>`;
        })
        .join('\n')
    : '<div class="bl-empty">New posts are on the way. Check back soon.</div>';

  const content = `<section class="bl-hero"><div class="wrap">
  <div class="eyebrow">Blog</div>
  <h1>Ideas for <span class="grad">local businesses</span>.</h1>
  <p class="lead">${esc(BLOG_DESC)}</p>
</div></section>
<section style="padding-top:20px"><div class="wrap">
  <div class="bl-list">
${items}
  </div>
  <p style="margin-top:30px;color:var(--mute);font-size:.92rem">Prefer a feed? <a class="inl" href="/blog/rss.xml">Subscribe via RSS</a></p>
</div></section>`;

  const jsonld = [
    ldScript({
      '@context': 'https://schema.org',
      '@type': 'Blog',
      '@id': BLOG_URL + '#blog',
      name: 'Xylora Digital Blog',
      url: BLOG_URL,
      description: BLOG_DESC,
      inLanguage: 'en-AU',
      publisher: { '@id': BUSINESS_ID },
      blogPost: posts.map((p) => ({ '@type': 'Article', headline: p.title, url: p.url, datePublished: p.date })),
    }),
    ldScript(breadcrumbs([{ name: 'Home', url: SITE + '/' }, { name: 'Blog', url: BLOG_URL }])),
  ].join('\n');

  return fillTemplate(template, {
    TITLE: esc(BLOG_TITLE),
    DESCRIPTION: esc(BLOG_DESC),
    CANONICAL: BLOG_URL,
    HEAD_META: socialMeta({ type: 'website', title: BLOG_TITLE, description: BLOG_DESC, url: BLOG_URL }),
    BUSINESS_JSONLD: businessLd,
    JSONLD: jsonld,
    CONTENT: content,
  });
}

function postPageHtml(template, post, bodyHtml, businessLd) {
  const pageTitle = post.seoTitle || `${post.title} | Xylora Digital`;
  const image = post.coverImg ? post.coverImg.ogUrl : DEFAULT_SHARE_IMAGE;
  const imageAlt = post.coverImg ? post.coverAlt : DEFAULT_SHARE_ALT;
  const modified = post.updated || post.date;

  const articleMeta = [
    `<meta property="article:published_time" content="${post.date}">`,
    `<meta property="article:modified_time" content="${modified}">`,
    `<meta property="article:author" content="${esc(post.author)}">`,
    ...post.tags.map((t) => `<meta property="article:tag" content="${esc(t)}">`),
  ].join('\n');

  const article = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    '@id': post.url + '#article',
    headline: post.title,
    description: post.description,
    datePublished: post.date,
    dateModified: modified,
    author: { '@type': 'Person', name: post.author },
    publisher: { '@id': BUSINESS_ID },
    mainEntityOfPage: { '@type': 'WebPage', '@id': post.url },
    url: post.url,
    inLanguage: 'en-AU',
    keywords: post.tags.join(', '),
    isPartOf: { '@id': BLOG_URL + '#blog' },
  };
  if (image) article.image = [image];

  const tags = post.tags.map((t) => `<span class="bl-tag">${esc(t)}</span>`).join('');
  const cover = post.coverImg
    ? `<div class="bp-cover">${imgTag(post.coverImg, post.coverAlt, { sizes: '(max-width: 760px) 100vw, 716px', eager: true })}</div>`
    : '';

  const content = `<article class="bp"><div class="wrap">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><a href="/blog">Blog</a><span aria-hidden="true">/</span><span aria-current="page">${esc(post.title)}</span></nav>
  <header>
    <h1>${esc(post.title)}</h1>
    <p class="bp-desc">${esc(post.description)}</p>
    <div class="bp-meta"><span>By <b>${esc(post.author)}</b></span><time datetime="${post.date}">${displayDate(post.date)}</time>${
    post.updated ? `<span>Updated <time datetime="${post.updated}">${displayDate(post.updated)}</time></span>` : ''
  }<span>${post.minutes} min read</span></div>
    ${tags ? `<div class="bl-tags">${tags}</div>` : ''}
  </header>
  ${cover}
  <div class="prose">
${bodyHtml}
  </div>
  <div class="bp-foot"><a class="inl" href="/blog">← All posts</a><a class="inl" href="/blog/rss.xml">RSS feed</a></div>
</div></article>
<section id="cta">
  <div class="wrap">
    <h2>Want help with this for your business?</h2>
    <p class="lead">Book a free discovery call and we'll talk through what would make the biggest difference.</p>
    <div class="cta-row"><a class="btn btn-p" href="/book" target="_blank" rel="noopener">Book a free call</a></div>
  </div>
</section>`;

  return fillTemplate(template, {
    TITLE: esc(pageTitle),
    DESCRIPTION: esc(post.description),
    CANONICAL: post.url,
    HEAD_META: socialMeta({
      type: 'article',
      title: pageTitle,
      description: post.description,
      url: post.url,
      image,
      imageAlt,
      extra: articleMeta,
    }),
    BUSINESS_JSONLD: businessLd,
    JSONLD: [
      ldScript(article),
      ldScript(breadcrumbs([
        { name: 'Home', url: SITE + '/' },
        { name: 'Blog', url: BLOG_URL },
        { name: post.title, url: post.url },
      ])),
    ].join('\n'),
    CONTENT: content,
  });
}

function rssXml(posts) {
  const cdata = (s) => '<![CDATA[' + String(s).replace(/]]>/g, ']]]]><![CDATA[>') + ']]>';
  const items = posts
    .map(
      (p) => `  <item>
    <title>${esc(p.title)}</title>
    <link>${p.url}</link>
    <guid isPermaLink="true">${p.url}</guid>
    <pubDate>${rfc822(p.date)}</pubDate>
    <dc:creator>${esc(p.author)}</dc:creator>
${p.tags.map((t) => `    <category>${esc(t)}</category>`).join('\n')}
    <description>${cdata(p.description)}</description>${
        p.coverImg ? `\n    <enclosure url="${p.coverImg.ogUrl}" type="image/jpeg" length="${p.coverImg.ogBytes}"/>` : ''
      }
  </item>`
    )
    .join('\n');
  const lastBuild = posts.length ? rfc822(posts[0].updated || posts[0].date) : new Date().toUTCString();
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
<channel>
  <title>Xylora Digital Blog</title>
  <link>${BLOG_URL}</link>
  <description>${esc(BLOG_DESC)}</description>
  <language>en-au</language>
  <lastBuildDate>${lastBuild}</lastBuildDate>
  <atom:link href="${BLOG_URL}/rss.xml" rel="self" type="application/rss+xml"/>
${items}
</channel>
</rss>
`;
}

// ---------- main ----------

async function main() {
  const template = addPageTop(inlineHomeTheme(fs.readFileSync(TEMPLATE_PATH, 'utf8')));
  const indexHtml = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
  const bizMatch = indexHtml.match(/<script type="application\/ld\+json" id="xylora-business-data">[\s\S]*?<\/script>/);
  if (!bizMatch) fail('could not find the xylora-business-data JSON-LD in index.html');
  const businessLd = bizMatch[0];

  // Start clean so a deleted post (e.g. the test post) doesn't leave a stale page behind.
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(IMG_OUT_DIR, { recursive: true });

  const posts = await loadPosts();

  for (const post of posts) {
    post.minutes = readingMinutes(post.markdown);
    if (post.cover) {
      post.coverImg = await processImage(path.join(CONTENT_DIR, post.cover), `${post.slug}-cover`, { og: true });
      post.coverImg.ogBytes = fs.statSync(path.join(IMG_OUT_DIR, `${post.slug}-cover-og.jpg`)).size;
    }
    const body = await renderBody(post);
    const dir = path.join(OUT_DIR, post.slug);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), postPageHtml(template, post, body, businessLd));
    console.log(`  /blog/${post.slug.padEnd(40)} <- content/blog/${post.file}`);
  }

  fs.writeFileSync(path.join(OUT_DIR, 'index.html'), listPageHtml(template, posts, businessLd));
  fs.writeFileSync(path.join(OUT_DIR, 'rss.xml'), rssXml(posts));

  // sitemap.xml
  const sitemapEntries = [
    `<url><loc>${BLOG_URL}</loc>${posts.length ? `<lastmod>${posts[0].updated || posts[0].date}</lastmod>` : ''}</url>`,
    ...posts.map((p) => `<url><loc>${p.url}</loc><lastmod>${p.updated || p.date}</lastmod></url>`),
  ].join('\n');
  const sitemap = fs.readFileSync(SITEMAP_PATH, 'utf8');
  fs.writeFileSync(
    SITEMAP_PATH,
    replaceBetweenMarkers(sitemap, '<!-- blog:start -->', '<!-- blog:end -->', sitemapEntries, '</urlset>', 'sitemap.xml')
  );

  // llms.txt
  const recent = posts.slice(0, LLMS_RECENT_COUNT);
  const llmsBody =
    `## Recent posts\n` +
    (recent.length
      ? recent.map((p) => `- [${p.title}](${p.url}) (${p.date}): ${p.description}`).join('\n')
      : '- No posts yet.') +
    `\n\nAll posts: ${BLOG_URL}\nRSS feed: ${BLOG_URL}/rss.xml`;
  const llms = fs.readFileSync(LLMS_PATH, 'utf8');
  fs.writeFileSync(LLMS_PATH, replaceBetweenMarkers(llms, '<!-- blog:start -->', '<!-- blog:end -->', llmsBody, null, 'llms.txt'));

  console.log(`\nbuild-blog: wrote ${posts.length} post page(s), /blog, /blog/rss.xml, and updated sitemap.xml + llms.txt.`);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});

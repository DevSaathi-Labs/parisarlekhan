import fs from 'node:fs';
import path from 'node:path';
import { SITE_URL } from '../src/lib/seo.js';

const OUT_DIR = path.resolve('out');
const BASE_URL = SITE_URL;
const UNDER_DEV_SLUGS = new Set(['word-to-pdf', 'powerpoint-to-pdf', 'excel-to-pdf', 'protect-pdf']);

function walkHtml(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walkHtml(full));
    else if (entry.name.endsWith('.html')) results.push(full);
  }
  return results;
}

function getAttr(html, regex) {
  const m = html.match(regex);
  return m ? m[1].replace(/&amp;/g, '&').trim() : null;
}

function validate() {
  const errors = [];

  // 1. robots.txt
  const robotsPath = path.join(OUT_DIR, 'robots.txt');
  if (!fs.existsSync(robotsPath)) {
    errors.push('Missing out/robots.txt');
  } else {
    const robots = fs.readFileSync(robotsPath, 'utf8');
    if (!/Allow:\s*\//i.test(robots)) errors.push('robots.txt missing Allow: /');
    if (!robots.includes(`${BASE_URL}/sitemap.xml`)) {
      errors.push(`robots.txt missing Sitemap: ${BASE_URL}/sitemap.xml`);
    }
  }

  // 2. sitemap.xml
  const sitemapPath = path.join(OUT_DIR, 'sitemap.xml');
  let sitemap = '';
  if (!fs.existsSync(sitemapPath)) {
    errors.push('Missing out/sitemap.xml');
  } else {
    sitemap = fs.readFileSync(sitemapPath, 'utf8');
    for (const slug of UNDER_DEV_SLUGS) {
      if (sitemap.includes(`/tools/${slug}`)) {
        errors.push(`sitemap.xml must exclude under-development tool: /tools/${slug}`);
      }
    }
    if (!sitemap.includes('<lastmod>')) {
      errors.push('sitemap.xml missing <lastmod>');
    }
  }

  // 3. Validate all HTML pages
  const htmlFiles = walkHtml(OUT_DIR);
  const seenTitles = new Map();
  const seenDescs = new Map();
  let checkedIndexable = 0;

  for (const filePath of htmlFiles) {
    const rel = path.relative(OUT_DIR, filePath).replace(/\\/g, '/');
    if (rel === '404.html' || rel === '_not-found.html') continue;

    const html = fs.readFileSync(filePath, 'utf8');
    const isUnderDev =
      (rel.startsWith('tools/') && UNDER_DEV_SLUGS.has(rel.replace(/^tools\/|\.html$/g, ''))) ||
      rel.startsWith('admin/') ||
      rel === 'offers/detail.html' ||
      rel === 'offers/report.html';

    const lang = getAttr(html, /<html[^>]*\slang="([^"]*)"/i);
    if (lang !== 'en') errors.push(`${rel}: expected <html lang="en">, got "${lang}"`);

    const viewport = getAttr(html, /<meta\s+name="viewport"\s+content="([^"]*)"/i);
    if (!viewport) errors.push(`${rel}: missing viewport meta`);

    const h1Count = (html.match(/<h1\b[^>]*>/gi) || []).length;
    if (h1Count !== 1) errors.push(`${rel}: expected 1 <h1>, got ${h1Count}`);

    const headings = [...html.matchAll(/<(h[1-6])\b/gi)].map((m) => Number(m[1][1]));
    for (let i = 1; i < headings.length; i++) {
      if (headings[i] - headings[i - 1] > 1) {
        errors.push(`${rel}: heading order skip h${headings[i - 1]} -> h${headings[i]}`);
        break;
      }
    }

    const robotsMeta = getAttr(html, /<meta\s+name="robots"\s+content="([^"]*)"/i);
    if (isUnderDev) {
      if (!robotsMeta || !robotsMeta.includes('noindex')) {
        errors.push(`${rel}: under-development page must have noindex robots meta`);
      }
      continue;
    }

    checkedIndexable++;
    if (robotsMeta && robotsMeta.includes('noindex')) {
      errors.push(`${rel}: indexable page unexpectedly has noindex`);
    }

    const expectedRoute = rel === 'index.html' ? '' : `/${rel.replace(/\.html$/, '')}`;
    const expectedUrl = `${BASE_URL}${expectedRoute}`;

    const title = getAttr(html, /<title[^>]*>([\s\S]*?)<\/title>/i);
    if (!title) {
      errors.push(`${rel}: missing <title>`);
    } else {
      if (title.length > 68) errors.push(`${rel}: <title> too long (${title.length} > 68): "${title}"`);
      if (seenTitles.has(title)) errors.push(`${rel}: duplicate <title> with ${seenTitles.get(title)}: "${title}"`);
      seenTitles.set(title, rel);
    }

    const desc = getAttr(html, /<meta\s+name="description"\s+content="([^"]*)"/i);
    if (!desc) {
      errors.push(`${rel}: missing meta description`);
    } else {
      if (desc.length < 80 || desc.length > 165) {
        errors.push(`${rel}: meta description length ${desc.length} outside 80-165 chars`);
      }
      if (seenDescs.has(desc)) errors.push(`${rel}: duplicate meta description with ${seenDescs.get(desc)}`);
      seenDescs.set(desc, rel);
    }

    const canonical = getAttr(html, /<link\s+rel="canonical"\s+href="([^"]*)"/i);
    if (canonical !== expectedUrl) errors.push(`${rel}: canonical "${canonical}" !== "${expectedUrl}"`);

    const ogUrl = getAttr(html, /<meta\s+property="og:url"\s+content="([^"]*)"/i);
    if (ogUrl !== expectedUrl) errors.push(`${rel}: og:url "${ogUrl}" !== "${expectedUrl}"`);

    const ogSite = getAttr(html, /<meta\s+property="og:site_name"\s+content="([^"]*)"/i);
    if (ogSite !== 'DevSaathi Labs') errors.push(`${rel}: og:site_name "${ogSite}" !== "DevSaathi Labs"`);

    const ogImage = getAttr(html, /<meta\s+property="og:image"\s+content="([^"]*)"/i);
    if (ogImage !== `${BASE_URL}/og-image.jpg`) errors.push(`${rel}: og:image "${ogImage}" !== "${BASE_URL}/og-image.jpg"`);

    const ogType = getAttr(html, /<meta\s+property="og:type"\s+content="([^"]*)"/i);
    const ogLocale = getAttr(html, /<meta\s+property="og:locale"\s+content="([^"]*)"/i);
    const ogTitle = getAttr(html, /<meta\s+property="og:title"\s+content="([^"]*)"/i);
    const ogDesc = getAttr(html, /<meta\s+property="og:description"\s+content="([^"]*)"/i);
    if (!ogType || !ogLocale || !ogTitle || !ogDesc) errors.push(`${rel}: missing required og:* tag`);

    const twCard = getAttr(html, /<meta\s+name="twitter:card"\s+content="([^"]*)"/i);
    const twTitle = getAttr(html, /<meta\s+name="twitter:title"\s+content="([^"]*)"/i);
    const twDesc = getAttr(html, /<meta\s+name="twitter:description"\s+content="([^"]*)"/i);
    const twImage = getAttr(html, /<meta\s+name="twitter:image"\s+content="([^"]*)"/i);
    if (twCard !== 'summary_large_image' || !twTitle || !twDesc || !twImage) {
      errors.push(`${rel}: incomplete twitter:card=summary_large_image metadata`);
    }

    // JSON-LD check for /, live /tools/*, /smart-assignment, /vidcompressor*, and /offers*
    const jsonLdMatches = [...html.matchAll(/<script\s+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
    if (
      rel === 'index.html' ||
      rel.startsWith('tools/') ||
      rel === 'smart-assignment.html' ||
      rel === 'vidcompressor.html' ||
      rel === 'vidcompressor/privacy.html' ||
      rel === 'offers.html' ||
      rel === 'offers/all.html' ||
      rel === 'offers/category.html'
    ) {
      if (jsonLdMatches.length === 0) {
        errors.push(`${rel}: missing JSON-LD structured data`);
      } else {
        for (const m of jsonLdMatches) {
          try {
            JSON.parse(m[1]);
          } catch {
            errors.push(`${rel}: invalid JSON-LD`);
          }
        }
      }
    }

    if (sitemap && !sitemap.includes(`<loc>${expectedUrl}</loc>`)) {
      errors.push(`${rel}: missing from sitemap.xml (${expectedUrl})`);
    }
  }

  if (errors.length > 0) {
    console.error(`[seo:check] FAILED with ${errors.length} error(s):`);
    for (const err of errors) console.error(' -', err);
    process.exit(1);
  }

  console.log(`[seo:check] PASSED: ${checkedIndexable} indexable pages + ${UNDER_DEV_SLUGS.size} noindex pages validated.`);
}

validate();

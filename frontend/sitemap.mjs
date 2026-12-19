import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { setTimeout as wait } from 'node:timers/promises';

const origin = 'https://f-n.fun/';
const ns = 'http://www.sitemaps.org/schemas/sitemap/0.9';
const xhtml = 'http://www.w3.org/1999/xhtml';
const names = ['sitemap-pages.xml', 'sitemap-products-ua.xml', 'sitemap-products-en.xml'];
const dir = new URL(process.argv.includes('--public') ? './public/' : './dist/frontend/browser/', import.meta.url);
const limit = 50 * 1024 * 1024;
const parse = xml => new JSDOM(xml, { contentType: 'application/xml' }).window.document;
const file = name => new URL(name, dir);

function group(loc) {
  assert.match(loc, /^https:\/\/f-n\.fun\/(ua|en)(?:\/(?:about|contacts|payment-delivery|(?:news|catalog)(?:\/[^/?#\s]+)?))?$/);
  assert.equal(new URL(loc).href, loc);
  return loc.includes('/catalog/') ? (loc.startsWith(origin + 'ua/') ? 1 : 2) : 0;
}

function validDate(value) {
  const time = Date.parse(value);
  return /^\d{4}-\d\d-\d\d$/.test(value) && time <= Date.now() &&
    new Date(time).toISOString().slice(0, 10) === value;
}

function generate(xml) {
  const source = parse(xml);
  assert.equal(source.documentElement.localName, 'urlset');
  const groups = names.map(() => new Map());
  for (const entry of source.documentElement.children) {
    const loc = entry.querySelector('loc')?.textContent;
    const target = groups[group(loc)];
    const date = entry.querySelector('lastmod')?.textContent;
    target.set(loc, validDate(date) ? date : null);
  }
  const outputs = new Map();
  for (const [i, entries] of [...groups, new Map(names.map(name => [origin + name, null]))].entries()) {
    assert(entries.size && entries.size <= 50000, 'Empty or oversized sitemap ' + i);
    const index = i === names.length;
    const root = index ? 'sitemapindex' : 'urlset';
    const doc = parse('<' + root + ' xmlns="' + ns + '"/>');
    if (!index) doc.documentElement.setAttributeNS('http://www.w3.org/2000/xmlns/', 'xmlns:xhtml', xhtml);
    for (const [loc, date] of entries) {
      const item = doc.createElementNS(ns, index ? 'sitemap' : 'url');
      for (const [key, value] of Object.entries({ loc, lastmod: date })) {
        if (!value) continue;
        const field = doc.createElementNS(ns, key);
        field.textContent = value;
        item.append(field);
      }
      if (!index) {
        const suffix = loc.slice(origin.length + 2);
        for (const [lang, locale] of [['uk', 'ua'], ['en', 'en'], ['x-default', 'ua']]) {
          const href = origin + locale + suffix;
          assert(groups[group(href)].has(href), 'Missing alternate ' + href);
          const link = doc.createElementNS(xhtml, 'xhtml:link');
          link.setAttribute('rel', 'alternate');
          link.setAttribute('hreflang', lang);
          link.setAttribute('href', href);
          item.append(link);
        }
      }
      doc.documentElement.append('\n  ', item);
    }
    doc.documentElement.append('\n');
    const body = '<?xml version="1.0" encoding="UTF-8"?>\n' + doc.documentElement.outerHTML + '\n';
    assert(Buffer.byteLength(body) <= limit);
    outputs.set(names[i] ?? 'sitemap-index.xml', body);
  }
  outputs.set('sitemap.xml', outputs.get('sitemap-index.xml'));
  for (const [name, body] of outputs) writeFileSync(file(name), body);
}

async function fetchSitemap() {
  const url = 'https://faino-naturalno-production.up.railway.app/sitemap.xml';
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(20000), redirect: 'error',
      });
      if (response.status === 200) return await response.text();
      await response.body?.cancel();
      const error = new Error(`HTTP ${response.status}`);
      if (response.status !== 429 && response.status < 500) throw error;
      error.retryable = true;
      throw error;
    } catch (error) {
      if (!error.retryable && error.name !== 'TimeoutError' && !(error instanceof TypeError)) throw error;
      console.warn(`[sitemap] ${url} attempt ${attempt}/3: ${error.message}`);
      if (attempt < 3) await wait(1000 * attempt);
      else if (process.argv.includes('--public')) throw error;
    }
  }
}

if (!process.argv.includes('--check')) {
  const xml = await fetchSitemap();
  // Angular copies the tracked public XML files into dist before this script runs.
  // Keep validation below mandatory for both fresh and bundled sitemaps.
  if (xml === undefined) console.warn('[sitemap] Railway unavailable. Validating bundled public sitemaps.');
  else generate(xml);
}

const seen = new Set();
for (const [i, name] of [...names, 'sitemap-index.xml', 'sitemap.xml'].entries()) {
  const bytes = readFileSync(file(name));
  assert(bytes.length <= limit && bytes[0] === 60, name);
  const root = parse(new TextDecoder('utf8', { fatal: true }).decode(bytes)).documentElement;
  const index = i >= names.length;
  assert.equal(root.namespaceURI, ns);
  assert.equal(root.localName, index ? 'sitemapindex' : 'urlset');
  assert(root.children.length && root.children.length <= 50000, name);
  const links = Array.from(root.children, item => {
    assert.equal(item.localName, index ? 'sitemap' : 'url');
    assert.equal(item.namespaceURI, ns);
    const fields = item.getElementsByTagNameNS(ns, 'loc');
    assert.equal(fields.length, 1);
    const loc = fields[0].textContent;
    for (const date of item.querySelectorAll('lastmod')) assert(validDate(date.textContent), loc);
    if (!index) {
      assert.equal(group(loc), i);
      assert(!seen.has(loc), loc);
      seen.add(loc);
    }
    return loc;
  });
  if (index) assert.deepEqual(links, names.map(child => origin + child));
  console.log(name, links.length);
}
assert(readFileSync(file('sitemap.xml')).equals(readFileSync(file('sitemap-index.xml'))));

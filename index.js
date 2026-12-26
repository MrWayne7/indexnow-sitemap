'use strict';
const { gunzipSync } = require('node:zlib');

const ENDPOINT = 'https://api.indexnow.org/indexnow';
const BATCH = 10000;
const KEY = /^[A-Za-z0-9-]{8,128}$/;
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

const decode = (s) => s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(amp|lt|gt|quot|apos));/gi, (_, hex, dec, name) =>
  name ? ENTITIES[name.toLowerCase()] : String.fromCodePoint(hex ? parseInt(hex, 16) : Number(dec)));

function tag(block, name) {
  const m = block.match(new RegExp(`<(?:\\w+:)?${name}\\b[^>]*>\\s*(?:<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>|([\\s\\S]*?))\\s*</(?:\\w+:)?${name}>`, 'i'));
  if (!m) return '';
  return m[1] !== undefined ? m[1].trim() : decode(m[2].trim());
}

function parseSitemap(xml) {
  const clean = xml.replace(/<!--[\s\S]*?-->/g, '');
  const blocks = (name) => clean.match(new RegExp(`<(?:\\w+:)?${name}(?:\\s[^>]*)?>[\\s\\S]*?</(?:\\w+:)?${name}>`, 'gi')) || [];
  return {
    sitemaps: blocks('sitemap').map((b) => tag(b, 'loc')).filter(Boolean),
    urls: blocks('url').map((b) => ({ loc: tag(b, 'loc'), lastmod: tag(b, 'lastmod') })).filter((u) => u.loc),
  };
}

async function get(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'indexnow-sitemap' }, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  const body = Buffer.from(await res.arrayBuffer());
  return (body[0] === 0x1f && body[1] === 0x8b ? gunzipSync(body) : body).toString('utf8');
}

async function readSitemap(url, host, seen = new Set()) {
  if (seen.has(url)) return [];
  if (seen.size >= 1000) throw new Error('More than 1000 sitemaps found');
  seen.add(url);
  const { sitemaps, urls } = parseSitemap(await get(url));
  const all = [...urls];
  for (const child of sitemaps) {
    const next = new URL(child, url);
    if (next.host === host) all.push(...await readSitemap(next.href, host, seen));
  }
  return all;
}

async function run({ site, key, sitemap, days, dryRun = false, endpoint = ENDPOINT }) {
  if (!site) throw new Error('Missing the site URL');
  const base = new URL(/^https?:\/\//i.test(site) ? site : `https://${site}`);
  if (!dryRun && !KEY.test(key || '')) throw new Error('The key must have 8 to 128 letters, numbers or hyphens');
  const window = days === undefined || days === '' ? null : Number(days);
  if (window !== null && !(window > 0)) throw new Error('days must be a number above 0');

  const found = await readSitemap(new URL(sitemap || '/sitemap.xml', base.origin).href, base.host);
  const since = window === null ? null : Date.now() - window * 864e5;
  const urls = [...new Set(found
    .filter((u) => since === null || Date.parse(u.lastmod) >= since)
    .map((u) => { try { return new URL(u.loc); } catch { return null; } })
    .filter((u) => u && u.host === base.host)
    .map((u) => u.href))];
  if (dryRun || !urls.length) return { urls, sent: 0 };

  const keyLocation = `${base.origin}/${key}.txt`;
  const published = (await get(keyLocation)).replace(/^\uFEFF/, '').trim();
  if (published !== key) throw new Error(`${keyLocation} does not contain the key`);

  let sent = 0;
  for (let i = 0; i < urls.length; i += BATCH) {
    const urlList = urls.slice(i, i + BATCH);
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: base.host, key, keyLocation, urlList }),
      signal: AbortSignal.timeout(30000),
    });
    if (res.status !== 200 && res.status !== 202) throw new Error(`IndexNow answered ${res.status} after ${sent} URLs`);
    sent += urlList.length;
  }
  return { urls, sent };
}

module.exports = { run, parseSitemap };

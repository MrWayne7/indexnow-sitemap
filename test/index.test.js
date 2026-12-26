const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { gzipSync } = require('node:zlib');
const { run, parseSitemap } = require('../index.js');

const key = 'abcdef1234567890';
async function server(t, options = {}) {
  const posts = [];
  const s = http.createServer((req, res) => {
    const base = `http://${req.headers.host}`;
    if (req.method === 'POST') {
      let body = '';
      req.on('data', (d) => { body += d; }).on('end', () => { posts.push(JSON.parse(body)); res.writeHead(options.status || 202).end(); });
      return;
    }
    const today = new Date().toISOString();
    const pages = {
      '/sitemap.xml': `<sitemapindex><sitemap><loc>${base}/a.xml</loc></sitemap><sitemap><loc>${base}/b.xml.gz</loc></sitemap><sitemap><loc>${base}/sitemap.xml</loc></sitemap></sitemapindex>`,
      '/a.xml': `<urlset><url><loc>${base}/</loc><lastmod>${today}</lastmod></url><url><loc>${base}/?a=1&amp;b=2</loc></url><url><loc>https://other.example/</loc></url></urlset>`,
      '/b.xml.gz': gzipSync(`<urlset><url><loc>${base}/</loc></url><url><loc>${base}/old</loc><lastmod>2020-01-01</lastmod></url></urlset>`),
      [`/${key}.txt`]: options.badKey ? 'nope' : `${key}\n`,
    };
    if (pages[req.url]) res.end(pages[req.url]); else res.writeHead(404).end();
  });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  t.after(() => s.close());
  const site = `http://127.0.0.1:${s.address().port}`;
  return { site, posts, endpoint: `${site}/indexnow` };
}

test('follows a sitemap index, reads gzip, removes duplicates and other hosts', async (t) => {
  const { site, posts, endpoint } = await server(t);
  const { sent } = await run({ site, key, endpoint });
  assert.equal(sent, 3);
  assert.deepEqual(posts[0].urlList, [`${site}/`, `${site}/?a=1&b=2`, `${site}/old`]);
  assert.equal(posts[0].keyLocation, `${site}/${key}.txt`);
});

test('days keeps recent pages only', async (t) => {
  const { site, endpoint } = await server(t);
  assert.deepEqual((await run({ site, key, endpoint, days: 7 })).urls, [`${site}/`]);
});

test('dry run sends nothing and needs no key', async (t) => {
  const { site, posts, endpoint } = await server(t);
  assert.equal((await run({ site, endpoint, dryRun: true })).urls.length, 3);
  assert.equal(posts.length, 0);
});

test('stops if the key file is wrong', async (t) => {
  const { site, posts, endpoint } = await server(t, { badKey: true });
  await assert.rejects(run({ site, key, endpoint }), /does not contain the key/);
  assert.equal(posts.length, 0);
});

test('reports a rejection, a missing sitemap and bad options', async (t) => {
  const { site, endpoint } = await server(t, { status: 403 });
  await assert.rejects(run({ site, key, endpoint }), /answered 403/);
  await assert.rejects(run({ site, key, endpoint, sitemap: '/none.xml' }), /answered 404/);
  await assert.rejects(run({ site, key: 'x', endpoint }), /The key must/);
  await assert.rejects(run({ site, key, endpoint, days: 'abc' }), /days must/);
});

test('ignores comments and image tags, reads CDATA', () => {
  const { urls } = parseSitemap('<urlset><!-- <url><loc>no</loc></url> --><url><loc><![CDATA[https://a.co/?x=1&y=2]]></loc><image:image><image:loc>https://a.co/i.jpg</image:loc></image:image></url></urlset>');
  assert.deepEqual(urls.map((u) => u.loc), ['https://a.co/?x=1&y=2']);
});

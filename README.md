# indexnow-sitemap

Tell search engines that your pages changed, straight from your sitemap. It uses [IndexNow](https://www.indexnow.org), which Bing, Yandex and others support. Google does not use IndexNow.

No dependencies. Needs Node 18.3 or newer.

[Leer en español](README.es.md)

## Start

1. Create a key in your site's public folder:

```sh
npx github:MrWayne7/indexnow-sitemap init public
```

2. Deploy, so that `https://your-site.com/<key>.txt` is online.

3. Check the list, then send it:

```sh
npx github:MrWayne7/indexnow-sitemap https://your-site.com --dry-run
npx github:MrWayne7/indexnow-sitemap https://your-site.com --key <key>
```

## Options

| Option | What it does |
|---|---|
| `--key` | Your key. The `INDEXNOW_KEY` variable also works |
| `--sitemap` | Sitemap path or URL. Default: `/sitemap.xml` |
| `--days` | Only pages whose `lastmod` is in the last n days. Pages without `lastmod` are skipped |
| `--dry-run` | Lists the URLs and sends nothing |

It follows sitemap indexes, reads `.gz` sitemaps, removes duplicates, skips other hosts and checks your key file before sending.

## GitHub Action

```yaml
- uses: MrWayne7/indexnow-sitemap@v1
  with:
    site: https://your-site.com
    key: ${{ secrets.INDEXNOW_KEY }}
    days: 2
```

Run it after your deploy step. A notice does not guarantee that a page will be indexed.

MIT license.

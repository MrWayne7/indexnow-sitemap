#!/usr/bin/env node
'use strict';
const { parseArgs } = require('node:util');
const { randomBytes } = require('node:crypto');
const { writeFileSync, mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { run } = require('./index.js');

const HELP = `Usage
  indexnow-sitemap init [folder]        create a key file in your public folder
  indexnow-sitemap <site> --key <key>   send the sitemap's URLs to IndexNow

Options
  --key <key>        your key (or the INDEXNOW_KEY variable)
  --sitemap <path>   default: /sitemap.xml
  --days <n>         only URLs whose lastmod is in the last n days
  --dry-run          list the URLs and send nothing
  --help`;

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      key: { type: 'string' }, sitemap: { type: 'string' }, days: { type: 'string' },
      'dry-run': { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help || !positionals.length) return console.log(HELP);

  if (positionals[0] === 'init') {
    const folder = positionals[1] || '.';
    const key = randomBytes(16).toString('hex');
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, `${key}.txt`), key, { flag: 'wx' });
    return console.log(`Created ${join(folder, `${key}.txt`)}\nDeploy it, then run: indexnow-sitemap <site> --key ${key}`);
  }

  const dryRun = Boolean(values['dry-run']);
  const { urls, sent } = await run({
    site: positionals[0], key: values.key || process.env.INDEXNOW_KEY, sitemap: values.sitemap || undefined, days: values.days, dryRun,
  });
  if (dryRun) { urls.forEach((u) => console.log(u)); return console.log(`${urls.length} URLs found. Nothing was sent.`); }
  console.log(sent ? `${sent} URLs sent to IndexNow.` : 'No matching URLs. Nothing was sent.');
}

main().catch((e) => { console.error(`Error: ${e.message}`); process.exitCode = 1; });

// Checks that every outbound link in the site still resolves.
//
// Deliberately not part of `npm test`. Every link here is to a third party
// that can rate-limit, block a datacentre IP, or simply be down for a minute,
// and a build that fails for those reasons trains people to ignore it. This
// runs on a schedule instead, where a failure is a notification rather than a
// blocked merge.
//
// The link that matters most is the one a prospective player uses: the
// Global Pickleball Network registration. The WhatsApp invite is not here on
// purpose. The site links to /join, which the join-gate Cloudflare Worker in
// worker/ serves, and the invite lives only in that Worker's secrets, so a
// revoked invite is something to check in the Cloudflare dashboard.

import fs from 'node:fs';
import path from 'node:path';

// Scans dist/, not the source. The header lives in a Handlebars partial now,
// so the source index.html contains {{> header}} and none of the nav links.
// Checking source silently stopped covering the FAQ link, and the total still
// read as three because the new canonical URL took its place.
const rootDir = path.resolve(import.meta.dirname, '..');
const distDir = path.join(rootDir, 'dist');
// members/index.html and code-of-conduct/index.html carry no third-party links
// today, so they do not move the count below. They are listed so that one added
// later is checked without anyone having to remember this file exists.
const PAGES = [
  'index.html',
  'faq/index.html',
  'subs/index.html',
  'members/index.html',
  'code-of-conduct/index.html',
  'summer2026/index.html',
  'fall2026/index.html',
  '404.html',
];
const TIMEOUT_MS = 20000;

// Some hosts serve a bot wall to anything that does not look like a browser.
const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
};

if (!fs.existsSync(distDir)) {
  console.error('dist/ does not exist. Run `npm run build` first.');
  process.exit(1);
}

// Our own origin is skipped. Canonical tags and absolute internal links point
// at pages that may not be deployed yet, so a new page would always fail here
// until it ships. That those files exist is already asserted by
// scripts/smoke-build.js against dist/. This checker is for the third parties
// that rotate and expire underneath us.
const OWN_ORIGIN = 'https://www.gatewaysmash.com';

const links = new Map();
for (const page of PAGES) {
  const html = fs.readFileSync(path.join(distDir, page), 'utf8');
  for (const match of html.matchAll(/\bhref=["'](https?:\/\/[^"']+)["']/g)) {
    if (match[1].startsWith(OWN_ORIGIN)) {
      continue;
    }
    if (!links.has(match[1])) {
      links.set(match[1], page);
    }
  }
}

// A refactor that moves links out of the scanned files should fail loudly
// rather than quietly check fewer of them. Keep this equal to the real count,
// not below it. It sat at 4 while dist/ carried 6, because #19 added the subs
// page's two links without moving it, and a floor with slack in it cannot do
// the job this comment describes: both DUPR links could have gone and this
// would still have passed. Removing a link on purpose means editing this line,
// which is the point. It went from 7 to 6 when the WhatsApp invite moved
// behind /join.
const MINIMUM_EXPECTED = 6;
if (links.size < MINIMUM_EXPECTED) {
  console.error(
    'Only found ' + links.size + ' outbound links, expected at least ' +
      MINIMUM_EXPECTED + '. Did some move out of dist/?'
  );
  process.exit(1);
}

async function attempt(url, method) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, {
      method,
      headers: HEADERS,
      redirect: 'follow',
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

const failures = [];

for (const [url, page] of links) {
  let status = null;
  let note = '';
  try {
    // HEAD first because it is cheap; plenty of hosts answer it with 405.
    let res = await attempt(url, 'HEAD');
    if (res.status === 405 || res.status === 501 || res.status === 403) {
      res = await attempt(url, 'GET');
      note = ' (via GET)';
    }
    status = res.status;
    if (!res.ok) {
      failures.push(url + ' -> HTTP ' + res.status + ' (in ' + page + ')');
    }
  } catch (error) {
    failures.push(url + ' -> ' + error.message + ' (in ' + page + ')');
  }
  console.log(
    (status && status < 400 ? 'ok  ' : 'FAIL') + ' ' + (status || 'ERR') + '  ' + url + note
  );
}

if (failures.length > 0) {
  console.error('\n' + failures.length + ' link(s) need attention:');
  failures.forEach((failure) => console.error('  ' + failure));
  process.exit(1);
}

console.log('\nAll ' + links.size + ' outbound links resolve.');

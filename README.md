# Gateway Smash Pickleball

Welcome to the Gateway Smash Pickleball club website! This is a grassroots, volunteer-run alternative to corporate pickleball leagues in St. Louis.

- **Live Site:** [https://www.gatewaysmash.com](https://www.gatewaysmash.com)

## Prerequisites

- Node.js 20.19 or newer, or 22.12 or newer. Vite 8 sets that floor. CI builds on Node 24.
- npm

## Getting Started

1. Install dependencies:
   ```bash
   npm ci
   ```
2. Start the local development server:
   ```bash
   npm start
   ```
3. Build the production site:
   ```bash
   npm run build
   ```
4. Run everything CI runs, which is lint plus a build plus the output checks:
   ```bash
   npm test
   ```
5. Serve the production build locally to check it before pushing:
   ```bash
   npm run preview
   ```

## Checks

`npm test` is the one to run before pushing. It is `npm run lint`, then
`npm run test:worker`, then `npm run smoke`, and it is exactly what CI runs.

| Command | What it does |
| --- | --- |
| `npm test` | Lint, then the Worker tests, then build and assert against `dist/` |
| `npm run lint` | ESLint over `js/`, `scripts/` and `worker/` |
| `npm run test:worker` | `node --test` over `worker/test/`, with no install in `worker/` |
| `npm run smoke` | Production build, then html-validate and `scripts/smoke-build.js` against `dist/` |
| `npm run check-links` | Fetches every outbound link on the site |

`scripts/smoke-build.js` uses no dependencies and asserts against the built output
rather than the source: content hashing, one script tag and one stylesheet on every
page, the manifest being installable with icons that exist and linked from every
page, every icon URL resolving, declared MIME types matching the files they point at,
no third-party subresources on any page, and the mobile nav actually opening. It
exists because a green build is not evidence the site works. The bug in issue #1
compiled cleanly and shipped a page that loaded `app.js` twice, and the checks
guarding against it read the homepage only until #61, #62 and #69 walked them out
across every page the build emits.

`npm run check-links` is **not** part of `npm test`. Every outbound link points at a
third party that can rate-limit or block a CI runner, and a pull request that goes
red for that reason teaches people to ignore red. It runs weekly instead, via
`.github/workflows/links.yml`, and can be triggered by hand from the Actions tab.

## Project Layout

- `index.html` - The main homepage and schedule
- `faq/` - The FAQ page, served at `/faq/`
- `subs/` - Substitute player page, served at `/subs/`
- `members/` - League member guide, served at `/members/`, linked from the footer, League Info and the FAQ
- `code-of-conduct/` - Conduct policy, served at `/code-of-conduct/`, linked from the footer
- `404.html` - Error page
- `css/` - Stylesheets. Enters the build via an import in `js/app.js`
- `js/` - JavaScript logic (mobile nav, outside-click, scroll-driven header shadow)
- `fonts/` - Self-hosted DM Sans and DM Serif Display woff2 plus their OFL licences, referenced by `@font-face` in `css/style.css`
- `partials/` - Shared header and footer, included with `{{> header}}`. Edit the nav and the footer links here, not in each page
- `public/` - Static files copied to `dist/` unchanged: `img/`, site icons, `robots.txt`, `site.webmanifest`
- `vite.config.js` - Build configuration

## Build

The site is built with [Vite](https://vite.dev). CSS and JS are minified and
content-hashed, so `dist/` contains names like `assets/main-tEWbBYpj.css`. The hash
changes when the file does, which is what stops browsers serving a stale stylesheet
after a deploy. Vite injects the hashed names into `index.html` at build time, so
neither the stylesheet link nor the script `src` should be hardcoded to a built path.

Files in `public/` bypass all of that and are copied to `dist/` byte for byte at the
same relative path.

Fonts are self-hosted rather than loaded from Google Fonts, so the page makes no
third-party requests at all. The `@font-face` rules at the top of `css/style.css`
use relative `url()` paths, which is what gets the woff2 files content-hashed along
with everything else. `npm run smoke` fails if a third-party subresource reappears.

## 🗓️ How to Update the League Schedule

Updating the schedule is the most common recurring maintenance task.
1. Open `index.html`.
2. Locate the league schedule section (starts around line 155 `<h2>League schedule</h2>`).
3. Update the `<tr>` rows within the `<tbody>` table with the new dates, times, and matchup details for the current season.

Each row carries `data-start`, `data-end` and `data-registration`. Those dates are
read by `js/app.js` and decide the row's status label, the callout above the table,
and the whole hero at the top of the page: the "Join" button names the next joinable
season, the line under it says which season is being played and when registration
opens, and a "Play as a sub" offer appears while a season is running that cannot be
joined yet. Editing a row changes what a visitor sees before scrolling, so keep the
`data-*` dates and the dates written in the cells in step. The rows do not need to be
in date order.

`npm test` checks the rows you write, in two groups.

The dates have to be dates. Every `data-*` value has to be a real calendar date
written as `yyyy-mm-dd`, the season has to start and end on a league night, its cells
have to show the dates its `data-*` attributes claim, and a bye has to fall on a
league night inside its own season. A row also has to play the number of weeks the
`Cost:` line in League Info sells, counted from its own dates: league nights between
`data-start` and `data-end`, minus any bye. So a season is made longer or shorter by
moving `data-end`, not by editing the copy, and if the league ever sells a different
season length, that is an edit to the `Cost:` line which every row then has to match.

The row also has to be the season it says it is, which is the half that catches a
copied row you forgot to finish updating. Registration has to open before the first
night and nearer to its own start than to any other row's. The season name has to
state a year its own dates fall in, no two rows may share a name, and no two seasons
may run at the same time.

A typo in one of those dates no longer reaches a visitor. `js/app.js` gives a row it
cannot read no status at all, rather than the wrong one, so the row appears exactly
as it does with JavaScript turned off and the hero goes on naming a season that is
really there.

This is not hypothetical. The Fall 2026 row shipped scheduling nine playing Sundays
against the eight-week season the site sells in eight places, and every check passed,
because until then nothing read the rows the page actually carries.

## Deployment

The production site is [https://www.gatewaysmash.com](https://www.gatewaysmash.com).

| Layer | Service |
| --- | --- |
| DNS and CDN | Cloudflare |
| Origin host | Render |
| Release trigger | Push to `main` |

Pushing to `main` is the release. Render rebuilds from the branch and publishes the
production build output from `dist/`, typically within seconds of the merge. There is no
manual deploy step and no deploy workflow in this repository. The apex domain and plain
HTTP both redirect to the canonical `https://www.gatewaysmash.com`.

The Render service settings and the Cloudflare DNS records live in those dashboards,
not in this repo. Moving the site to a different host means changing them there and
updating this section to match.

Because a push to `main` reaches production without review, the CI workflow in
`.github/workflows/ci.yml` runs `npm ci` and `npm test` on every pull request
targeting `main`. Keep it green before merging. The check reports its result but does
not block merges, since `main` has no branch protection rule requiring it.

## License & Contact

- **License:** MIT
- **Contact:** Join our WhatsApp group (link available on the website) for community chat and updates.

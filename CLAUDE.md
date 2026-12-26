# Gateway Smash Pickleball

This file provides architectural context for AI assistants working on this codebase. For human contributor setup, build commands, and general site overview, see the authoritative [README.md](README.md).

## Project Structure

- `index.html` - The main homepage containing the copy, schedule, and layout.
- `faq/index.html` - The FAQ, served at `/faq/`. A directory rather than `faq.html` so the clean URL works on any static host without a rewrite rule.
- `subs/index.html` - Substitute player page, served at `/subs/`.
- `members/index.html` - League member guide, served at `/members/`. Linked from the footer, League Info and the FAQ rather than the nav.
- `code-of-conduct/index.html` - Conduct policy, served at `/code-of-conduct/`. Linked from the footer rather than the nav.
- `404.html` - Error page for broken links.
- `css/style.css` - Custom styles and layout rules.
- `js/app.js` - Main JavaScript logic (removes the no-JS popover wiring from the header and writes the toggle's label and state, then implements mobile nav toggle, outside-click and Escape dismissal, `inert` sync and focus trap for the mobile drawer, scroll-driven header shadow, the date-derived league schedule status described under Pages, and the footer year). Also imports the stylesheet, which is how CSS enters the build.
- `fonts/` - Self-hosted DM Sans and DM Serif Display woff2, plus the OFL 1.1 licence text each family requires when redistributed. Not in `public/`, deliberately: the `@font-face` rules in `css/style.css` reference them with relative `url()` paths so Vite content-hashes them.
- `partials/` - Shared `header.html` and `footer.html`, pulled into pages with `{{> header}}` via vite-plugin-handlebars. `404.html` deliberately does not use them, which is why it carries no code of conduct link.
- `public/` - Copied to `dist/` verbatim by Vite. Holds `img/`, `favicon.ico`, `site.webmanifest`, and `robots.txt`. Anything here ships at the same path it has in `public/`.
- `public/summer2026/`, `public/fall2026/` - Unlisted end of season reports (each `index.html`, `report.css`, `report.js`), served at `/summer2026/` and `/fall2026/`. Generated files, not hand-edited; see "Season reports" under Pages. `public/season-reports/fonts/` holds their self-hosted fonts and OFL texts.
- `PRODUCT.md` - Product context (users, purpose, positioning, constraints) for the Impeccable design skill. Product truth only, no visual decisions.
- `DESIGN.md`, `.impeccable/` - The visual design system (tokens, components, rules) as documented from `css/style.css`, with `.impeccable/design.json` as its sidecar and `.impeccable/config.json` holding the design-hook setting. Derived from the code: when the stylesheet's tokens change, re-run `/impeccable document`.
- `LICENSE.txt` - Project license.
- `WORKLOG.md` - Per-issue history from #3 through #61, closed as of #76. Not a running record, and nothing asks anyone to add to it. See "The worklog is closed" below for where the history after #61 lives.
- `vite.config.js` - Build configuration. Declares `index.html`, `faq/index.html`, `subs/index.html`, `members/index.html`, `code-of-conduct/index.html` and `404.html` as entry points. A new page needs an entry here, a line in `public/sitemap.xml`, an entry in the `PAGES` array in `scripts/check-links.js`, and a link from somewhere: the nav in `partials/header.html` for a page people navigate to, the footer for one they do not. It does **not** need adding to the html-validate command or to the per-page smoke checks; both walk `dist/`.
- `scripts/smoke-build.js` - Dependency-free assertions against `dist/` after a build. Run via `npm run smoke`.
- `scripts/registration-calendar.js` - Builds `dist/calendar/registration-<date>.ics`, one per schedule row, called from a plugin in `vite.config.js`. See "The calendar links" below.
- `scripts/check-links.js` - Dependency-free outbound link check. Not part of `npm test`; see below.
- `eslint.config.js`, `.htmlvalidate.json` - Lint configuration. Run via `npm run lint`.
- `.github/workflows/ci.yml` - CI check. Runs `npm ci` and `npm test` on pull requests to `main` and on pushes to `main`. It does not deploy.
- `.github/workflows/links.yml` - Weekly outbound link check, kept out of CI on purpose.
- `worker/` - The `join-gate` Cloudflare Worker that serves `/join`. Not part of the Vite build and not published by Render, which serves `dist/`. Has its own `package.json` and lockfile, which pin wrangler to an exact version, and is deployed separately through their npm scripts; see `worker/README.md`. `src/index.js` is the deployed Worker, `src/dev.js` is the local-only entry `npm run dev` uses, and `test/` is run from the root by `npm test`.

## Build

Vite. One config, `vite.config.js`. The root `package.json` holds the site's
toolchain and nothing else.

wrangler is **not** a root devDependency and `worker/` is **not** an npm workspace:
either would put workerd and esbuild into every `npm ci` in CI and on Render, for a
tool neither uses, and a Cloudflare runtime's advisories into the site's audit. Root
`npm ci` installs no wrangler, and `npm test` must keep passing with
`worker/node_modules` absent. wrangler is called through npm scripts and never through
`npx`, because `npx` falls back to fetching the latest version when `node_modules` is
missing, which is the unpinned deploy the lockfile exists to prevent. A script stops
with "not found" instead, unless a global wrangler is on `PATH`, which would win.

Asset paths in `dist/` are content-hashed, so **never hardcode a built filename**.
`css/style.css` becomes something like `assets/main-tEWbBYpj.css` and the hash changes
whenever the file does. That is the point: it is what makes cache busting work. Anything
that needs the built name must read it out of `dist/index.html`, which is what
`scripts/smoke-build.js` does.

How each kind of asset reaches `dist/`:

| Source | Route | Result |
| --- | --- | --- |
| `css/style.css` | imported by `js/app.js` | hashed, minified, `<link>` injected by Vite |
| `js/app.js` | `<script type="module">` in `index.html` | hashed, minified, `src` rewritten in place |
| `fonts/*.woff2` | relative `url()` in `css/style.css` | hashed into `assets/`, `url()` rewritten |
| `partials/*.html` | `{{> name}}` in a page | inlined at build time |
| `public/**` | verbatim copy | same path, unchanged bytes |

The page makes **no third-party requests**. Fonts were on `fonts.googleapis.com`,
which meant a render-blocking stylesheet on another origin before the font URLs were
even known. `npm run smoke` fails if any third-party subresource reappears.

`index.html` deliberately has **no** hardcoded stylesheet link. Adding one back would
ship the unhashed, unminified copy alongside the hashed one.

## Checks

`npm test` is `npm run lint`, then `npm run test:worker`, then `npm run smoke`, and is
what CI runs.

Assert against **built output**, not source. A green build is not evidence the site
works: issue #1 compiled cleanly and shipped a page that loaded `app.js` twice. When
adding a check, add it to `scripts/smoke-build.js`, which stays dependency-free, and
**negative-test it** by breaking the thing it guards. A check that cannot fail is
worse than no check, because it reads as coverage.

Prefer `scripts/smoke-build.js` over reaching for a new linter. html-validate is
there for structural HTML errors, but it does not know that a `type="image/svg+xml"`
on a `.png` is wrong, because that markup is structurally valid. Semantic checks like
that belong in the smoke script.

**Read attribute values with `metaContent()`, never with a `[^"']*` class.** That
class excludes both quote characters, so it stops dead at the first apostrophe inside
a double-quoted value. #54 put "St. Louis'" into the three description tags and the
description-agreement check silently became a comparison of their first 33
characters: all three truncated to the same prefix, so the tags could have said three
different things and it would still have passed. The helper captures the opening
delimiter and matches to its next occurrence instead. Nothing errored and no output
changed, which is the shape of every failure this file exists to catch.

html-validate is pointed at `"dist/**/*.html"`, a glob, and the quotes matter: they
stop the shell expanding it so html-validate does its own recursion. It used to name
the four pages one by one, which meant #46 built and shipped a fifth page that was
never structurally validated at all, and nothing went red. Any list of pages that has
to be kept in step by hand is the same trap.

### The asset and description checks read every page, and until #61 they read one

The paragraph above fixed that trap for html-validate. Four checks in the smoke
script still had the single-page version of it: exactly one hashed module script,
exactly one hashed stylesheet, no third-party subresources, and the three
description tags agreeing, all reading `dist/index.html` alone. The FAQ, subs and
code of conduct pages are full entry points in `vite.config.js` with their own
`<head>` and their own `<script type="module">`, so #1's double-loaded bundle, an
unhashed stylesheet link, a Google Fonts tag, or three descriptions saying three
different things could land on any of them with `npm test` green. Pushing to `main`
is the deploy, so the smoke script was standing in front of one page out of five.
All four now loop over `CONTENT_PAGES`, which is derived from `dist/`, and each
failure names the page it found, or a red build sends a maintainer to the wrong file.

`CONTENT_PAGES` moved to the **top** of the file to make that possible. `check()`
runs its callback immediately, so a const declared beside its old only caller is in
the temporal dead zone for every check above it, and `check()` catches the
ReferenceError and reports it as an ordinary content failure. A wiring mistake would
read as a copy bug. `NUMBER_WORDS` is hoisted for the same reason.

The two asset checks also require every page to name the **same** bundle and the
**same** stylesheet, which is stricter than the issue asked for and is what keeps the
rest of the file honest. Seven checks resolve `styleRef` once, from the homepage, and
read the file it names: minification, the emitted-CSS scan, the self-hosted fonts and
the four contrast sums. `runBundle()` does the same with `scriptRef` for every bundle
behaviour check. Give one page its own chunk and all of them go on passing while
covering the homepage's copy of the asset. Vite splits exactly that way the moment a
page's script list stops matching the others, which is how the negative test for it
was built rather than imagined.

**A loop over a derived list passes vacuously when the list is empty**, and three of
those four did: a `forEach` over nothing pushes no problems, so they reported `ok`
against zero pages. Deriving `CONTENT_PAGES` from `dist/` is what makes it
maintenance-free and equally what makes it silently emptiable. The floor is asserted
once, ahead of all of them, from `sitemap.xml`'s own entry count rather than a number
written into the script. The canonical check already requires every built page to
appear in the sitemap, so this is that requirement pointing the other way, and a page
dropped from `vite.config.js` now fails by name instead of shrinking the set every
loop runs over. The hardcoded "at least 4 pages" guard it replaced is gone.

`404.html` is deliberately outside `CONTENT_PAGES`. It is not an `index.html`, it
carries no module script and no stylesheet link by design, and the check that it
stays standalone already scans it for third-party subresources itself.

#62 found and closed a fifth, the price agreement check, which has its own section
below, and #69 closed the last two. Both have their own section further down, under
"The icon block was four hand-copied blocks, and two checks watched one".

**Lint and link checking run against `dist/`, not source.** The source now contains
`{{> header}}`, which is not HTML, and `dist/` is what visitors actually receive.
Checking source silently stopped covering the FAQ link when the nav moved into a
partial, and the total still read as three because the canonical URL took its place,
so `check-links` now fails if it finds fewer links than expected.

**`MINIMUM_EXPECTED` in `scripts/check-links.js` must equal the real number of
outbound links in `dist/`, not sit below it.** A floor with slack in it cannot do the
job the paragraph above describes. It read 4 while `dist/` carried 6, because #19 added
the substitute page's two links without moving it, so both DUPR links could have
vanished with the check still green. #48 set it to 7 and it is now exact. Adding a link
means raising it; removing one on purpose means lowering it, and having to edit this
line is the point.

`npm run check-links` is deliberately outside `npm test`. Third-party hosts can
rate-limit a CI runner, and a pull request that goes red for that reason teaches
people to ignore red.

**`npm audit` at the root does not cover `worker/`.** Its tree has its own lockfile,
so run `npm audit` in that directory before a deploy. CI does not install that tree
either, so a green Dependabot PR on `worker/` proves only that nothing broke the site.
`npm audit` is outside CI for the same reason `check-links` is: a new advisory would
turn unrelated pull requests red.

Not adopted, on purpose: **stylelint** costs 95 packages to lint a hand-written
stylesheet that has produced no defects, and **prettier** would reformat every file
in the repo for a formatting problem `.editorconfig` already covers.

### The Worker's tests, and why merging proves less than it looks like

`npm run test:worker` runs `node --test` over `worker/test/*.test.js` from the root.
The tests import only `node:*` and local files, so they need no install in `worker/`
and hold the line above about `worker/node_modules` being absent. They stub `fetch`,
call the handler, and assert on the Response. They read source rather than `dist/`
because the Worker is not in the build. The fixture invite is a sentinel, and one test scans `worker/src` and `worker/test` for an invite-shaped URL so
a real one cannot land in a fixture.

**The `ls` in front of `node --test` is the floor.** Node treats an unmatched pattern
as a glob, runs zero tests and exits 0, so without it, deleting `worker/test/` left
`npm test` green. That is the empty derived list described above, arriving in a shell
script. It catches the directory emptying, not one file of several going.

**Green here does not mean live.** Merging deploys the site and never the Worker, which
reaches production only through `npm run deploy` in `worker/`.

**The hostname list is a constant in `src/index.js` on purpose.** Cloudflare's test
secret reports its hostname as `example.com`, so local development needs that accepted
and production must never accept it. A `[vars]` flag would make that a setting anyone
could change, so there is no setting: `src/dev.js` passes a longer list through the
handler's fourth parameter, the runtime only ever passes three arguments, and
`src/index.js` imports nothing, so `dev.js` is in no deployed bundle. Two wiring tests
pin `main` in `wrangler.toml` and the `deploy` script. Nothing pins `src/index.js`
importing nothing.

**The fallback timer asks whether a token arrived, not whether Turnstile loaded.**
`window.turnstile` being set proves only that `api.js` came from somewhere. With the
script in the browser cache and `challenges.cloudflare.com` blocked, the first version
of #87 kept the help text hidden for 43 seconds, until Turnstile's own timeout, on
exactly the school or work network the text is written for. A cold-cache block does
not show this, so a hand check has to drive the cached case as well. The cost is that help can sit
beside a slow but working widget, which is why it opens with "Still waiting?" rather
than saying the check failed.

Still unchecked, deliberately: **`error-codes` is never read**, so nothing from
Cloudflare can reach a visitor, and the price is that a wrong `TURNSTILE_SECRET` or a
siteverify `internal-error` with a JSON body shows every visitor the 403 page with
nothing in the logs. The only log line is the thrown error's name. Reading the codes
to log them is reasonable; rendering them is not.

### The icon block was four hand-copied blocks, and two checks watched one

`every icon and manifest URL ... resolves` and `every declared link type matches the
file it points at` read `dist/index.html` alone until #69, while all four content
pages ship the same six icon and manifest links, the same `og:image` and the same
three typed links, in each page's own `<head>` rather than in `partials/header.html`,
which is pulled into `<body>`. The homepage was watched and three copies were not.
Proved before anything changed: `faq/index.html`'s `apple-touch-icon` repointed at a
file absent from `dist/` reported `ok` and `All smoke checks passed.`

Both now walk **every built page**, `404.html` included, the way the price check
above does. That page ships three icon links of its own and had been read by nothing:
review pointed one at a missing file and declared its PNG as `type="image/svg+xml"`,
which is verbatim the defect the link-type check exists for, and the suite stayed
green.

Two checks were added beside them, and each answers a question the widening cannot.

**`every content page declares an icon, an apple-touch-icon and a manifest`** is the
floor, and it names rels rather than counting links. A count was the first attempt
and it had exactly one link of slack: six links against a floor of five, so deleting
the manifest link from all four pages left nothing on the site referencing the
manifest, the install prompt gone everywhere, and *both* checks with the word
manifest in their names reporting `ok`. `the web manifest is installable and its
icons exist` cannot help, because it reads `dist/site.webmanifest` directly and never
asks whether a page links it. Naming the rels keeps what a bare floor was for:
adding or dropping a favicon size stays a copy edit with none in the script, while
the three links that must never disappear are held by name. This is the
`MINIMUM_EXPECTED` lesson in the shape that fits: a floor with slack cannot do the
job, and the repair is not always an exact count.

**`every content page ships the same icon and manifest links`** turns the four
hand-copied blocks into one enforced fact, which is the move #68 made for the bundle
and the stylesheet. The two claim-checks cannot see this, because the realistic drift
produces claims that are all true: repointing one page's `apple-touch-icon` at
`/img/favicon-32x32.png` is a URL that resolves and a tag with no type at all, and
that page then hands iOS a 32px favicon for the home screen. It groups the pages by
block rather than diffing against a reference page, so a break in the reference is
not reported as the other three disagreeing, and it prints only the links that
differ.

**All three read one parser, `linkAttributes`, and both halves of it closed a live
hole.** It strips HTML comments, because nothing in this build strips them and they
reach `dist/` intact: wrapping the FAQ's whole icon block in `<!-- -->` left `npm
test` at exit 0 with that page shipping no icons, and the agreement check counted the
commented tags as present, which is an assertion a comment can satisfy. It also
discards attribute order, because the URL check used to read `rel` and `href` in one
pattern that only matched them in that order. Writing `href` before `rel` on all four
pages hid an `apple-touch-icon` pointing at a missing file with every check green.
**Sorting attributes in the fingerprint without fixing that was the worst of both**:
the reorder stopped the href being resolved and the agreement check then certified it
as no difference at all. Order-independence has to be everywhere or nowhere.

`og:image` is deliberately outside the agreement check. The URL check already proves
each page's resolves, which is the silent 404 it exists for, and requiring the four to
name the *same* image would forbid a per-page share image, which is a reasonable thing
to want later in a way four different favicons is not. `404.html` is outside the floor
and the agreement check for the same kind of reason: its smaller block is deliberate,
and requiring a manifest link there would redefine what that page is for.

Still unchecked, deliberately: **nothing compares a `sizes` attribute to the file's
real pixel dimensions.** `favicon-32x32.png` declared `sizes="16x16"` is structurally
valid, resolves, and carries an honest `type`, so all four checks pass. The same holds
for all four pages agreeing on a *wrong* set: drop `favicon-16x16.png` from every page
and the rels that must be present are all still there. Both need a check that opens
the image rather than the markup, which is a different kind of check from everything
in this file.

### The price check, and what a `$` cannot see

A wrong price is the worst bug this site can ship, and until #62 the check guarding
against it read `dist/index.html`, sliced it from `<body>`, and asserted one distinct
`$NN`. That is three of the ten copies the site ships. The FAQ states the fee four
times, twice in prose and twice in its own JSON-LD, and none of them were compared to
the homepage's. The realistic failure is the one the check was written for, one page
further out: the league changes the fee, one page is edited, the other page's copies
are missed, and `npm test` is green while the site quotes two prices to the same
player. The FAQ's own JSON-LD-matches-page check does not close it, because it
compares each answer's opening clause only and the FAQ's four copies drift together
anyway. It now walks every built page, `404.html` included rather than
`CONTENT_PAGES`, and keys each amount by the page it came from.

**The floor and the comparison read deliberately different things, and collapsing
them back together reintroduces a bug.** The comparison takes the raw document,
because `og:description` and the JSON-LD are where a link preview and a rich result
get the fee, and the three description tags in `index.html`'s `<head>` were compared
to nothing: the per-page description check requires only that a page's own three tags
agree with **each other**, so all three could say $75 against a body saying $70 and
stay green. The floor takes `visiblePage()`, because "the page states a price" has to
mean one a player can read. Widening both halves together is what the first pass at
#62 shipped and what review caught: three `<meta>` tags nobody reads, or a single
HTML comment, discharged an error message that says this is the first thing a player
asks, and a homepage showing a visitor no price at all passed green. The pre-#62
check goes red on that build, the first pass goes green, the shipped version goes
red.

Comments are stripped before the comparison, which is the #48 rule pointing the other
way. A comment cannot show a visitor a price, so it cannot disagree with one, but it
can fail the build: a line recording that the fee was $60 before Spring 2026 reads as
a second amount, and the repair that invites is deleting the history that makes the
next fee change safe.

The failure message names `scripts/smoke-build.js` alongside the pages, because every
failure here has two opposite repairs. Either a copy drifted, or the site genuinely
states a second amount and the check is the thing that is wrong. A message reading
only "conflicting prices" makes editing the copy the cheaper repair, which on the
second reading means making a true sentence false to get a green build.

**What this check calls a price is the byte `$` followed by digits, in a file named
`*.html`.** Since #70 the pattern lives in one `PRICE` const shared with the bundle
scan described below, because two copies of it kept in step by hand is the trap this
file names everywhere else, and the scan shipped for one review round carrying a
duplicate under a comment claiming it was the original "character for character".
That definition is narrower than the check's name, and an adversarial pass on #62
confirmed six realistic edits that leave the site quoting two prices with the full
suite green.
Each is left open as a decision, because a check that half-recognises a spelling is
worse than one that names the spelling it ignores:

- **A price split by a tag**, `$<strong>70</strong>`, matches nothing. Nested
  `<strong>` is structurally valid, so html-validate has nothing to say either.
- **`&#36;70` and `&dollar;70`** are the same price and a different byte.
- **"70 dollars" and "70 USD"** are ordinary English, and this check silently rewards
  writing the fee that way.
- **A schema.org `Offer` carrying `"price": "70"`** is the canonical way to state a
  price in structured data, and it is the one spelling that never carries a `$`. The
  comment beside the check argues that scanning JSON-LD is right because a rich result
  surfaces it, and that argument does not reach the markup Google actually reads.
- **`public/` ships verbatim and is not `.html`**, so `site.webmanifest` is out of
  scope, and so is the 1200x630 `og-share.png`. A fee baked into the social image is
  unreachable by any text check and is the likeliest place for a stale price to sit
  after a fee change.

### The bundle is read now, and the callout is what made reading it not enough

**`js/app.js` is opened since #70**, and that issue is worth recording as much for
where its reasoning was wrong as for what it asked. It was filed claiming a fee
appended to the hero note would leave the suite green. It would not: three checks pin
that note by exact string equality, so that edit already went red, from three messages
that name the hero note and never say the word price. The surface genuinely open was
the **callout** under the schedule table, asserted with substring regexes, and a
substring sees what it was given and nothing else. Pushing `'$70 for the season.'`
onto the callout's own parts array shipped a visible price with 73 checks green,
html-validate clean and `npm test` at exit 0.

Two checks close it, and **neither subsumes the other.** That was measured in both
directions rather than argued, and deleting either one reopens a hole the other never
covered.

**`no built JavaScript states a price`** walks every `*.js` in `dist/` and fails if
one carries a `$`-and-digits token at all. A floor, not a comparison: folding the
bundle into the agreement check above goes red one fee change too late, because a
`$70` in the bundle against pages that also say `$70` passes, so the price sits in the
file no other check reads until the league next moves the fee, which is exactly the
interval during which nobody has `js/app.js` open. It is **branch-independent**,
because it reads the file instead of running it, so a price behind a condition no
fixture reaches is red here and green everywhere else.

**The callout is pinned by equality**, the way the hero note already was, and that
half is **spelling-independent**. It has to exist, because the scan's coverage is set
by the minifier rather than by the code. rolldown folds string assembly, so `'$' + 70`,
`'$'.concat(70)`, `'$' + (35 * 2)` and `String.fromCharCode(36) + 70` all emit a
literal `$70` and all go red. A constant referenced twice is not folded: `var FEE = 70`
used once is caught, used twice emits the `$` and the digits as separate tokens and is
not, for identical visible output. That is the most idiomatic way a fee would actually
arrive in JavaScript. `70 USD` and an `Intl.NumberFormat` call carry no `$` at all. All
three are green under the scan and red under the pin.

The false positive the scan buys is a `$`-and-digits token that is not a price. A `$1`
replacement backreference is one, and it does fire; the message names that possibility,
so the repair is not guessed at. A minified identifier is the other, since **rolldown,
not esbuild, is what Vite 8 builds with here**, and it draws an identifier's first
character from a 54-character alphabet in which `$` is legal, adding digits from the
second character on. Measured against this project's own rolldown, a `$`-then-digit
name first appears between 3,000 and 3,100 distinct names in one scope, at about
110 KB. **Today's bundle is about 5 KB and carries exactly one `$`**, the end anchor
of #63's `ISO_DATE` regex; this file's previous claim that it carried none was true
before #63 and stale after it. Narrowing the pattern to two or more digits would
pre-empt both false positives and is deliberately not done, because it would stop the
check seeing a genuine `$5`, which is the half-recognised spelling the list above
argues against.

Still unchecked, deliberately: `dist/**/*.css`, where a price in a `content:` string is
possible and absurd, and an inline `<script>` in a page, which `dist/` does not carry
today outside `application/ld+json`. Both would be seen only by the agreement check, so
both inherit its one-fee-change-late blind spot.

## Icons and the web manifest

One manifest, `public/site.webmanifest`, referenced from every content page. Its
`theme_color` and `background_color` must stay equal to the `theme-color` meta tag
and to `--cream`; `npm run smoke` fails if the three drift apart. Icon `src` values
are root-relative and are checked to exist in `dist/`, because a manifest icon that
404s fails silently: nothing breaks, the install prompt just shows no icon.

**That check reads the manifest file, not the pages, so it is happy with a manifest
nothing links.** Since #69 a separate check requires every content page to declare
the manifest link by `rel`, which is what stops the install prompt disappearing
site-wide with the suite green. See "The icon block was four hand-copied blocks"
above. The link lives in each page's own `<head>`, so all four copies are
hand-maintained and both the block's contents and its presence are now enforced.

`public/icon.svg` is the canonical form of the mark, and its geometry is identical to
the inline logo in the header of `index.html`. Every PNG in `public/img/` and the
`favicon.ico` are raster exports of it, as is the 1200x630 `og-share.png`. If the mark
changes, change `icon.svg` and the header SVG together, then re-export.

The exports were produced by drawing the same primitives (one stroked circle, three
dots, three lines) at 8x and downsampling, rather than by tracing a bitmap. That is
why they are crisp at 16px and why the whole set costs a fraction of what the
inherited artwork did.

## SEO and metadata

The canonical origin is `https://www.gatewaysmash.com/`. It is declared in
`rel=canonical`, `og:url`, `sitemap.xml`, the `Sitemap:` line in `robots.txt`, and the
JSON-LD `url`. `npm run smoke` fails if they disagree, and `scripts/smoke-build.js`
holds it in one constant.

`og:image` and `twitter:image` must be **absolute**. Scrapers do not resolve relative
URLs, and a relative one fails silently.

The JSON-LD may only state things the visible page also states. Smoke checks enforce
this for the email, the venue, the venue's municipality, the street address, the
postal code, the `description`, and every `sameAs` URL, which has to appear as a real
`href` a visitor can follow. Structured data that disagrees with the page is worse
than none.

`description` joined that list in #54 and was the last property in the block sourced
from `<head>` instead of from the page. That is why it had drifted: it still described
the league the old way while every other copy had moved on, and no check could see it,
because the rule above is checked against `visiblePage()` and `<head>` is not in it.
The hero carrying the pitch is what made it checkable at all.

**"The visible page" means `visiblePage()` in `scripts/smoke-build.js`, never the raw
file.** It drops `<head>`, the JSON-LD block, and HTML comments, and all three matter:
the block would otherwise satisfy itself, `<head>` holds text no reader sees, and
nothing in this build strips comments, so they reach `dist/` intact. #48 proved the
last one by deleting the address from the Contact card and leaving the comment above
the JSON-LD that explains where the address comes from. Every check stayed green. Any
new "the page must say this too" assertion has to search `visiblePage()` output or it
can be satisfied by a sentence describing the rule instead of the page obeying it.

The address is stated **twice** in the JSON-LD, on the `SportsClub` and on the venue
`Place`, and a smoke check requires the two to agree field for field. `SportsClub`
descends from `LocalBusiness`, whose only required properties are `name` and
`address`, so a club carrying an address only on the nested `Place` reads to a local
search consumer as a business with no address at all. That was the state #48 shipped
in on its first pass, and every check passed.

A property set on a type that does not define it does not error. It is silently
dropped, which reads as coverage while doing nothing. `sport` was set on `SportsClub`
(schema.org defines it on `SportsEvent` and `SportsOrganization` only) and
`addressRegion` / `addressCountry` were set straight on the `areaServed` `City`
(defined on `PostalAddress`), leaving a bare "St. Louis" that names a city in nine
states. #48 removed the first and nested the second in a `PostalAddress`. Check the
domain before adding a property.

There is no `telephone`, deliberately. The league has no phone number, and Arch
Pickleball's front desk is a different organisation that cannot answer for the league.
This is a decision, not a gap: reopen it only if the league gets its own number.

The homepage must name **St. Louis** and **ladder** in its `<title>` and in at least
one `h2`. The `h1` is exempt, because it is a wordmark. This is one smoke check over a
`SEARCH_TERMS` list, and each half has its own history. The city is there because the
title once said "STL" while every other tag said "St. Louis": searchers type the full
name, so the abbreviation was competing for the wrong string while nothing appeared
broken. The format is there because of #54: "pickleball ladder league st louis" is the
phrase, and "ladder" appeared exactly once on the whole site, in an `h3`, which is a
slot neither half of this check can see.

The city is matched **case-sensitively and the format is not**, and that asymmetry is
deliberate. "St. Louis" is a proper noun with one correct spelling, so folding case
would quietly stop the check rejecting "st. louis". "ladder" is an ordinary word whose
casing follows its slot: the title is title case and headings are sentence case, so
one entry has to match both "Ladder League" and "ladder leagues". Adding a term means
deciding which of the two it is.

The pitch itself is checked separately, and that check requires it in three places at
once: the visible page, the description tags, and the JSON-LD `description`. The
constant is hardcoded rather than sliced out of the structured data, because the
sentence contains "St. Louis'" and splitting on the first full stop yields "One of
St". Editing that constant by hand when the league changes its pitch is the point.

The page states a location twice, in the League Info list and in the Contact section.
A smoke check requires both to name the venue and municipality the JSON-LD claims, so
all three move together. They previously disagreed, Bridgeton against St. Louis, which
is the kind of contradiction no build step can see.

Note that the served `robots.txt` is **not** the one in this repo. Cloudflare prepends
a managed block that disallows AI crawlers, and the repo file is appended underneath.
Changing crawl rules for those agents is a Cloudflare dashboard setting, not a repo
change.

## Pages

Nav links in `partials/header.html` are root-relative (`/#about`, not `#about`), because
an anchor alone only resolves on the homepage and every page shares this header. That
header also carries the no-script popover wiring, which `js/app.js` removes on load; see
"The mobile nav opens with no script" below.

The substitute rules are deliberately blunt. That is a real human voice and the copy
style guide says not to flatten it. The only edits made when moving that copy from a
group chat to a public page were factual: a reference to "this chat" that had no
referent on a web page, and "message an admin" needing a channel.

The FAQ lives here, not on Notion. `npm run smoke` fails if any built page links to
`notion.site` or mentions GroupMe, both of which this site has moved off.

`FAQPage` structured data must match the visible page: a smoke check compares each
question and the opening clause of each answer against the rendered text with the
JSON-LD stripped out. Rich results that promise text a visitor cannot find are worse
than no markup.

**Nothing states the two hours of court time as a number of its own.** The `Court
time:` line in League Info and the court-time bullet in the FAQ both say "Two
hours", and a smoke check derives that number from the `Time:` line's own window
(`6:00–8:00 PM`) rather than hardcoding it, then requires both pages to agree with
it. Widen the league to 6:00–9:00 PM and all three claims are silently wrong: the
markup stays valid and the sentence stays present, it just stops being true, which
is the Bridgeton-against-St. Louis failure one list further up the same page. The
FAQ half reads `visiblePage()` output, because that page's JSON-LD carries the same
sentence verbatim and would otherwise satisfy the check on its own.

Adding the court time also required rewriting the FAQ's "One more game" note, which
told the reader to book with Arch for court time after league matches. The site
would otherwise sell an included hour and then send people to buy it. Anything that
changes what league night includes has to be checked against that note.

The code of conduct is linked from the **footer**, not the nav, which was already six
items and is the path to joining rather than to policy. It carries no JSON-LD on
purpose: no schema.org type fits a conduct policy, and markup that fits nothing is
dead weight that reads as coverage.

Three smoke checks hold that page to the rest of the site, and the second exists
because the first cannot see the difference:

- Every content page links to it. One edit to `partials/footer.html` would otherwise
  drop the link from every page at once.
- The FAQ and the subs page link to it **from their prose**, checked with the
  `<footer>` stripped out first. Each states a rule this page completes, and the
  shared footer link would satisfy a naive check on every page.
- Its `mailto:` matches the one the homepage publishes, and the page never says
  "confidential". More than one organizer reads that inbox, so promising
  confidentiality would be a promise the league cannot keep. Change who reads the
  inbox and that check is what has to be revisited.

The member guide at `/members/` holds what a rostered player needs week to week:
required WhatsApp and real names, mandatory DUPR reporting, the Friday noon lock and
league night. It names no season, so it does not need editing each one. It is out of
the nav on purpose, which is why a smoke check requires its footer link on every page
and a prose link from the homepage and the FAQ. Attendance rules also appear in short
form in the FAQ and on the subs page, and nothing checks that the three agree.

### Season reports are unlisted on purpose

`/summer2026/` and `/fall2026/` are standalone reports with each player's first name
and record, and they are shared by URL. They carry `noindex`, are in neither the
sitemap nor `robots.txt` (a crawler that is disallowed never reads the `noindex`), and
no page links to them. They live in `public/`, so Vite copies them byte for byte, and
they have no shared header, bundle or stylesheet, which is why `UNLISTED_REPORTS` in
`scripts/smoke-build.js` keeps them out of `CONTENT_PAGES`, the way `404.html` is kept
out.

That exemption removes every check that would have noticed one going public, so `season
reports stay unlisted, CSP-safe, self-hosted and first names only` asserts it directly. A new
report that is not added to `UNLISTED_REPORTS` lands in `CONTENT_PAGES` and goes red,
which is the point: someone has to decide. It reads names out of `<script id="data">`,
so a name written into the static copy is not seen.

They comply with the live Content-Security-Policy by having nothing inline: each
directory holds `index.html`, `report.css` and `report.js`, and the data block is
`application/json`, which the policy does not treat as a script. The policy also blocks
`style=` attributes, so marks are written with `data-s` and a small shim at the top of
`report.js` applies them through the CSSOM, which it does not block. Asset URLs are
root-absolute, because the page is also served at `/fall2026` with no trailing slash,
where a relative URL resolves from the root.

Players appear by first name, with a last initial only where a first name is shared.
A report never names or counts players left out of its rankings.

Fall comes from `build_report.py`, kept outside this repo with the league's stat
sheets, using `--web-out public/fall2026/index.html`. That flag does the split above,
swaps Google Fonts for `/season-reports/fonts/` and adds the `noindex`. The Summer page was converted once from
last season's file, so correct it in place.

### The mobile nav opens with no script, and the module takes it over

The hamburger used to do nothing until `js/app.js` ran, so a phone with JavaScript
off, or with a module that failed to load, had no nav at all, and the homepage had no
direct link to the FAQ. #89 wired it natively: `popovertarget` on the button,
`popover` on the list in `partials/header.html`. The browser opens it, closes it from
the same button and on Escape, returns focus and exposes the expanded state, with no
script involved, so JavaScript off and a failed module are one code path. The module's first
act is to remove both attributes and write the toggle's `aria-label` and
`aria-expanded`, so every line of drawer code runs against the DOM it always did. A
popover left in place would have the browser and the drawer both claiming one list.
Anything a visitor opened before the module arrived is read off `:popover-open`
first and, below the breakpoint, handed to `openMenu()`. Above it the popover is
simply dropped: the `change` listener is not there yet to clear drawer state, and
that state on the desktop nav leaves the Tab trap wrapping to a `display:none` toggle,
which holds focus on the last link. The read sits behind `'popover' in nav`, because
`matches()` throws on a selector the browser does not know and that would stop the
IIFE.

**Neither fix the issue offered was used.** A `no-js` class removed by the module
makes every JavaScript visitor pay: the nav sits expanded until a deferred module
runs, which is a flash and a layout shift on every mobile load, and removing it early
takes an inline script, which the static policy recorded under "Security headers" forbids
with `script-src 'self'`. That policy is live, and it is what
the site is built to. `<noscript>` costs nothing and misses the failed module, which the
issue itself calls the common case. `<details>` was rejected too, because a closed one hides its contents on desktop and showing them
needs `::details-content`, so an older browser loses the desktop nav. A timed CSS
reveal is a guessed timeout. Popover is the only option that charges a JavaScript
visitor nothing and needs no script for anyone else.

These hold it up, and each looks removable:

- **The base `.nav-links` rule resets the user-agent `[popover]` styles**, outside
  any media query. The list is a popover until the module runs, on desktop too, and
  the UA sheet would hide it and restyle it as a centred box.
- **`.nav-links:popover-open` is a separate rule from `.nav-links.open`**, and starts
  from the same declarations. An unknown pseudo-class invalidates its whole selector
  list, so merging them costs a browser without popover the JS drawer.
- **That rule also moves the panel below the header, so the toggle stays uncovered
  and is the close control.** Outside tap is not relied on as a close path: iOS and
  iPadOS shipped popover without light dismiss (WebKit bug 267688, reported fixed in
  Safari 18.3 beta and reproduced before that from iOS 17), so a panel over the toggle
  left those devices with no way to close it. They stay in use after the fix. `top` and `height` read
  `--header-height`, which is also what the `nav` rule reads, and which the 480px
  `:root` override changes, so the two move together. A smoke check also refuses
  padding or a height on the header and a `min-height` on the nav. That is as far as
  it reaches: it reads the stylesheet rather than the rendered header, so a new element
  inside `<header>` could still push it past the token, and only a real drive would
  show that. `404.html` does not copy the token and has no need to. The check also goes
  red on rules that cannot cover the toggle, and two of those are known and accepted by
  the owner: a `header.scrolled` rule setting height or padding, though `.scrolled` is
  only added after the module strips the popover, and a header height or padding rule
  that applies only above 768px, where no toggle shows. Both fail safe. Neither is to be
  read as a real covered toggle.
- **`overflow-y: auto` sits on the shared `.nav-links` rule in the 768px block, not on
  this one**, so the popover and the JS drawer both scroll. The base reset removes the
  UA's `overflow: auto`, so without it the links past the panel's fold cannot be
  reached on a short viewport. A later rule can take it away, so `the mobile nav
  scrolls on a short viewport` also fails if the shared rule, `.nav-links.open` or
  `.nav-links:popover-open` sets `overflow` or `overflow-y` to anything but `auto`.
  **A red from that check can be false.** It reads the emitted CSS, where the minifier
  merges `overflow-x: hidden` beside `overflow-y: auto` into `overflow:hidden auto`,
  and it does not parse the shorthand. `overflow: auto` on the shared rule goes red the
  same way. Either edit fails the build with a message saying the rule does not set
  `overflow-y:auto`, while the panel scrolls normally. `overflow-x: hidden` beside
  `overflow-y: auto` on a state rule goes red too, saying that state stops scrolling.
  It fails safe, so it was left as it is: before reverting such an edit, check the
  source. The check also reads only those three exact selectors in the 768px block,
  so it is no proof that the panel scrolls.
- **The page stops taking pointer events while the popover is open**, through
  `body:has(.nav-links:popover-open)` rules on `main` and `footer`, one rule each so
  no selector list carries `:popover-open`. `::backdrop` cannot do this job. The UA
  gives a popover's backdrop `pointer-events: none !important`, which author CSS cannot
  override, so unlike the JS overlay it swallows nothing, and the tap that closed the
  drawer also landed on the page. On the homepage the strip left of the panel holds
  the registration button. Light dismiss still fires in Chrome, and the header stays out of the rule
  because the toggle has to stay live and the JS path leaves the logo tappable too.
- **The button carries `Navigation menu` as `.visually-hidden` text, after the
  bars.** With JavaScript gone the text is its accessible name. With the stylesheet
  gone as well, the bars are empty spans and the text is the whole button. It goes
  after them because the X animation counts with `:nth-child`, which counts every
  child: a span in front of the bars takes the X apart with the markup valid.
- **The markup ships no `aria-label` or `aria-expanded`.** A static `aria-expanded`
  overrides the native state and announces collapsed over an open menu.

**`mountHeader` seeds its stubs from the built homepage header**, and that is what
lets the removal checks fail: a stub with no attributes has nothing to remove and
would report that as success. Its `matches()` reads the attribute, so a bundle that
strips first and asks afterwards gets false, as it would in a browser.

Accepted, deliberately, and each of these is a decision rather than a gap:

- **Stale HTML with both hashed assets gone is a named regression.** The list used to
  be on the unstyled page and is now one tap away, behind a plain button that opens a
  UA-styled popover. The only way back is an inline style.
- **With no script, a same-page link does not close the drawer.** `/#about` on the
  homepage scrolls behind it, and the toggle or Escape closes it. Nothing on an anchor
  can close a popover, and CSS cannot either. Links to other pages are unaffected.
- **A browser without popover and without a working module keeps today's dead button.**
  That is the floor, and it is not a regression. With a working module such a browser
  gets the drawer as it always did. An `@supports` fallback cannot tell whether
  JavaScript ran, so it would show the expanded list to the visitors this avoids
  charging.

Also recorded, because the popover has no handler for it: crossing the breakpoint
with the no-script drawer open leaves the popover open in the top layer on the desktop
rules, so the links sit in a row across the top-left of the page over the header.
They still work, and Escape puts the nav back where it belongs.

The toggle is visible while the no-script drawer is open, dimmed by the backdrop, and
it does not animate to an X, because nothing sets `.active` with no script. That is a
known detail, and there is deliberately no popover version of the X rule. A tap before
the module lands moves the panel to the top of the viewport in one frame when the
drawer takes over, because the two layouts differ by the header height.

There is no focus trap on this path either. Tab walks out of the open popover to the
content behind it. That is how a native popover behaves, not a limit chosen here, and
the trap in `js/app.js` applies from the moment the module runs.

The checks prove the wiring, not the behaviour. Nothing in `npm test` opens a browser,
so a change to this header still needs a real drive with JavaScript off and with the
module blocked.

## The schedule drives the page, and nothing states a season by hand

Season status is **derived from the dates**, never written into the markup. A
hand-written "Summer 2026 is in progress" is wrong the moment the season ends,
which is the state issue #10 found the site in. `js/app.js` reads `data-start`,
`data-end` and `data-registration` off each schedule row and from them writes the
Status column, the callout above the table, the hero CTA label and note, and
which of the hero's two secondary lines is shown: the "Play as a sub" offer or the
between-seasons WhatsApp line. It also marks the one row a visitor can join next with
`season-row--next`, and before that window opens gives it the status
"Registration Dec 10" in place of Upcoming. The row is the same one the hero
names, because both read `nextRegistration`, and it is only known once every row
has been read, so it is written after the row loop rather than in it.

The **closing band** under the schedule (`#next-heading`, `#next-note`,
`#next-join`) repeats the hero's next step for a visitor who has read down to
it. It ships season-neutral like the hero, and the bundle writes it from the
same `nextRegistration`: the heading names the season and its start, the note
is `registrationSentence` without the season name, and the button takes
`joinLabel`, the one function both buttons use, so the two can never say
different things. With nothing left to join it keeps its shipped copy. A smoke
check pins it against the hero in four states, and another pins its static
markup and that its button links where the hero's does.

**The calendar links** (`#next-calendar`) sit in the closing band and show only ahead
of the next registration day. The bundle points one at that day's `.ics` file, built
from the same schedule rows, and builds the other as a Google Calendar link. The file
carries an alarm at the opening time. Google offers no way to set one from a link, so
the copy says the player sets it. The hour is written in `REGISTRATION_TIME`, the
Google link, `scripts/registration-calendar.js` and the static copy, and two smoke
checks hold them together. The `.ics` link has no `download` attribute on purpose: an
iPhone then opens it as an event. An event already saved does not follow a date changed
here later. `npm run dev` does not serve the files.

This is **progressive enhancement**, and it has to stay that way. `index.html`
ships the CTA as "Join the League", the note as an empty `hidden` paragraph, and
the subs offer and the WhatsApp line as `hidden` ones carrying their own static
copy, so a visitor without JavaScript gets a correct, season-neutral page rather than an empty gap.
Baking a season name into the markup would reintroduce the original defect. A
smoke check reads `dist/index.html` and fails if the season-neutral label or
any of those `hidden` attributes goes missing.

The subs offer and the WhatsApp line are the pieces of the hero the JS **reveals
rather than writes**. They split the "cannot register today" states between them and
never show together. The subs offer is for a season on court. `#hero-remind` is
for the gap: nothing on court and the next window not yet open, which is the one
state where the button names a season nobody can join and nothing else in the
hero is actionable. It links to `/join`, because the group carries the
announcements, and it does not promise a reminder the organizers have not
committed to send. It also tells a newcomer to set up a Global Pickleball
Network account and link DUPR before the day, linking to the FAQ's
`#how-to-join` answer, which League Info's Registration row links to as well.
That is advice, not a rule: the FAQ says everyone needs a linked DUPR account,
not that it must be linked before registering. A smoke check requires every
`/faq/#id` link to name an id the built FAQ carries. Neither shows on registration day,
where the button is the action. A smoke check pins the dates for both.

**The button says "Join" on registration day and on no other.** Before the
window opens it reads "Register for Winter 2027 from Dec 10": it still links to
the GPN register page and keeps its primary style, by the owner's decision, so
the label is what stops it inviting a click on a shut window. The date is built
by `shortDate` from the same vetted timestamp as the note, with non-breaking
spaces so "from Dec 10" never splits when the button wraps on a phone. A smoke
check pins the label on both sides of the opening day.

Their copy names no season, so there is nothing to derive, and a `textContent`
write would take the link inside each one with it. The same trap is why the
`target="_blank"` links still have no visually-hidden new-tab warning: adding
one inside `#hero-join` would be wiped by the label rewrite, so it has to hang
off a second `aria-describedby` id instead.

Seven rules that are easy to break by accident:

- **A row whose dates the bundle cannot read gets no status at all**, and
  **`parseDate` is the only place a string becomes a date.** The two halves are
  one rule, and #63 needed two passes to get there. `statusOf` answers `null`
  when any of its three dates is `NaN`, and the row loop skips those rows, which
  leaves the row exactly as the page without JavaScript already shows it. Before
  that the row read Upcoming forever and won the `nextRegistration` selection the
  moment it was reached, after which no later row could displace it because
  `start < NaN` is false for every one of them, so the hero named a season off a
  row nothing could read.

  **Rejecting `NaN` is not the same as requiring a date**, which is what review
  of the first pass caught. `Date.UTC(2026, 12, 1)` is January 1 2027, not an
  error, so `data-registration="2026-13-01"` passed an `isNaN` guard, and
  `longDate` then read `MONTHS[12]` off the raw attribute and rendered
  "Registration opens undefined 1, 2026." beside the Join button, confirmed in a
  browser against a real build. That is the string #63 was filed about, still
  reachable after the guard meant to close it. The cause was **two parsers**:
  `nextRegistration.opens` carried the raw string and `longDate` split it a
  second time with no guard of its own. `parseDate` now requires the
  `yyyy-mm-dd` shape and reads the three fields back off the result, which is
  what separates a date from a sum that happens to produce one, and `longDate`
  only formats a timestamp that has already been through it. **Do not give
  `longDate` a string again.**

  `parseDate` also returns `NaN` for a non-string, because a missing attribute
  reads as `null` and `null.split()` threw out of this IIFE and stopped the
  footer year updating along with it.

  One consequence worth knowing: if the row that gets skipped is the **running**
  season, `current` stays null, so the hero loses its "X is in progress" half and
  the subs offer never appears. That is the conservative answer rather than a
  bug, since the offer is only true when a season really is on court, but the
  subs offer is documented above as independent of the note branch and it is not
  independent of `current`.
- **Compare local calendar days, not UTC ones.** `today` is built from
  `getFullYear/getMonth/getDate`, not the `getUTC*` variants. Reading UTC parts
  off a local `Date` rolls the date over during the evening for every visitor
  west of UTC, so the page announced open registration hours early and retired a
  season on its own closing night, in the league's own timezone. A smoke check
  pins both boundaries at 19:30 Central by setting `process.env.TZ`.
- **Registration is a 24-hour window, not the month before the season.** It
  closes 24 hours after it opens or as soon as 64 players sign up, whichever
  comes first, so `data-registration` names the one date a window opens, and that
  is the only day a row reads open. `statusOf` reads `today === registration` for
  open and `today > registration` for **Full**, and treating it as `today >= registration` is the bug that was
  there: 214 days of "Registration open" across the seven seasons the table
  ships, against seven that are real, with the hero reading "Join Fall 2026" for
  a month after Fall 2026 had filled. That is #10's defect class pointing the
  other way, retiring a window late rather than announcing it early. **Full is
  not derived from capacity**, which a static page cannot know; it is the honest
  label for a window that closed the usual way. The hero needs no branch for it,
  because the next season is picked from the rows still `open` or `upcoming` and
  a filled one drops out of that set on its own.

  **The page works in days and the window does not, and two limits follow.** The
  window runs from 8:00 AM Central to 8:00 AM Central the next day, while
  `statusOf` compares calendar days. So the row reads "Registration open" from
  local midnight, before the window has opened, and flips to Full at the next
  local midnight. That second one means a row can read Full for up to 8 hours
  while an unfilled window is still open, and for longer to a visitor east of
  Central, whose midnight comes first. It is more than the row: Full drops the
  season out of the next-season selection, so for those same hours the hero button,
  the note and the callout have moved on to the following season, if the table has
  one, or stopped naming a season, and the subs offer can come back. Both were kept on purpose in #92 rather
  than reading the clock in `America/Chicago`, which would reopen the
  local-calendar-day rule above. Both go away only if this rule stops being about
  days.
- **The opening time is one value, and the registration day sentence holds at
  every hour.** `REGISTRATION_TIME` in `js/app.js` is the one place the sentence
  gets the time. It is fixed for every season, so there is no per-row attribute;
  if the time ever differs between seasons, that is the moment to add one. It
  says "Central", never CST or CDT, because seasons fall on both sides of daylight
  saving. League Info and the FAQ, visible and JSON-LD, state it as static copy,
  and a smoke check derives the time from the bundle's own hero and callout
  sentences and requires all of those to agree, so moving the hour is an edit in
  each place plus the pinned sentences, and missing one goes red. On the day
  itself the sentence is "Registration is today, from 8:00 AM Central.", not "is
  open now": `isOpen` is true from local midnight, so "open now" would contradict
  the published time at 7:00 AM. A second smoke check keeps "open" out of the hero
  and callout on that day. "Is today" assumes the opening falls on the visitor's
  own date, which stops holding from about UTC+10 eastward.
- **The next season is the soonest one**, chosen by comparing start dates, not
  the first matching row. The rows are hand-maintained and nothing orders them.
- **The hero and the callout say the running season in one shared string.**
  `inProgressSentence` and `registrationSentence` are written once and used by
  both. #51 was filed because the two had drifted: the callout said what was
  being played and the hero, three screens above it, did not, so for 310 of the
  342 days a scheduled season is on court the button named a season nobody could
  join for weeks. Two copies kept level by hand is what let that happen.
- **The hero names the next season only when it also names a running one.**
  `registrationSentence(next, Boolean(current))`. With nothing running the button
  beside the note already says "Join Fall 2026", so "Registration opens August
  13, 2026 at 8:00 AM Central." is unambiguous and stays as it is; once a running season puts a
  second name in the sentence, the next one gets named too. A smoke check pins
  both halves, because a version that always names the season also passes every
  in-season check.

Renaming the CTA still requires the note to be on the page, which is why that
branch is nested. The subs offer is not: it makes no season claim, so it carries
none of the obligation the rename does and survives the note going missing.

### The rows the page ships are now checked, and until #58 they were not

Everything above this line is driven by a synthetic fixture, `CHRONOLOGICAL_SEASONS`
in `scripts/smoke-build.js`, which mounts made-up rows against a frozen clock. That
is still the right way to pin the bundle's behaviour, but it meant the table
`index.html` actually carries, the thing this file calls the most frequently edited
part of the site, was the one part of it no check could read. Nothing parsed a real
`data-start`.

#58 is what that bought. The Fall 2026 row spanned nine playing Sundays with no bye
against the eight-week season sold in six places on the homepage and twice more in
the FAQ. Valid markup, 53 green checks, and it was the next season players would have
paid for. Nine checks now read the shipped rows, six of them added by #63. The
first two below are about the dates being dates; the next four are about the row
being the season it says it is, which is a failure no amount of date validation
can see, because every row they reject carries dates that are impeccable:

- **Every `data-*` value is a real calendar date.** `^\d{4}-\d{2}-\d{2}$`, then a
  round-trip through `Date.UTC`. **Part message, part coverage, and which half
  applies depends on the attribute.** For an unparseable value the build was
  already red, because the four checks below all reach the dates through
  `parseDay`, which throws: what they reported was "unparseable date: 2026-09-2O"
  from a check named after a week count, or a cell that "does not show Dec 1"
  when the attribute is the thing that is wrong, and both send a maintainer to
  the wrong repair. For **`data-registration` it is the only check there is**: a
  roll-forward moves a start or an end by one to three days, never a multiple of
  seven, so the league-night check always catches those, and nothing catches a
  registration date. `data-registration="2027-09-31"` with the cell written as
  October 1, where it lands, is the sole failure in the suite. It is also the only
  statement of the contract that does not depend on `parseDay` throwing, which is
  a side effect of a helper written for something else: make `parseDay` lenient
  enough to accept an unpadded `2026-8-20`, which `js/app.js` reads quite happily,
  and every guarantee below it evaporates with the suite green. The round-trip is
  what makes the regex mean anything, because V8's string parser and `Date.UTC`
  both accept `2026-11-31` and roll it forward to December 1 without complaining.
  `js/app.js` enforces the same rule in its own `parseDate`, and that is not
  duplication: this one names the row a maintainer has to open, that one stops a
  visitor being shown the result, and pushing to `main` is the deploy while CI
  does not gate it.
- **Every season starts and ends on a league night.** This one is coverage. The
  week count below counts league nights *between* the two dates, so nudging a
  start off the play night still balances: Sat Sep 19 to Sun Nov 8 holds the same
  eight Sundays that Sun Sep 20 does, and the cell beside it agrees, because both
  halves are written in the same edit. Moving Fall 2026 back one day leaves the
  other four row checks green while the table opens a season on a night the league
  does not play and `js/app.js` flips the row to In progress a day early. The play
  night comes from the League Info `Day:` line through the shared `playNight()`
  helper, which the week-count and bye checks also use: the three had been
  deriving it separately and had already drifted to three different failure
  messages, one of which did not echo the line it had rejected.
  `data-registration` is exempt: it opens on a Thursday or a Friday on every row
  the table ships, because it is a window rather than a night of play.
- **Every registration window belongs to the season beside it.** Two failures in
  one check. Opening **on or after** the first night is not a window: `statusOf`
  tests `today >= start` before it tests the registration day, so the row runs
  Upcoming straight into In progress, "Registration open" is unreachable, and the
  hero can never announce the one season a visitor could join. And a registration
  date **left behind from the row it was copied out of** is how this goes wrong
  in practice, invisible to everything else because the date is real, matches its
  own cell and falls before its start. A Winter 2028 row carrying Winter 2027's
  `data-registration` reads Full forever.
  **Neither half hardcodes an interval**, and that is the point: the one-month
  practice is recorded under Maintenance Notes as deliberately unchecked. The first
  half is strictly weaker than that rule; the second asks only which `data-start` the date is
  **nearest**, which the table already answers. The league can change how far
  ahead it opens registration without editing this check.
- **Every season name states the year its own dates fall in, and no two rows name
  the same season.** `js/app.js` reads `cells[0]` straight into the hero CTA, so
  the Season cell is the name a visitor is asked to join, and nothing had ever
  looked at it. Roll a row forward a year and forget the name and the page offers
  "Join Fall 2027" for a season playing October 2028. Copy the row instead and
  the table ships two rows called Fall 2027, one Completed and one Registration
  open, with the button naming whichever the selection reaches. Either end's year
  satisfies it, because a winter season can straddle December.
- **No two seasons are on court at the same time.** The row loop assigns
  `current` unconditionally, so two overlapping rows both reading In progress
  leave the callout and the hero naming whichever sits **later in the document**.
  That is the mirror image of a bug already pinned for the *next* season, which
  is chosen by comparing start dates precisely so document order cannot decide
  it; the running season had the same exposure with no rule and no check. Every
  pair is compared rather than each row and the one after it, because nothing
  orders the rows.
- **Every season plays the number of weeks the price copy sells.** Counts league
  nights between `data-start` and `data-end` inclusive, subtracts the byes, and
  requires the result to equal the week count the League Info `Cost:` line states.
  Both the play night and the week count are **derived from League Info**, not
  hardcoded: the night comes from the `Day:` line and the count from the word before
  "-week" in `Cost:`, so moving the league to Saturdays or selling a six-week season
  is one copy edit and none in the check.
- **Each row shows the dates its attributes claim.** The `data-*` dates and the two
  human-readable cells beside them are one fact written twice, and the paragraph
  under Maintenance Notes has always told a maintainer to keep them in step by hand.
  Nothing enforced it, and the check above would have been satisfied by whichever
  half happened to be right.
- **Every bye falls on a league night inside its own season.** The first check counts
  byes by reading month-day tokens out of the bye cell, so a bye typo'd onto a
  Tuesday, or onto a date outside its season, still counts as one token and still
  balances the arithmetic. The table would go on telling a player to skip the wrong
  night with every check green. The bye cell carries no year, so the year is taken
  from the season the bye sits in, trying both ends because a winter season can
  straddle December.

**The table is selected by class token, not by one regex reaching from `<table` to
`league-table`.** Any such pattern has to cross the opening tag's `>`, so it does not
actually constrain the class to the table it started at, and a second table added
above this one would silently redirect all nine checks at the wrong rows.

**`scheduleRows()` counts the `<tr>` in the tbody and fails if any of them lacks
`data-start`.** It selects rows *by* that attribute, so without the count a row
that lost it was not a failure, it was a smaller set: #63 review deleted
`data-start` from the Fall 2026 row and every check above went green over the five
rows that were left, reporting a whole season as though it were not there. The browser's own `tbody tr[data-start]` selector drops
that row too, while the bundle still appends the Status header, so the page ships
a column the row has no cell for. **Any check that selects its subjects by an
attribute has this hole**, and the repair is always to assert the count against
something that does not depend on the attribute.

Still unchecked, deliberately: **nothing ties the other "eight-week" claims to the
`Cost:` line.** The hero, the three description tags, the JSON-LD and the FAQ each
state the season length independently, and the checks above read only League Info.
The pitch check pins the description tags to each other, but a hero rewritten to
"nine-week" against a League Info still reading "eight-week" would pass everything.
That is the same defect class this section exists for, one level up.

## Colour contrast

`--amber-dark` means "you can act on this today": the hero note and the
Registration open row. The row's colour rules are scoped as `.league-table
td.season-status--*` because `.league-table td` sets every cell's colour and
outranked the bare status classes: until the polish pass after #100 the open row
rendered `--ink-soft`, In progress lost its green, and the contrast sums below
stayed green, because they read the token and not the rule that applies it.
Nothing checks that the rule wins; a browser does. It is text at 14px, so it needs 4.5:1 against both
`--cream` and `--white`, and `npm run smoke` computes the ratios from the built
stylesheet and fails below that. It shipped at 3.5:1, which made the single most
actionable sentence on the page the hardest to read, and no other check could see
it: the markup stays valid and the text stays present, it just stops being
legible.

The footer link added in #46 is checked the same way. It is 0.85rem on `--ink`, so
it also needs 4.5:1, and the check resolves whichever custom property
`.footer-links a` names rather than hardcoding a colour, so recolouring the link is
enough to re-run the sum. `--cream` gives 15.95:1.

The hero subs line added in #51 is checked the same way again, both halves of it:
`.hero-sub-cta` at `--ink-soft` and `.hero-sub-cta a` at `--court-green`, on
`--cream`, at 0.9rem. `--court-green` clears it at **4.94:1**, which is not much
room, so that rule restates its colour rather than inheriting from the base `a`
rule purely so the check can resolve it.

### The eyebrow pills, and why one of them needed its own check

The three checks above all read the built stylesheet, and #60 was the colour that
proved a fourth surface existed which none of them could reach. `.hero-eyebrow`
and the 404 page's `.eyebrow` both put `--amber` on an `--amber-light` pill, which
is **2.44:1**: not merely under the 4.5:1 their 0.85rem text needs, but under even
the 3:1 that large text gets. Both are now `--amber-dark`, at **5.31:1**. That is
the same darkening the comment beside `--amber-dark` in `css/style.css` records,
arriving at the two places it never reached.

`--amber` survives, and is now used exactly once, as the `border-left` on the
callout. It is a border, not text, so no contrast rule applies to it.

The two checks share `ruleContrast`, which differs from the three above in
resolving **both** sides from the custom properties the rule itself names. The
subs check has to hardcode `--cream` because `.hero-sub-cta` sets no background
and inherits the hero's; a pill sets its own, so hardcoding would only invent a
second copy to keep in step.

**The 404 half cannot be checked against the stylesheet, and that is the point.**
That page carries its own copy of the palette so it still renders when the hashed
stylesheet is the thing that failed, so there is no stylesheet for a check to
read. Its check reads the page's own inline `<style>`, tokens included, and
judges the pair on the values that page actually ships. Point its `--amber-dark`
at the old `#c26f06` and it goes red at 3.43:1 while the homepage stays green,
which is what a copied palette drifting looks like.

### The copied palette is now held to the stylesheet, and until #67 a comment asked

Parity between the 404 palette and `css/style.css` used to be listed here as not
adopted: the comment at the top of `404.html` asked a maintainer to keep the
eight copied tokens in step by hand, and nothing enforced it. That is the trap
this file names in four other places, and #67 closed it.

**All eight agreed when the check went in**, which is the reason to add one then
rather than later. It ships as a guard, green, instead of arriving beside a fix
and proving nothing.

The copy is permanent and cannot be refactored away. `404.html` carries its own
styles precisely so it renders when the hashed stylesheet is the thing that
failed, so it can never link or `@import` the real palette. A check was the only
option.

**Parity and contrast are different questions and must not be merged.** The
check above asks whether a pair is legible; this one asks whether the two files
agree. A token that drifts to some other perfectly legible colour passes
contrast and fails parity, and contrast is blind to the six tokens the eyebrow
does not use at all. Two pairs on that page have little headroom, `--ink-muted`
on `--cream` at 4.99:1 and `--white` on `--court-green` at 5.27:1, so lightening
either token in `css/style.css` alone leaves the error page on the old value,
and doing it in `404.html` alone drops that page under 4.5:1 by itself.

**It iterates the 404 page's tokens, not the stylesheet's.** The stylesheet
declares the whole type, shadow, spacing and radius scale on top of a wider
palette, so comparing the other way would demand the error page carry the entire
design system. The subset is deliberate. `rootTokens` reads the **first**
`:root` block, because the stylesheet reopens `:root` in media queries to shrink
its layout tokens, such as `--section-pad` and `--header-height`; none of those is
a colour and none is copied, so that only decides which value wins for an overridden
token.

Three things the parser has to keep doing:

- **`#ffffff` and `#fff` compare equal.** Whether the 404 block is minified is
  Vite's behaviour rather than a decision made here: Vite 8.3.0 added minification
  of inline `<style>` blocks, which 8.2.0 left verbatim, so `404.html` says
  `--white: #ffffff`, `dist/404.html` says `--white:#fff`, and today the two halves
  of one palette arrive spelled alike. The normalising stays in case that behaviour
  changes, because a block back to verbatim must not read as a drift. `--white` is
  the only token that shortens today, so comparing raw text would report that one, and any token added
  later with a short form would join it. Named rather than hidden: minification
  also rewrites `rgba()` to eight-digit hex. It does so on both sides today, but
  against an unminified block a token copied in longhand would fail as a spelling
  difference. All eight are bare six-digit hex, and that failure would be red with
  both spellings in the message, not a silent pass.
- **Comments are stripped before the declarations are matched.** The only
  boundary in front of the first declaration is the start of the block, so a
  comment sitting there pushes it past the anchor and it drops out of the map,
  leaving the check reporting `ok` over seven of eight tokens. With the block
  minified no comment reaches this parser: a plain comment and a `/*! */` one both
  disappear from inside `:root`, and the only one that survives is a `/*! */` at
  the very top of the `<style>`, which sits outside the block. The strip stays for
  the same reason as the normalising above. If that behaviour changes, a comment
  at the start of `:root` reaches `dist/` again, and `css/style.css` opens its own
  `:root` with `/* Palette */`, so that is a plausible edit and not a
  hypothetical. Review of #67 caught it in the first pass, and the
  pre-strip parser was confirmed green against a drifted `--cream`.
- **The empty list cannot pass vacuously.** The token list is derived by reading
  a `:root` block out of an HTML file, so a rewritten `<style>` block empties it
  and a `forEach` over nothing pushes no problems. The check asserts its own
  floor before looping.

**The minifier can remove a declaration, not only respell one.** `404.html` writes
`min-height: 100vh` and then `min-height: 100dvh`, and `dist/404.html` ships only
`100dvh`. Vite's default `build.target`, `baseline-widely-available`, is chrome111,
edge111, firefox114, safari16.4 and ios16.4, and `cssTarget` inherits it. Lightning
CSS drops the `100vh` fallback under those targets and also with no targets at all,
and keeps both lines if one browser older than `dvh` is in the target set. A browser without `dvh` therefore loses
the page's vertical centring, which is cosmetic and accepted, and matches
`css/style.css`, whose mobile drawer already uses `height: 100dvh` with no fallback.
A render comparison in a current browser cannot see this, because that browser uses
the `dvh` line either way.

A second check requires `404.html` to declare **exactly** the tokens it uses.
#60 removed `--amber` from that block when the eyebrow stopped using it, and
nothing would have caught it staying: an unused token is one more line for the
parity check to hold in step for no benefit, and it is the copy most likely to
drift, because no rendered pixel changes when it does. The reverse is sharper
and is why this is set equality rather than a scan for leftovers. A token the
page uses but never declares resolves to nothing, so `color` goes black and
`background` goes transparent. The page still renders, which is the whole point
of it carrying its own styles, it just renders wrong. That half also derives its
count from the `var()` calls rather than from the `:root` regex, so it fails by
name when the block empties.

Still not adopted, deliberately: **nothing checks the non-colour half of that
file**. The fallback font stacks in `404.html` are copied from the ones
`css/style.css` declares behind DM Serif Display and DM Sans, and the comment
above them is still all that asks for those to stay in step.

### Links are underlined by default, and until #90 each context had to ask

The contrast sums above cannot see this one. The link to the club page in "Off the
court" was `--court-green` in a paragraph of `--ink-muted`, which is 1.01:1, so colour
was its only cue and to a reader who cannot see the hue it was not a link at all
(WCAG 1.4.1). The base `a` rule stripped the underline and every prose context had
to put it back, and `.feature p` was the one that did not. No check could read
that, because the markup was valid and the text was legible.

The default is flipped rather than the one context patched: the base `a` rule now sets
the underline, in `css/style.css` and in `404.html`'s inline block, so a new prose
context is right with no CSS at all. **The base rule carries no
`text-decoration-color`, deliberately.** The house tint on the prose contexts is
`rgba(26, 122, 92, 0.3)`, and moved to the base it would leak onto `.footer-links a`,
which is cream on `--ink` and sets no decoration colour, leaving that underline close
to invisible. `currentColor` is right on any background, so the default stays safe in
a context that does not exist yet. The tint stays with the contexts.

**`links keep their underline unless a named rule opts out`** does not model the
cascade, and that was a choice. With underline as the default, a selector parser with
specificity and source order would be a lot of code in a dependency-free script,
and could go red on an unrelated CSS edit. The check holds the default instead: each
stylesheet's base `a` rule must set an underline, and missing is a failure, not a pass.
Every rule that removes the underline has to name only selectors in
`UNDERLINE_OPT_OUTS`, each with a stated reason, so a new opt-out goes red and has to
be added by hand. That is the `MINIMUM_EXPECTED` reasoning: editing that const is what
puts the decision in front of a reviewer. A stale entry goes red too. A link in a `<p>`
or `<li>` may not carry a class the list names, so `.btn` cannot be spent on a sentence.

**Removal means anything that is not the word `underline`**, not only `none`, because
a bare colour or `line-through` in the shorthand resets the line as well. `var(...)` is
stripped before that test, or `var(--no-underline)` reads as an underline. The print
block is dropped first, because it is `a,a:visited{text-decoration:underline}` and read
as-is it satisfies a screen check. Width queries stay in, so a mobile-only removal is
seen. The floor for the prose half counts links inside `<main>` only: the partials put
seven links in a `<p>` or `<li>` on every content page, so counted across the whole page that
floor could not fire.

**Deleting `.feature p a` leaves that link underlined, and the check green, and that is
correct.** The rule adds weight and the tint. The base rule is what distinguishes the
link. A new prose link in a `<td>` or a `<div>` is green for the same reason.

Still unchecked, deliberately. A cascade model would have caught the first two of these.
Neither container holds prose today:

- **A prose link inside an allowlisted container.** The prose half reads classes, and
  `.page-actions a` and `.nav-links a` opt out by ancestor, so a sentence with a link
  added to either stays plain and green. `.page-actions a` covers every link in that
  container, not only the buttons it was written for.
- **A rule that wins for a different reason.** Nothing here reads specificity, so a
  broad allowlisted selector beating a narrower underline is not modelled.
- **A `.btn` link outside a `<p>` or `<li>`.** A sentence in a `<td>` or a `<div>`
  is not read by the prose half. Nested lists are not read to their end either: a
  link after an inner list, before the outer `</li>`, is missed.
- **`text-decoration-color: transparent`, a zero `text-decoration-thickness`, or an
  inline `style=` on the anchor.** None of these is a removal to this check.
- **Links written by JavaScript.** `js/app.js` creates only `th` and `td` today.
- **An allowlist entry alive in one stylesheet covers the other.** Deleting `.btn`'s
  `text-decoration: none` from `404.html` alone underlines that button, and the
  `css/style.css` rule keeps the entry from going stale.

Three more are holes in the check itself, found by review after it had already been
rewritten once. The decision was to record them rather than rewrite it again. Each
was confirmed by a run with smoke at exit 0, and none affects the site as shipped:

- **`anchorAttribute` reads a ` class=` inside another attribute's value.**
  `<a title='the class="x" page' class="btn" href="...">` in a `<p>` reads as class `x`,
  so `btn` is never compared and a colour-only link passes.
- **A print-only media query with a comma in it is read as a screen rule.** The comma
  exclusion exists so `@media print, (max-width: 768px)` is not dropped whole, and it
  keeps every query list, so by reading that repair was not purely tightening. `@media print and
  (orientation: landscape), print and (orientation: portrait) { a { text-decoration:
  underline; } }` then satisfies the base rule check when the base declaration has
  been deleted. No link ends up colour-only, because the browser default underlines
  and writing `none` on the base goes red through the allowlist. What is lost is the
  requirement that the base rule state the underline.
- **The single-class floor fires only when no such entry remains**, not when `btn`
  alone drops out. Respelling `.btn` as `:where(.btn)` in both stylesheets and in the
  list stays live and unread, so `class="btn"` on a prose link passes. It takes a hand
  edit to `UNDERLINE_OPT_OUTS`, which is where a reviewer sees it.

## Copy style

The league's pitch is that it is the human alternative to disorganized corporate
leagues, so the copy should not read like a corporate league wrote it.

- Sentence case for headings. The `h1` is the exception: it is a wordmark.
- Headings carry search language as well as voice. The About `h2` names the city and
  the format; "Built by players, for players" moved into the lead paragraph rather
  than being cut, because a heading that tells a search engine nothing is a wasted
  slot. A smoke check fails if no `h2` names St. Louis, or ladder.
- No em dashes. En dashes only in numeric ranges (`Apr 12 – Jun 7`, `6:00–8:00 PM`),
  never as a general separator.
- Straight quotes and apostrophes. The pitch uses `St. Louis'`, not `St. Louis's`,
  and it is the only possessive form of the city on the site.
- **Prefer a number to an adjective.** "$50 for eight weeks" beats "affordable".
  **The pitch line is the standing exception**, chosen by the league and worked in by
  #54: "One of St. Louis' largest and most affordable indoor pickleball ladder
  leagues." Both "largest" and "most affordable" are exactly the adjectives this rule
  argues against, and the numbers are available: the roster was 56 players on
  2026-07-31, and the fee is $70. It stays as written anyway, because it is the
  league's own claim about itself and not a description this repo gets to tune. Do
  not quietly rewrite it into a roster count or a price. A smoke check now requires
  it verbatim in the hero, the description tags and the JSON-LD, so a rewrite fails
  the build rather than shipping.
- Prefer `is` and `has` to `serves as`, `offers`, `features`, `fosters`.
- Descriptive link text. Never "click here", which reads as nothing at all in a
  screen reader's link list.
- Watch for lists of exactly three, and for adjective pairs bolted to abstract
  nouns ("welcoming and supportive environment").
- Do not flatten every register. The blunt voice in the substitute rules is a real
  human voice and should stay.

## Deployment

Push to `main` deploys to <https://www.gatewaysmash.com> automatically. Render is the
origin host and Cloudflare fronts it. Nothing in this repo triggers the deploy, so do
not add a deploy workflow. See [README.md](README.md) for the full description.

### Security headers: which is set where

None of this is visible from `dist/`, and only the Worker half is in this repo. #91
split it in two: the Worker half is in code and reaches production only through `npm
run deploy` in `worker/`, and the rest needs the dashboards.

| Header | Static site | `/join` |
| --- | --- | --- |
| `Strict-Transport-Security` | Live, measured on 2026-11-08 as `max-age=15552000`, with no `includeSubDomains`. Cloudflare, SSL/TLS > Edge Certificates. No `preload` until every subdomain is confirmed on HTTPS | Same zone setting. The Worker must not send it |
| `Content-Security-Policy` | Live, measured on 2026-11-08. The Render dashboard, the static site's headers | `html()` in `worker/src/index.js`. The 302 sends none: nothing renders from it |
| `Referrer-Policy` | Live, measured on 2026-11-08. Render | `COMMON_HEADERS`, `no-referrer` |
| `Permissions-Policy` | Live, measured on 2026-11-08. Render | Not sent. Turnstile's needs are undocumented |
| `X-Content-Type-Options` | Already sent from behind Cloudflare on pages and the 404. Whether Render does this by default or a dashboard entry does it is not visible from here | `COMMON_HEADERS` |

The Worker sending HSTS would set it on production at the next deploy, as a side
effect of a code change, and a browser remembers it for the whole max-age, so it stays
a zone decision. A test pins its absence.

**The Worker's CSP is the riskiest header on the site.** It is the only one that can
stop a visitor reaching the group, and it can do that with every check green. Chrome
applies `form-action` to the redirect after a POST, not only to the POST, so
`form-action 'self'` alone kills the 302 to the invite: measured in Chrome 157 on
#91 as `net::ERR_ABORTED`, the target never requested, the visitor left on `/join`.
The Worker has already answered a good 302 by then and logs nothing. **Any edit to that
policy, to `inviteOrigin`, to the challenge page's script, or to where `INVITE_URL`
points must re-drive the POST-then-302 in a real browser**, against a cross-origin
target, because `node --test` has no browser to apply it. The test keys and a local
echo server are enough for a policy, `inviteOrigin` or script edit. A change to where
`INVITE_URL` points also needs one real pass through `/join` on production, because no
local run can prove a real target. Firefox does not enforce this, by public report, so a pass there
proves nothing.

So the origin goes in `form-action`, and it is **derived from `INVITE_URL` at request
time**, not written down: `gate.test.js` bans the host from `worker/src`, and a rotated
invite on another origin needs no code change. Only the origin: the invite code stays
out of the policy, and only the `Location` of a passed POST carries it.
`new URL(...).origin` is not validation, because the parser passes
`;`, `'`, `"` and `,` through from a host into `.origin`, so a shaped secret could write
a new directive. `SAFE_ORIGIN` holds the result to a plain host and `SAFE_PROTOCOL` holds
the scheme, which is a separate check because `blob:https://x.example/a` reports a clean
`https` origin. Anything else falls back to `form-action 'self'`. `inviteOrigin` must
never throw, because `GET /join` is
built inside the outer `try` and a throw would turn a bad secret into a 502 on the page
itself.

**One origin is what the design covers.** A target that redirects again, such as a
`wa.me` link or a shortener, has its second hop blocked, and an `INVITE_URL` that falls
back has the 302 itself blocked when it points at another origin. The page's `securitypolicyviolation` listener is what stops that being
silent: it shows the help text on `form-action` and only on `form-action`, because a
blocked Cloudflare script on a healthy page must not. If the join flow stalls, check
that first. The timer cannot do this job, since `done()` has already set `solved`.

**The Worker uses a hash and a nonce, for two different scripts.** Our inline script and
style never change per response, so they are allowed by hash, and the constants are in
`index.js` because `crypto.subtle` is async and `html()` is a synchronous exit. A test
recomputes both from the rendered page and prints the right value, so editing either
block without its hash goes red. The nonce is for Cloudflare: JavaScript Detections
injects an inline script into every HTML response, carrying the ray ID, so no hash can
allow it, and Cloudflare's docs say it reads a nonce from the CSP response header and
stamps its scripts with it. No element of ours carries the nonce. `'self'` and
`connect-src 'self'` are there for the same script, which is why a failure page has a
`script-src` at all when it has no script of its own. A failure page still names no
Turnstile host, no script hash and no form target. `wrangler dev` does not inject
anything, so **no local run can show this half**. A simulation with the captured snippet
ran clean with the nonce on both the outer and the iframe's inner script, and a blocked
script cost one console error with the join still working.

Turnstile's own requirement is `https://challenges.cloudflare.com` in `script-src` and
`frame-src`. `no-referrer` did not change the state the widget reached, which needed
measuring because the test keys skip hostname checks: with the real site key, a mapped
allowed host reached `before-interactive` with and without a Referer, and an unlisted
host got `110200` both ways. Headless Chrome stops there, so a real-key solve is unproven
and is a production check.
`no-referrer` also makes the form POST send `Origin: null`. Nothing reads that today,
and a future Origin check or a Cloudflare rule keyed on it would reject every visitor.

**The season reports were written to the policy, after shipping without it.** They first
went out with inline `<style>` and `<script>` and rendered as unstyled text with every
check green, because this section still called the policy unapplied and no local run
sends it. Confirm the live policy with `curl -sSI` rather than from this file, and test
a page against that exact header. See "Season reports are unlisted on purpose" under
Pages for how they comply.

#### The static-site values

Pending the JavaScript Detections decision below, and set as one `/*` entry per header
in Render. These were verified on every page of a locally served `dist/`, 404 included:
no violation, with fonts, icons, the manifest, the mobile nav and the schedule status
all working. Local serving has no Cloudflare injection, so that result does not cover
the decision below. Those values have since been applied in the dashboards; the policy measured live on
2026-11-08 is the one below.

```
Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self' 'sha256-GiPXCak+KdJvuvkrSBZEyjMMOFeGcP8Wjp7A54C4BmY='; img-src 'self'; font-src 'self'; manifest-src 'self'; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
```

- `default-src 'none'`: anything not named below is refused, which is what makes a new
  third-party subresource fail loudly in the browser as well as in the smoke check.
- `script-src 'self'`: the hashed module. Also Cloudflare's same-origin
  `email-decode.min.js`, which Email Obfuscation injects on `/` and `/code-of-conduct/`
  and without which those addresses read `[email protected]`. JSON-LD needs nothing:
  a data block is not a script.
- `style-src 'self'` plus one hash: the hashed stylesheet, and the inline `<style>` in
  `404.html`, which has to stay inline so that page renders when the stylesheet is what
  failed. Render serves that file for any missing path, so a per-path header cannot give
  it a looser policy.
- `img-src`, `font-src`, `manifest-src`: the icons, the self-hosted woff2, and
  `site.webmanifest`. All same-origin, per the no-third-party rule under Build.
- `connect-src 'self'`: nothing on these pages needs it today. The bundle's
  module-preload polyfill calls `fetch` only in a browser without modulepreload support
  and only for such a link, and no page has one. Cloudflare's injected script needs it if
  that script is allowed to run. `'self'` is the value verified, and it opens nothing
  off-site.
- `form-action 'none'`: no page has a form. The Join links are plain links to `/join`.
- `base-uri 'none'`: no page has a `<base>`, and a stray one would repoint every relative
  URL.
- `frame-ancestors 'none'`: no page here is meant to be embedded. The replacement for
  `X-Frame-Options`, which is why that header is not on the list.
- `Referrer-Policy: strict-origin-when-cross-origin`: the value #91 asks for. Every
  outbound link in `dist/` already carries `rel="noreferrer"` and sends no referrer, so
  this is only the default for a link that omits it: the origin, not the page path. `/join` is
  stricter, because a redirect to the invite has no use for a referrer at all.
- `Permissions-Policy`: the bundle uses none of those features, so a script that ever
  landed here could not ask for them.

**Render, not a Cloudflare Transform Rule**, because Render's headers apply only to what
Render serves, so `/join` keeps its own policy. Cloudflare's docs read for #91 do not
settle whether a response Transform Rule would overwrite a Worker's header, and they warn
that a sitewide CSP rule can break Cloudflare's challenge pages. `render.yaml` can also
carry headers, and this repo has none. Render's headers are a dashboard setting nothing
in this repo can see, so confirm them with `curl -sSI` on a page and on a missing path.

**The JavaScript Detections decision.** A fixed header has no per-response nonce, and
the injected script cannot be hashed, so this policy logs one violation per page while
the zone injects it, and #91's "no console CSP violations" cannot be met until one of
these is chosen. Which product injects it on this zone is a dashboard fact not visible
from here. Under Bot Fight Mode the docs say it cannot be disabled and describe no way to
scope it by path, and they do not say that turning Bot Fight Mode off removes it, so
confirm with `curl` afterwards. Under Super Bot Fight Mode or Enterprise Bot Management
the docs make it a separate setting, which changes what the first option costs.

1. **Turn off what injects it (recommended).** For Bot Fight Mode that means the whole
   feature. A clean console and the strictest policy, on a site with no login and no
   payment form. Turnstile still gates `/join`.
2. **Keep it and accept the console error.** The script is blocked, so the feature stays
   on while losing its signal.
3. **Add `'unsafe-inline'` to `script-src`.** A clean console, giving up most of what
   the CSP is for. Cloudflare discourages it.

A constant nonce in a fixed header is not offered: a nonce that never changes is a
password in the page source. Cloudflare's JavaScript Detections page also says it does
not inject when the origin sends `Cache-Control: no-transform`. That was not measured,
its docs list the same directive as switching off Email Obfuscation, and it is not one of
the options above.

**The 404 hash can go stale, and nothing in this repo can see it.** Editing that
`<style>` changes the hash, the dashboard keeps the old one, and the error page goes
unstyled with a console violation. That is a cosmetic failure on a page few reach, which
is why it is a hash rather than `'unsafe-inline'` in `style-src`, and no smoke check
compares it: that would assert prose. After editing that block and building, recompute:

```sh
node -e "const m=require('fs').readFileSync('dist/404.html','utf8').match(/<style>([\s\S]*?)<\/style>/);console.log('sha256-'+require('crypto').createHash('sha256').update(m[1]).digest('base64'))"
```

## Integrations & Contact

- **Community Chat:** WhatsApp. Every link to the group points at `/join`
  (`index.html`, `faq/index.html`, `subs/index.html`, `members/index.html`), never at the
  invite itself. `/join` is not a page in this site: the `join-gate` Cloudflare
  Worker in `worker/` owns that route, shows a Turnstile challenge, and
  302-redirects to the invite, which exists only as the Worker secret
  `INVITE_URL`. **The invite URL must never appear in this repo or in `dist/`**,
  and two smoke checks enforce it: no built file may contain `chat.whatsapp.com`
  or `wa.me/`, and each of those four pages must carry a `/join` link. The
  links have no `target="_blank"` so the challenge opens in the same tab, and
  `robots.txt` disallows `/join`. Nothing in the site may claim `/join`: no
  `join` file or directory, and no Render redirect or rewrite rule for it.
  Because the invite is no longer an outbound link, `npm run check-links` cannot
  see a revoked one; rotating it is `npm run secret:put -- INVITE_URL` from
  `worker/`. Every error status from `/join` is an HTML page with a retry link, a home
  link and `info@gatewaysmash.com`, and fails closed: a 502 when siteverify is down
  or a secret is unset, a 403 when a token is rejected or was minted on another
  hostname, a 405 or 400 for a bad request. The Worker's tests hold those pages to
  the address `index.html` publishes. Cloudflare's Email Obfuscation is on for this
  zone, and Cloudflare's docs exclude Worker-generated HTML from it. All HTML goes through `html()` in
  `worker/src/index.js`, but the 302 does not, so a response header belongs in
  `COMMON_HEADERS` there, which both exits use, and in `html()` only if it means
  nothing on a redirect. See "Security headers" under Deployment.
- **Global Pickleball Network:** registration and the ladder. The club page is the
  site's one `sameAs` target and is linked from `index.html:127`; the `/register/`
  URL is a separate, action-shaped link and is not an identity claim.
- *Note:* GroupMe was historically used but removed completely.

## The worklog is closed, and closing it was the repair

`WORKLOG.md` recorded issue work from #3 through #61 and stopped there, while going on
opening with the sentence "A running record of issue work" through five more merged
issues: #62, #63, #67, #69 and #70. That is the failure this file names everywhere
else, arriving in the documentation itself. It read as coverage while doing
nothing, and a reader asking whether the price checks had been looked at before was
met with 1,577 lines of careful per-issue history with nothing in it about them.

#76 closed it rather than backfilling it. The reasoning is worth keeping, because
backfilling is the repair that looks more diligent:

- **Nothing referenced it.** Before #76, `git grep -i worklog` over tracked files
  returned exactly one hit, the title inside `WORKLOG.md` itself. No documented
  workflow ever asked anyone to update it, which is the likely reason it stopped,
  so a backfill that changed nothing else would have stopped again. The bullet in
  Project Structure above is now the only tracked pointer to it, and it points at
  a closed file rather than asking for entries.
- **Its content is already carried twice.** This file holds the durable "why it is
  built this way" narrative and has grown over exactly the issues the worklog
  stopped covering, including the "Still unchecked, deliberately" paragraphs that
  were the worklog's own "left undone" half. Pull request bodies hold what changed
  and how it was verified, and GitHub indexes and preserves them.
- **It had a second unkept promise that predates it stopping.** All ten
  `Merge commit:` fields in the file read `pending` and not one was ever filled,
  including in entries written while it was being actively maintained. A backfill
  would have added a standing obligation to a file that had already dropped one
  while someone was writing in it.

**Nothing enforces the closure and nothing should.** The retired header states a
completed fact about a file no code reads and `dist/` does not carry, so there is
no ongoing obligation left to drift from. That is the real difference between the
two repairs, and it is the reverse of the usual lesson here: backfilling would have
created the hand-maintained duty that then needs a check, which is the trap the rest
of this file exists to close. A check on the closure would assert prose about prose,
and `scripts/smoke-build.js` asserts against the shipped site.

Whether `docs/` should be tracked or gitignored is deliberately untouched. Plan
files from `/work-issue` sit there as permanent untracked noise in `git status`,
which #76 named and left for its own issue.

## Maintenance Notes

The most frequently edited part of the site is the **League Schedule**.
- **Location:** `index.html`, around line 155 under `<h2>League schedule</h2>`.
- **Task:** Update the `<tr>` rows within the `<tbody>` table with the dates, matchups, and times for the current season.

Each row's `data-start`, `data-end` and `data-registration` attributes are the
**single source of truth for four separate things**: the row's own status label,
the callout above the table, the hero at the top of the page, which names the next
joinable season and states both which season is being played and when
registration opens, and whether the hero offers a sub spot at all. A row edited
here changes the button a visitor sees before they have scrolled at all. Keep the
`data-*` dates and the human-readable dates in the same row in step; only the
`data-*` ones are read by code.

Since #58 and #63 that last sentence is enforced rather than merely asked for, and
a new row has to satisfy nine things or the build goes red. Four are about the
dates: every `data-*` value is a real calendar date, the season starts and ends on
a league night, it plays exactly the number of weeks the League Info `Cost:` line
sells, and its cells show the dates its attributes claim. Four are about the row
being the season it claims to be: its registration window opens before its own
first night and nearer to its own start than to any other row's, its name states a
year its dates fall in, no other row shares that name, and it does not overlap
another season. The ninth is that any bye falls on a league night inside its own
season. A row that fails the first of those is not merely unchecked, it is
unreadable, and `js/app.js` now gives it no status rather than a wrong one. The
week count is counted from the dates, so **a season is lengthened or shortened by
moving `data-end`, not by editing the copy**; changing the sold length means
editing the `Cost:` line, and then every row has to match the new number. See "The
rows the page ships are now checked" above for what each one caught.

The rows do not have to be in chronological order, and `js/app.js` picks the next
season by comparing start dates rather than by taking the first row. Adding a
season at the top is safe.

Registration has opened one month before the season starts on every row, Winter
2027 included now that it reads Dec 10, 2026 against a Jan 10, 2027 start. **That
rule is still unchecked, deliberately**, for the reason at the end of the next
paragraph.

What #63 added instead are two weaker rules: a window
opens **before** its own first night, and it is **nearer to its own start than to
any other row's**. Between them they catch the two ways this actually goes wrong,
a window opening after the season has begun and a date left behind from the row
it was copied out of, without anyone having to decide how far ahead registration
ought to open. Keep it that way. A check that hardcodes an interval is a second
place to edit when the league changes its practice, and the one that gets
forgotten.

> **CRITICAL RULE FOR AI ASSISTANTS:**
> Whenever a change alters the tech stack, an integration (e.g., WhatsApp), or the project layout, this `CLAUDE.md` file MUST be updated in the same commit to prevent it from drifting from reality.

## Git exception for /work-issue

When executing the /work-issue workflow, Claude may run `git commit` and `git push`
on `issue-*` feature branches only. Never commit or push to the default branch, and
never commit or push outside a /work-issue run. The global no-commit policy applies
in all other circumstances.

The grant is deliberately narrow, and each half of it is doing work. It is scoped to
`issue-*` branches because that is the only place /work-issue creates commits, and
every one of them reaches `main` through a pull request that a human merges: the
exception buys the workflow the right to prepare a branch, not the right to release.
Pushing to `main` **is** the deploy on this project, per the Deployment section, so
the default-branch half of the rule is what keeps an agent from shipping to
production without review.

It exists because the workflow's own instructions cannot grant it. User instructions
outrank skills, so a skill cannot write itself a permission the user's global policy
withholds, which is why this block lives here rather than in the skill. Without it
/work-issue still runs every phase and stops before committing, handing the finished
branch over with the commands to ship it.

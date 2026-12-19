# Architecture and design

`/` is the restored SLITHY.NET home page, `/sasakiuri/` is the personal page, and `/sasakuri/diary/` is the diary that
archives public posts from X. Next.js generates static files that are deployed to GitHub Pages while keeping the
existing appearance and URLs.

## Page generation

The site uses the Next.js App Router and React Server Components and generates static files with `output: "export"`.
Diary search and pagination use a Client Component. Without JavaScript, the latest 50 posts and the yearly archive pages
remain readable.

The Service Worker registration code is an inline script generated from the site contract. Image dimensions are checked
at build time, and the original WebP files are served. No image conversion server is used.

```text
src/app/(slithy)/layout.tsx
  └─ page.tsx ── restored SLITHY.NET home page

src/app/(personal)/sasakiuri/layout.tsx
  ├─ StructuredData ── siteConfig
  ├─ ServiceWorkerRegistration ── public/sasakiuri/sw.js
  └─ page.tsx
       └─ HomePage
            ├─ siteConfig
            └─ ExternalLink

src/app/(diary)/sasakuri/diary/page.tsx
  └─ DiaryPage
       └─ DiaryExplorer ── latest 50 posts → full search

src/app/(diary)/sasakuri/diary/[year]/page.tsx
  └─ DiaryPage ── yearly archive page
       └─ src/content/diary.json

src/app/(diary)/sasakuri/diary/search-index.json/route.ts
  └─ id, publishedAt, text

src/app/(diary)/sasakuri/diary/feed.xml/route.ts
  └─ latest 50 posts → post links in yearly archive pages

scripts/browser/export-x-diary.js ── rendered DOM → JSON
scripts/import-diary-browser-export.mjs ── JSON → src/content/diary.json
scripts/update-diary.mjs ── FxEmbed → src/content/diary.json
```

Separate root layouts set the document language, metadata, and CSS for the English restored SLITHY.NET home page and for
the Japanese personal page and diary. The HTML and favicon of the restored SLITHY.NET home page were rebuilt from
Wayback Machine captures and are kept in this repository. Pages do not connect to the Wayback Machine when they are
displayed.

## Site contract

URLs, display text, image dimensions, the PWA scope, and published files are defined in `config/site-contract.json`.
`siteConfig` loads the subset of those settings that the personal page uses. `HomePage` handles rendering, and
`ExternalLink` sets `noopener noreferrer` on external links.

The settings are validated at the following points.

- Application: Zod strict schema
- CI: checked against JSON Schema draft 2020-12 with Ajv
- After the build: HTML and related files are read back and checked against the settings
- Just before deployment: checked against the saved hashes with Node.js standard APIs

Canonical URLs, the site origin, and external HTTPS URLs are each a distinct type. Directories, published files, and
build artifact paths are distinct types as well. Processing stops if it detects an invalid setting, a file outside the
PWA scope, or a duplicate social link. All loaded settings and their child objects are frozen to prevent changes at
runtime.

## Diary retrieval and storage

`Update diary` calls the public FxEmbed API every day at 00:23 JST. It uses no API key or X credentials. It checks the
author's ID and account name against fixed values and confirms that the timestamp derived from the X post ID matches the
timestamp from the API. Posts by other users, reposts, and the text of quoted posts are not stored.

It requests 20 posts per page and fetches up to 10 pages, stopping at the end or at a page made up entirely of the
owner's already-saved posts. Finding a single pinned post does not stop it. Saving is aborted if it detects a cursor
loop, mismatched text for the same ID, the page limit, or a network failure. The diary is updated by `rename`-ing a
temporary file only when all fetching and validation succeed.

For the initial import of past posts, IDs and text are exported from the DOM rendered in a logged-in browser. The import
validates the account, format version, generation time, post count, and fields. External images and scripts are not
imported.

Posts are stored in `src/content/diary.json`. Duplicate post IDs, URLs, timestamps, and newest-first ordering are
validated both on update and at build time. React escapes the text when it is rendered to HTML.

## Diary display and search

The diary top page shows the latest 50 posts, and all posts are split into static yearly archive pages. The top page
links to each year, and each yearly archive page has a monthly table of contents, permalinks to each post, and a
canonical URL for that year. Both the top page and the yearly archive pages have a link that skips to the main content
and a link back to the top of the page.

To keep HTML and React Server Components data from concentrating in a single file, the following size limits apply.

| Target           | Limit           |
| ---------------- | --------------- |
| Individual file  | 307,200 bytes   |
| Total HTML       | 1,310,720 bytes |
| All static files | 5,242,880 bytes |

The diary adds about 40 KB of output a month, so the total limit leaves room for about two years of growth.

After the page loads, it fetches `search-index.json` from the same site and switches to full search. The index contains
only post IDs, publication timestamps, and text. The browser also validates the count, fields, format, duplicates, and
chronological order. If fetching or validation fails, the latest 50 posts stay visible and a reload button fetches the
index again.

Search uses NFKC normalization, AND matching across multiple terms, exact matching, edit distance, and subsequence
matching. Terms containing digits only match exactly, to avoid false matches with dates. Results are sorted by relevance
by default, or newest first when the query is empty.

While the user types, up to 5 query suggestions of 3 words or fewer are built from relevant post text and shown in a
`select` right after the search field. No heading or list padding precedes the suggestions. They can be operated with
the mouse, the up and down arrow keys, Enter, and Escape. A selected suggestion is placed in the search field, and
matching terms are highlighted in the post text with `mark`.

Search also supports exact phrases in quotes, exclusion with a leading `-`, and conditions separated by `OR`. No
suggestions are shown while this syntax is being typed. Results can be filtered by year and by start and end dates.
Results can be sorted by relevance, newest first, or oldest first. The page size can be 10, 25, 50, or 100 posts. The
History API records the query, year, and date range in the URL together with the sort order, page size, and page.
Reloading, sharing, and back/forward navigation restore the same conditions, and all conditions can be cleared at once.

`feed.xml` is an Atom feed of the latest 50 posts. Entry IDs and links point to posts in the yearly archive pages and do
not include the original post URLs. The feed is referenced from the page metadata and a subscribe link. `archive.txt`
outputs the timestamp and text of every post. The search index also serves as the JSON download.

## Metadata and offline display

The Metadata API and a 1,200 × 630 px PNG produce the canonical URL, Open Graph, and Twitter Card output. The JSON-LD
`ProfilePage` and `Person` are built from the validated settings, and `<` is converted to a Unicode escape before
embedding.

The Web App Manifest for `/sasakiuri/` specifies a 192 px regular icon and a 512 px maskable icon. The Service Worker
scope is `/sasakiuri/`. It handles only same-origin GET requests, using network-first for navigation and
stale-while-revalidate for images, fonts, CSS, and JavaScript.

After the build, SHA-256 hashes are computed from the URLs and contents of the published files to generate the list of
files cached at first install and the cache version. URLs and file contents are passed to the hash with length prefixes.
This distinguishes data whose boundaries fall at different positions.

The SHA-256 hash of each inline script in each HTML file is listed in a CSP `meta` element. `unsafe-inline` is not
allowed for scripts. The cache hash is computed from the HTML after the CSP is inserted.

Tests confirm that, with the browser HTTP cache cleared, pages render the same HTML and look the same offline. There is
no dedicated offline page. `/.well-known/security.txt` lists the private vulnerability reporting channel and
`SECURITY.md`.

## TypeScript versions

The application uses TypeScript 7. For dependency-cruiser, Madge, and Stryker, `tools/architecture` and `tools/mutation`
hold TypeScript 5.9 workspaces. This keeps compatibility between TypeScript 7 and the APIs these tools use as a separate
concern.

Dynamically loaded TypeScript peer dependencies are declared with pnpm `packageExtensions`. The root and each tool have
their own lockfile so that Dependabot can update TypeScript 7 and 5 independently. Install-time checks use the shared
`pnpm-workspace.yaml`.

- Use TypeScript 7 for type checking Next.js, the application, and tests.
- Use TypeScript 5.9 only for dependency graph analysis and mutation testing.
- Limit peer dependency exceptions to the affected dependencies, and do not disable the checks globally.

## Display specification

The personal page and the diary use standard browser elements for headings, paragraphs, lists, and links. Ruby and time
displays also use standard elements. Spacing between elements, typefaces, font sizes, link colors, and focus indicators
follow the browser's default styles. The added CSS is limited to the following.

- Background color: `#f0eee6`
- Text color: `#141413`
- Text width: the smaller of 75ch for Latin text and 37ic for Japanese text
- Left margin: 308 px at a 1440 px screen width, 243 px at 1280 px, 223 px at 1024 px, and 177 px at 768 px. 0 px below
  768 px
- Inner padding: 8 px on the left and right below a 768 px screen width
- Name heading: 3 times the body text size with ruby at half that size, bold
- Touch targets for social links: at least 24 px high
- Diary search field: browser default width, capped at the viewport width

The image is displayed at 300 × 264 px. At this size it does not overflow horizontally on a 320 px wide screen, even
without CSS. Posts use `article`, content groups use `section`, dividers use `hr`, and line breaks in post text use
`br`. Each post has a heading.

Yearly archive pages are navigated with a list of links, and the current year has `aria-current="page"`. Search and
pagination use `form`, `input`, `select`, and `button`. The date range inputs have a point between them where they can
wrap on narrow screens, and the loading state and result count are announced through a live region.

The personal page starts with a `header` that contains the name, image, and ruby. 「文章」 (writing)
and 「作ったもの」 (things I made) are separate `section` elements, social links are in a `nav`, and each group is
separated by an `hr`. A self-introduction and essays will be added once there is content to publish. Diary filtering,
sorting, suggestions, pagination, and highlighting get no dedicated CSS.

Chromium screenshots at 390 × 844 px and 1280 × 720 px are compared, and CI fails on any unintended difference. Tests
also confirm there is no horizontal overflow at 320 px width. The restored SLITHY.NET home page is compared with the
1280 × 720 px source image. Tests also check its heading, quote, date, and favicon, and that it makes no external
requests.

## Checks in CI

| Target                         | Tools and criteria                                                                                                                                |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Formatting and prose           | Prettier, Biome, Stylelint, Textlint, CSpell                                                                                                      |
| Module dependencies and cycles | dependency-cruiser, Madge                                                                                                                         |
| Types                          | Next.js route type generation and TypeScript strict settings                                                                                      |
| Unit tests                     | Vitest, fast-check. 100% coverage for the target code in `src/components` and `src/config`                                                        |
| Components                     | Storybook interaction tests and in-browser axe checks                                                                                             |
| Test effectiveness             | Stryker. Mutation score of 95% or higher for HTTPS and external links                                                                             |
| Unused code and dependencies   | Knip                                                                                                                                              |
| JavaScript size                | size-limit. 200 kB or less after Brotli compression                                                                                               |
| Performance and accessibility  | Lighthouse run 3 times, comparing the median                                                                                                      |
| Browser behavior               | Playwright. Checks features, offline behavior, axe, and image diffs in Chromium, Firefox, and WebKit                                              |
| Dependencies                   | License allowlist, pnpm audit, Dependency Review, OSV, CodeQL, Gitleaks                                                                           |
| GitHub Actions                 | actionlint, zizmor. Actions are pinned to commit SHAs                                                                                             |
| Output files                   | Checks against the site contract, URLs, metadata, JSON-LD, manifest, sitemap, robots, Service Worker, image dimensions, and cross-file references |
| Changes before deployment      | Comparison with the saved file list, check results, and hashes                                                                                    |
| Build reproducibility          | Two builds, comparing every file                                                                                                                  |
| Live site                      | Scheduled checks of HTTP responses, page content, offline files, and the TLS certificate                                                          |

The `out/` directory and verification files are built only once in the `quality` job and shared by the later test and
deploy jobs. Hashes detect added, deleted, or modified files and changed check results, so the checked files are
deployed as-is.

CI saves CycloneDX/SPDX SBOMs, SLSA provenance, and the license list. It also saves JUnit results, each test's report,
and the file list with verification hashes. The hash of the overall check results is format-checked and passed to later
steps through both the build artifact and a job output. Dependabot updates dependencies, GitHub Actions, and the Dev
Container weekly.

## Performance limits and targets

- Deployed JavaScript: 200 kB or less after Brotli compression
- Lighthouse Performance: 0.95 or higher
- Lighthouse Accessibility and SEO: 1.00
- Lighthouse Best Practices: 0.95 or higher
- LCP: 2,500 ms or less
- TBT: 200 ms or less
- CLS: 0.05 or less

Browser tests also check that there are no external requests or browser errors, and that uncompressed JavaScript size
and Navigation Timing stay within the configured limits.

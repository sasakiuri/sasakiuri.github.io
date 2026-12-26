# sasakiuri.github.io

[![Verify and deploy](https://github.com/sasakiuri/sasakiuri.github.io/actions/workflows/pipeline.yml/badge.svg)](https://github.com/sasakiuri/sasakiuri.github.io/actions/workflows/pipeline.yml)
[![Security](https://github.com/sasakiuri/sasakiuri.github.io/actions/workflows/security.yml/badge.svg)](https://github.com/sasakiuri/sasakiuri.github.io/actions/workflows/security.yml)
[![OpenSSF Scorecard](https://github.com/sasakiuri/sasakiuri.github.io/actions/workflows/scorecard.yml/badge.svg)](https://github.com/sasakiuri/sasakiuri.github.io/actions/workflows/scorecard.yml)
[![Production monitoring](https://github.com/sasakiuri/sasakiuri.github.io/actions/workflows/monitoring.yml/badge.svg)](https://github.com/sasakiuri/sasakiuri.github.io/actions/workflows/monitoring.yml)

This is the source of `slithy.net`. It generates static files with Next.js and deploys them to GitHub Pages.

- `/`: the restored SLITHY.NET home page, based on
  [SLITHY.NET as of October 6, 2016](https://web.archive.org/web/20161006024016/http://slithy.net/)
- `/sasakiuri/`: the home page of 梶ヶ谷宜之
- `/sasakiuri/works/`: Lath and the packages in the oss repository
- `/sasakuri/diary/`: a diary that archives public posts on X

Every page is styled to look as if NCSA X Mosaic 2.7 rendered it. See the display specification in
[architecture.md](docs/architecture.md).

The favicon of the restored SLITHY.NET home page is the one saved in the
[archive of October 13, 2011](https://web.archive.org/web/20111013212903/http://www.slithy.net/). Pages do not load
external images or scripts when they are displayed.

## Run locally

This project uses Node.js 24.16.0 and pnpm 11.23.0. The Node.js version is also recorded in `.node-version` and
`.nvmrc`.

```sh
corepack enable
pnpm install
pnpm dev
```

You can view each page at `http://localhost:3000/`, `http://localhost:3000/sasakiuri/`,
`http://localhost:3000/sasakiuri/works/`, and `http://localhost:3000/sasakuri/diary/`.

Settings for VS Code and GitHub Codespaces are in `.devcontainer/devcontainer.json`. They configure Node.js, extensions,
ports, and the initial dependency installation.

## Commands

| Command                   | Purpose                                                                                 |
| ------------------------- | --------------------------------------------------------------------------------------- |
| `pnpm dev`                | Start the development server                                                            |
| `pnpm build`              | Generate static files, the CSP, the offline cache, and verification hashes              |
| `pnpm contract:validate`  | Validate the site contract against JSON Schema draft 2020-12                            |
| `pnpm check`              | Check formatting, prose, dependencies, and types; run unit tests and license checks     |
| `pnpm test:storybook`     | Test component interactions and accessibility                                           |
| `pnpm test:e2e`           | Test features, visual diffs, offline behavior, transfer size, and SEO in Chromium       |
| `pnpm test:e2e:all`       | Run the tests in Chromium, Firefox, and WebKit                                          |
| `pnpm test:lighthouse`    | Run Lighthouse three times after the build and check the median                         |
| `pnpm test:mutation`      | Check the HTTPS and external link tests with Stryker                                    |
| `pnpm storybook`          | Start Storybook                                                                         |
| `pnpm license:report`     | Check the licenses of production dependencies and write them to JSON                    |
| `pnpm test:e2e:update`    | Save images of intended visual changes as the comparison baseline                       |
| `pnpm artifact:seal`      | Check the build artifact and save hashes of the file list and check results             |
| `pnpm artifact:verify`    | Compare the current build artifact with the saved hashes                                |
| `pnpm test:reproducible`  | Build twice and compare the SHA-256 of every file                                       |
| `pnpm monitor:production` | Check HTTPS, content, offline files, and the TLS certificate of the live site           |
| `pnpm diary:import`       | Add posts exported from the browser to the diary                                        |
| `pnpm diary:update`       | Fetch public posts on X from FxEmbed and update the diary                               |
| `pnpm validate`           | Run code checks, the build, Chromium tests, performance tests, and the dependency audit |

CI uses Chromium, Firefox, and WebKit. To run `pnpm test:e2e:all` locally, install the browsers first.

```sh
pnpm exec playwright install --with-deps chromium firefox webkit
```

## Automatic diary updates

Every day at 00:23 (Japan time), `Update diary` fetches posts on X from the
[FxEmbed public API](https://docs.fxembed.com/api/twitter/operations/2profilehandlestatuses/). The API is free to use
and needs no API key or X credentials. FxEmbed is a service run by an operator independent of X.

The workflow checks the author's ID, account name, and post timestamps. It fetches pages until it reaches a page of
posts that are already saved. If anything changed, it commits `src/content/diary.json`, runs the tests and the build,
and deploys to GitHub Pages. If fetching or validation fails, the saved data is left unchanged.

```sh
pnpm diary:update --dry-run
```

This command shows the number of posts to add and the number of posts with updated text without changing any files.

## Import past posts manually

The public HTML that is available without logging in contains only the few most recent posts. To export older posts, run
[`scripts/browser/export-x-diary.js`](scripts/browser/export-x-diary.js) in a browser that is logged in to X.

1. Log in to X in Chrome or Edge and open `https://x.com/sasakiuri/with_replies`.
2. In DevTools, open `Sources` → `Snippets` → `New snippet`. Paste the whole script and run it.
3. Keep the tab open and wait. The script scrolls down automatically and downloads `sasakiuri-posts-YYYY-MM-DD.json`
   when it finishes.

You can follow the progress in the Console. Run `stop()` to save the posts collected so far, or `download()` if the
download was blocked.

```js
__sasakiuriDiaryExporter.status();
__sasakiuriDiaryExporter.stop();
__sasakiuriDiaryExporter.download();
```

The script saves the account owner's own posts that have loaded on the screen. It includes replies but excludes reposts
and posts that are deleted or unavailable. If loading stops, run the script again; you can import several JSON files at
once. Posts with the same post ID are saved only once.

```sh
pnpm diary:import --dry-run /path/to/sasakiuri-posts-YYYY-MM-DD.json
pnpm diary:import /path/to/sasakiuri-posts-YYYY-MM-DD.json
pnpm diary:import /path/to/first.json /path/to/second.json
pnpm build
pnpm preview
```

After importing, check the result on the diary page of the development server or at the URL that `pnpm preview` prints.

The export script reads only the IDs and text of the displayed posts. It does not access cookies, storage, or network
traffic. Only JSON produced by this script can be imported. HTML, HAR files, and X account archives are not supported.

## Diary search and saving

Typing in the search box searches all saved posts. While you type, up to five short search suggestions taken from the
post text appear. You can also operate the suggestions with the up and down arrow keys, Enter, and Escape. Matching
words are highlighted in the post text.

- `"検索語"` (search term): exact match
- `-検索語`: exclude posts that contain the term
- `検索語 OR 検索語`: posts that contain either term

Results can be filtered by year and date range and sorted by relevance, newest first, or oldest first. Each page shows
10, 25, 50, or 100 posts. The search conditions and the page number are stored in the URL. They carry over when you
reload, share the link, or use the browser's back and forward buttons. All conditions can be cleared at once.

The yearly archive pages have a monthly table of contents and permalinks to each post. If loading the search data fails,
you can reload it. Even when JavaScript does not run, the latest 50 posts and the yearly archive pages remain readable.
The links to the main text and back to the top of the page also work with the keyboard.

`/sasakuri/diary/feed.xml` provides an Atom feed of the latest 50 posts. The diary page also has links to save all posts
as text or JSON.

## File layout

- `src/app`: pages, metadata, OG images, sitemap, robots, and manifest
- `src/components`: UI components and Storybook stories
- `src/content/diary.json`: diary data stored in Git
- `config/site-contract.json`: the site contract for URLs, displayed content, images, and the PWA
- `src/config`: code that validates and loads the site contract
- `public`: favicons, PWA icons, the Service Worker, and `security.txt`
- `tests/e2e`: browser tests for interaction, rendering, offline behavior, and performance
- `tools`: a workspace for analysis tools that use TypeScript 5.9
- `scripts/lib`: checks for HTML, configuration, referenced files, caches, and hashes
- `.github/workflows`: diary updates, tests, builds, security checks, and deployment to GitHub Pages

See [architecture.md](docs/architecture.md) for the design and display specifications,
[operations.md](docs/operations.md) for operating procedures, and [threat-model.md](docs/threat-model.md) for security
measures and their limits.

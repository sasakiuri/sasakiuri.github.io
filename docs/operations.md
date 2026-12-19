# Operations

## Hosting and stored data

| Item                  | Setting                                  |
| --------------------- | ---------------------------------------- |
| Public URL            | `https://slithy.net`                     |
| Deploy target         | GitHub Pages                             |
| Deploy source         | `1.x` branch                             |
| Diary data            | `src/content/diary.json`, managed in Git |
| User data             | Not collected                            |
| Recovery source       | Verified static files                    |
| Vulnerability reports | GitHub Private Vulnerability Reporting   |

`/` is the restored SLITHY.NET home page, `/sasakiuri/` is the personal page, and `/sasakuri/diary/` is the diary. The
personal page's manifest and Service Worker are scoped to `/sasakiuri/` only.

## Monitoring and targets

`Production monitoring` runs the following checks every 6 hours. The share of runs in which every check passes is the
availability indicator (SLI). The target (SLO) is 99% or higher over the past 30 days.

- The home page, personal page, diary, and search index return HTTP 2xx. The manifest, robots, sitemap, Service Worker,
  and `security.txt` also return HTTP 2xx.
- Each response is fully read within 3,000 ms.
- The responses include the content recorded in the site contract, such as the title, images, and contact details.
- The certificate validates over TLS 1.2 or later and has at least 14 days left before it expires.

For performance, Lighthouse runs 3 times against the built files and the median is checked. Performance must be 0.95 or
higher. Accessibility and SEO must be 1.00. LCP must be 2,500 ms or less, TBT 200 ms or less, and CLS 0.05 or less. Each
limit and target is defined in `config/quality-gates.json`.

Scheduled GitHub Actions runs can be delayed, so the monitoring interval is approximate.

## Domain setup

Set `slithy.net` as the GitHub Pages `Custom domain`. The domain is managed in the repository's Pages settings, and the
build artifact does not contain a `CNAME` file.

| Type  | Name  | Value                 |
| ----- | ----- | --------------------- |
| A     | `@`   | `185.199.108.153`     |
| A     | `@`   | `185.199.109.153`     |
| A     | `@`   | `185.199.110.153`     |
| A     | `@`   | `185.199.111.153`     |
| CNAME | `www` | `sasakiuri.github.io` |

Verify the domain in the GitHub account settings before switching DNS. After the DNS and Pages checks pass and the
certificate is issued, enable `Enforce HTTPS`.

## Build and deploy

```mermaid
flowchart LR
  Source[Commit] --> Build[Build]
  Build --> Artifact[Static files]
  Artifact --> Chromium[Chromium]
  Artifact --> Firefox[Firefox]
  Artifact --> WebKit[WebKit]
  Artifact --> Lighthouse[Lighthouse]
  Chromium --> Attestation[SBOM and provenance attestation]
  Firefox --> Attestation
  WebKit --> Attestation
  Lighthouse --> Attestation
  Attestation --> Pages[GitHub Pages]
  Pages --> Monitor[Live site checks]
```

Only the `quality` job builds the production files. It stores the generated `out/` directory and a manifest in the same
Actions artifact. The manifest records the file list, check results, and hashes.

The manifest contains the following 2 SHA-256 values.

- `treeSha256`: computed from each file's path, size, format, and hash
- `sealSha256`: computed from every field except `sealSha256` itself. These include the file list and total size, pages
  and metadata, PWA, and references.

The format of `sealSha256` is checked, and the value is also passed to later steps as a job output. Downstream jobs do
not rebuild the manifest. They confirm that the received files and hashes match the stored values, and then run the
browser and performance tests.

The SPDX SBOM lists the SHA-1 and SHA-256 of every file and the package verification code. It is validated with the
official SPDX Tools. The SHA-256 of the validated SBOM is also passed to the deploy job as a job output and rechecked
right before the provenance attestation is added.

When all checks pass, a reproducible tar.gz is created from the same files. It receives SLSA provenance and SBOM
attestations and is deployed to GitHub Pages.

`release-evidence-<run-attempt>` keeps the tar.gz, the file list with verification hashes, and the SPDX SBOM for 90
days. The following command confirms that the tar.gz was built by GitHub Actions in this repository.

```sh
gh attestation verify site-export.tar.gz -R sasakiuri/sasakiuri.github.io
```

## When an incident occurs

1. Check the `Production monitoring` JSON, JUnit, and job summary for the failed URLs, response times, and certificate
   details.
2. Check GitHub Pages Status and the latest `Verify and deploy` runs. Determine whether the problem lies in the hosting
   service or in the generated files.
3. If the generated files are at fault, rerun the workflow for the last commit that deployed successfully. Restore the
   site after confirming that the SHA-256 of the file list matches the previous one.
4. If the Service Worker is at fault, deploy files that include a new cache version. When the new Service Worker
   activates, old `sasakiuri-*` caches are deleted.
5. After recovery, run `Production monitoring` manually and confirm that every check passes.

| Severity | Scope                                                  |
| -------- | ------------------------------------------------------ |
| SEV-1    | Whole site down, TLS failure                           |
| SEV-2    | Major features or offline display down                 |
| SEV-3    | Performance limit exceeded, individual metadata defect |

Record the cause, impact duration, detection method, and preventive measures for SEV-1 and SEV-2 in an Issue. Do not
post vulnerability details in public Issues. Use the private reporting channel in `SECURITY.md` instead.

## Automatic diary fetching

`Update diary` fetches posts every day at 00:23 JST from FxEmbed's free API, which requires no authentication. It
commits to Git only when there are changes, and then starts the deploy checks.

```sh
pnpm diary:update --dry-run
pnpm diary:update
```

`--dry-run` shows the number of posts to add and the number of text updates without changing any files. Even if the
latest post is already stored, missing posts within the fetched range are added.

If fetching fails, published data is left unchanged. HTTP 429, 5xx, and network failures are tried up to 3 times per
page. Saving is aborted if validation fails for the JSON format, the author and post time, the cursor, or the text. If
FxEmbed's API changes, update the test data and the extraction and validation logic.

Nothing is saved either if the fetch cannot reach a page that connects to stored posts or the end of the feed within 10
pages. If a long outage leaves gaps in the posts, export them from the browser and import them. Even after fetching
succeeds locally, check the Actions run results.

If `Update diary` succeeds but the posts are not published, check the failed step of `Verify and deploy` and the latest
timestamp in the public feed. If the dependency audit is the cause, update the library to a fixed version and deploy the
stored posts.

In September 2026, direct fetching from X in Actions failed with HTTP 403. The current scheduled fetch uses FxEmbed and
does not parse X's public HTML.

### Diagnosing the fetch environment

Enabling `diagnose` in a manual `Update diary` run compares fetch results on Ubuntu and macOS. It covers the public
profile, the old domain, the embed URL, FxEmbed, and rendering in Chromium.

The diagnostic jobs are read-only and do not update or publish the diary. Check each log for HTTP statuses, extraction
errors, and post IDs and timestamps. A completed job does not necessarily mean that fetching succeeded.

### Importing past posts and checking the display

Follow "Import past posts manually" in the README. First run `pnpm diary:import --dry-run` to check the number of
additions and updates. After importing, check the display with `pnpm build` and a local preview.

You can pass multiple exported JSON files at once. If the same post ID has different text, the import stops instead of
choosing one automatically.

The diary top page shows the latest 50 posts, and the yearly archive pages show all posts. If a year's file exceeds
307,200 bytes, only that year is split into monthly pages, and the limit stays unchanged.

After adding posts, check the following behavior and content.

- Full search, arrow-key navigation of suggestions, result counts, and highlighting of matched terms
- Fuzzy search, and search with quotes, exclusions, and `OR`
- Year and date range filters, sort order, switching between 10/25/50/100 posts, clearing filters, and moving to the
  previous or next page
- Reloading a URL that contains filters, and the browser's back and forward buttons
- Showing the latest 50 posts when search data cannot be loaded, and recovering by reloading
- `/sasakuri/diary/feed.xml` is served as Atom and contains at most the latest 50 posts
- Feed links point to entries in the yearly archive pages and do not include original post URLs
- The monthly table of contents on yearly archive pages, permalinks to each entry, and links to the main content and the
  top of the page
- `archive.txt` and `search-index.json` contain all posts and the latest text, with no original post URLs

## Updating dependencies

Dependabot opens update PRs for npm, GitHub Actions, and the Dev Container. Only PRs that Dependabot created in this
repository and that target `1.x` are merged automatically.

For every commit in the PR, the author must match Dependabot and GitHub signature verification must succeed. Author
information alone does not prove who triggered the run, so the original triggering actor of the latest checks must also
be Dependabot. When a maintainer re-runs the same run, the original actor is checked. Branch names and PR authors alone
are not trusted. Any change by someone else goes to manual review.

When the latest runs of `Verify and deploy`, `Security`, and `PR title` for the PR's latest commit all succeed, the PR
is merged by rebase and the deploy checks start. If any of them has not run, is running, or has failed, the PR is not
merged.

`Merge Dependabot updates` runs after each check succeeds and at minute 53 of every hour. Start times can slip when
GitHub is busy. A manual run also checks existing update PRs. Update PR titles are standardized as `build(deps):`.

Before merging or retrying, the workflow checks the common ancestor of the actual head of `1.x` and the PR. Processing
continues only if the diff from that ancestor and each commit touch only diary data and allowed Markdown documents. Any
change to code, dependencies, or workflows requires a Dependabot rebase, even if it was later reverted. Histories over
30 commits, incomplete responses, and diffs of 300 or more files also stop processing. Base SHAs in PR or run metadata
are not used as evidence of what was verified earlier.

This check is an operational condition for allowing diary and document changes. It does not guarantee that the files are
identical to the ones verified. The PR, the latest checks, and `1.x` are checked again right before each operation, but
the GitHub merge API cannot pin the base SHA. Changes made right after the check are also checked by CI after the merge.

`Dependency maintenance` checks failed runs at minute 37 of every hour. Newly published packages can be blocked by the
24-hour fetch restriction. To handle this, it waits 26 hours after the last failure and re-runs the whole workflow. Runs
qualify for up to 3 attempts in total, including the first, if they started less than 30 days ago. Build artifact names
include the run attempt, and the build job's outputs pass them to later jobs. Maintenance uses only scripts from `1.x`
and never executes PR code or build artifacts.

Waiting and stopped PRs are listed in the Actions run summary. If one API request fails, the remaining PRs are still
checked, and the workflow fails at the end.

Even for a PR that passed its checks, if a later base change requires a rebase, the merge step fails and shows the
reason. This can also happen when another update is merged first, so check the stop reason even for PRs whose checks all
passed.

- `merge conflict`: Resolve the conflict, or have Dependabot recreate the PR.
- `base changed; Dependabot rebase required`: Ask Dependabot to rebase, and get all checks to pass on the new commit.
- `attempt limit reached`, `manual action required`, or a run from 30 or more days ago: Inspect the failed job and start
  new checks after the needed fixes.
- `required workflow missing`: Check the PR events and conflicts, and restore a state in which all checks run.
- `GitHub ... failed`: Check permissions and GitHub's status. The next check fetches the state from the API again.
- `commit provenance requires manual review`, `workflow actor requires manual review`: Check the commit authors and
  signatures or the check's triggering actor, and review manually.

npm security fixes for production and development dependencies are grouped together. This setting does not necessarily
combine all existing individual PRs. If the individual PRs each fail because of a different vulnerability, clean up the
old PRs and regroup them. The audit criteria are never relaxed to make them pass.

Retries are not limited to fetch-restriction failures. Faulty tests are also retried up to 2 times, so review the failed
job. Retry decisions are not made by parsing PR logs.

```sh
node scripts/merge-dependabot.mjs --dry-run
node scripts/retry-dependabot.mjs --dry-run
node scripts/check-dependency-exceptions.mjs
```

The first 2 commands only check status. The merge dry-run still exits with code 1 if any PR needs manual action. The
retry script shows stop reasons in the summary and fails on API errors. The expiry check fails if an exception expires
within 7 days or has already expired. Manual `Dependency maintenance` runs default to `dry_run: true`.

Merges made with `GITHUB_TOKEN` do not trigger the usual push workflows, so `Verify and deploy` and `Security` are
started separately. If the start request fails after the merge, run both manually against `1.x`.

Lighthouse connects to the local Chromium over CDP. The unused WebDriver BiDi dependency is excluded with the pnpm
override `puppeteer-core@25>chromium-bidi`. As a result, Zod 3 from Chromium BiDi and the old Zod bundled in its package
are not installed. The audit, OSV, and Dependency Review exceptions for `GHSA-mrhx-c7xc-m3w5` have been removed. The
24-hour wait after publication, the publisher trust check, and the peer dependency check remain required.

The dependency audit covers all workspaces and also fails if Chromium BiDi comes back.

When updating Lighthouse or Puppeteer, confirm that the performance checks complete over CDP. When moving to Puppeteer
26 or later or adopting WebDriver BiDi, revisit this exclusion.

Update Vitest with `@vitest/*` and `size-limit` with `@size-limit/file`, keeping each pair on the same version. If a
separate update causes a peer dependency mismatch, do not disable the check. Update the related manifests and lockfile
together instead.

The analysis and Mutation Testing workspaces need the TypeScript 5 API, so Dependabot's major TypeScript updates are
disabled. Minor and patch updates are still included, including for the root TypeScript 7. Do major updates only after
confirming tool compatibility.

Stryker 10.0.0 has the [official fix](https://github.com/stryker-mutator/stryker-js/pull/6214) for Vitest 5 test names
and file loading errors applied as a patch. After updating to a fixed release and checking the Mutation Testing results,
remove this patch. Unused patches are allowed so that Dependabot updates that do not include the tool can still install.
A patch that fails to apply when installing the target version is an error.

The Mutation Testing working directory is kept outside `node_modules` so that mocks can apply. Mutants are tested with
the tests that load the target code directly. The full test run and coverage are checked separately. The run also fails
if a mutant whose tests never ran is marked as "Survived", or if the result JSON is not written.

## Other scheduled tasks

- `Deep quality`: Runs Mutation Testing and compares 2 builds weekly.
- `Security`: Runs CodeQL and OSV, Gitleaks and zizmor, and license and SBOM checks weekly.
- OpenSSF Scorecard: Checks repository settings and dependency safety weekly.
- `security.txt`: Updated before it expires. Monitoring also detects expiry.

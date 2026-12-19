# Security measures and limitations

## Scope

This document covers source changes and GitHub Actions, the handoff of build artifacts, deployment to GitHub Pages, and
browser and Service Worker caches.

The site has no authentication or server that receives input. It also has no dynamic API, database, or user tracking.
Diary search runs in the browser. Pages link to external sites but load no third-party scripts, CSS, fonts, or images
when displayed.

The review covers tampering with displayed content and JavaScript, abuse of deploy permissions, substitution of
dependency packages, and exposure of secrets. Recovery relies on Git history, the SBOM, and provenance records.

## External inputs and permissions

```mermaid
flowchart TD
  Contributor[Developer environment] --> GitHub[GitHub repository]
  Registry[npm registry] --> Actions[GitHub Actions]
  X[Public posts on X] --> FxEmbed[FxEmbed]
  FxEmbed --> Actions
  X --> Collector[Export in the browser]
  Collector --> Contributor
  GitHub --> Actions
  Actions --> Artifact[Build artifact]
  Artifact --> Pages[GitHub Pages]
  Pages --> Browser[Browser and cache]
  Browser --> External[External link targets]
```

External inputs are packages from npm, FxEmbed responses, content displayed on X, and manually imported JSON. Merging
into the repository, signing with Actions OIDC, and deploying to Pages each use GitHub permissions. Opening an external
link takes the user to a different origin.

## Expected attacks and mitigations

| Threat                  | Example                                                        | Mitigation                                                                                                |
| ----------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Spoofing                | Impersonating the site with a fake source or certificate       | HTTPS, TLS certificate monitoring, canonical URLs, Sigstore provenance attestation                        |
| Tampering               | Replacing HTML, JavaScript, or check results after the build   | Handoff of the same build artifact, hashes of files and check results, provenance                         |
| Missing records         | Losing track of who deployed what                              | Git history, deployment records, OIDC attestations, 90-day record retention                               |
| Information disclosure  | Mixing secrets or source maps into public files                | Checks on public file locations and extensions, Gitleaks, checks for secret-like strings                  |
| Denial of service       | Pages outages, huge files, broken caches                       | File size limits, content-based cache versions, monitoring, recovery from past builds                     |
| Privilege abuse         | Running a malicious Action or install script                   | Least-privilege permissions per job; pinned commit SHAs; zizmor; allowBuilds; fetch-time checks; CodeQL   |
| XSS                     | Injecting malicious code into HTML or JavaScript               | CSP with SHA-256 hashes, escaping of JSON-LD and body text, no external scripts                           |
| Opener page tampering   | An external link target rewrites the original tab              | `ExternalLink` sets `noopener noreferrer`                                                                 |
| Dependency substitution | Fetching a same-named package from another source or URL       | lockfile, pinned versions, rejection of Git and direct tarball sources, OSV, Dependabot                   |
| Malicious diary input   | Injecting others' posts or HTML through the API or manual JSON | Author, time, and format validation; collection from the rendered DOM; URL reconstruction; React escaping |
| Search data tampering   | Dropping posts or returning data in a different format         | Fixed same-origin URL; field, count, and order validation; CSP; build artifact hashes                     |
| Stale offline content   | The Service Worker returns old files                           | Content-based cache versions, deletion of old caches, network-first navigation                            |

## Dependency and CI checks

Node.js, pnpm, and direct dependencies are pinned to exact versions. pnpm rejects versions published less than 24 hours
ago and versions that fail the publisher signature or provenance trust requirements. It also rejects unapproved install
scripts and Git or tarball URLs in transitive dependencies. See [dependency-policy.md](dependency-policy.md) for the
detailed requirements.

GitHub Actions are pinned to commit SHAs instead of tags and updated by Dependabot. CodeQL, OSV, and Dependency Review
also check the repository. Gitleaks, a license allowlist, and OpenSSF Scorecard run as well.

Browser and performance tests, deployment, and provenance attestation all use the same build artifact. The hash of the
whole manifest created by the `quality` job and the hash of the validated SBOM are also passed as job outputs.
Downstream jobs pass them to the verification step as quoted environment variables. The step detects added, removed, or
modified files and compares check results and the SBOM. The manifest is never overwritten.

## External service and hosting limitations

Scheduled diary fetching depends on FxEmbed, which is run by an operator separate from X. No credentials are sent, but
the public account name and the fetch requests reach FxEmbed. Even when IDs and timestamps match, altered text or
missing posts cannot be detected. If an outage, API change, or rate limit prevents updates, the stored diary is kept.
Automatic fetching may not be able to fill gaps in posts older than the fetch range.

On GitHub Pages, this repository cannot set arbitrary HTTP response headers. The CSP is inserted as a `meta` element
near the top of the HTML. Header-only settings such as `frame-ancestors`, HSTS, and Permissions-Policy depend on Pages.
Because the site uses Next.js inline styles, `style-src 'unsafe-inline'` remains. Scripts do not get `unsafe-inline` and
are instead allowed by SHA-256 hashes computed at build time.

If GitHub, npm, or a browser vendor is compromised, the checks in this repository alone cannot prevent the impact.
Provenance attestations, multiple scanning tools, and live site monitoring serve to detect tampering and recover from
it.

The content and availability of external link targets are outside the site's control. Links open only when the user
activates them, and the destination receives neither the referrer URL nor `opener`.

## Diary data handling

X's public HTML may change without notice. If HTML extraction fails, processing stops and the stored diary is not
overwritten. Only the text and numeric IDs of the specified account's posts are fetched. HTML, external images, and
external scripts are never copied into public files.

### Search and storage

The full-search JSON contains only post IDs, publication times, and text. The full plain-text version is also built from
times and text only, and neither file contains original post URLs. Their format, size, and hashes are checked, and
monitoring after publication confirms that they can be fetched.

The browser fetches the JSON from a fixed same-origin path. It validates the format version and total count. It also
validates fields, IDs, timestamps, and text. Duplicates and newest-first order are checked as well. If fetching or
validation fails, the page does not switch to full search and keeps the static latest 50 posts and the yearly archive
pages. It fetches the data again only when the user chooses to reload.

Search queries are limited to 100 characters. Quotes, exclusions, and `OR` are parsed as strings, and input is never
executed as a regular expression. Normal input triggers only in-browser processing and URL updates through the History
API. When a shared URL is opened, the search terms may remain in the browser history or the host's access logs. Search
terms are rendered as React text and never interpreted as HTML.

### Feed

The Atom feed is generated from the post IDs, publication times, and text of the latest 50 posts. Entry links and
identifiers point to entries in this site's yearly archive pages. Original post URLs are not included. Text is escaped
for XML. The feed's format, size, hash, and post-publication fetch results are checked.

### Manual import

The export script reads only the DOM rendered on X. It does not access cookies, Web Storage, IndexedDB, or network
responses. It outputs only the ID and text of each post.

Each import file is limited to 20 MB and 5,000 posts. The import validates the defined fields, the account, and the
generation time. It also validates numeric IDs, text normalization, duplicates, and newest-first order. If the same ID
has different text, the import stops. Raw HTML, HAR files, and account archives are never imported.

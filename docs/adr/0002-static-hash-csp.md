# ADR-0002: Specify script hashes in the CSP of static HTML

- Status: Accepted
- Date: 2026-08-25

## Context

GitHub Pages cannot generate a nonce for each request, and this repository cannot set a CSP response header there.
Next.js emits React Server Components data in inline scripts, so the pages do not work with `script-src 'self'` alone.

## Decision

After the build, the HTML of each page is scanned and the SHA-256 hash of each inline script is computed. A CSP `meta`
element is inserted right after the character encoding declaration. It allows same-origin JavaScript files and scripts
that match the computed hashes. `unsafe-inline` and `unsafe-eval` are not allowed for scripts.

The Service Worker file list and cache version are generated from the HTML after the CSP is inserted. The build artifact
checks confirm that every inline script is listed in the CSP and that every executed file exists on the same origin.
Playwright also checks that there are no CSP violations or console errors.

## Benefits and constraints

- Inline scripts without a registered hash are blocked, while static hosting and CDN caching remain available.
- If the Next.js output format changes and can no longer be verified, the build is aborted.
- Directives such as `frame-ancestors` that cannot be set in a `meta` element cannot be controlled here.
- Because Next.js uses inline styles, `unsafe-inline` is allowed for styles.
- Executed files are limited to the same origin. HTTPS is configured on the hosting side and also verified by monitoring
  after publication.
- `upgrade-insecure-requests` is not specified, so that the same build artifact can also be tested over local HTTP.

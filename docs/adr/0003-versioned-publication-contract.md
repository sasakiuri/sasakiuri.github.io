# ADR-0003: Verify the site contract and build artifact with hashes

- Status: Accepted
- Date: 2026-09-02

## Context

The same URLs and metadata appear in multiple places. These include canonical URLs and JSON-LD, the Web App Manifest and
Service Worker, the sitemap and robots, and images. To update the site while keeping its appearance and existing URLs,
these values must be confirmed to be consistent.

Previously, the build artifact checks rebuilt the manifest from the received files every time. This confirmed that the
content passed validation, but not that the files received by later jobs matched the files that were originally checked.

## Decision

### Site contract

`config/site-contract.json` carries a format version and defines what is published. It covers the origin, page URLs
ending in `/`, canonical URLs, and metadata. It also covers social links, images, the PWA scope, the list of files
cached at first install, and the sitemap and robots.

The contract is validated separately by JSON Schema draft 2020-12, by Zod in the application, and by the build-time
validation. Processing stops on unexpected fields or invalid values.

### Output files

After the build, HTML is read with a WHATWG-compliant parser. Duplicate attributes, unquoted attributes, and omitted
document structure are rejected. The JSON-LD, manifest, sitemap, and robots files are also read, as are the Service
Worker and image headers. These are checked for consistency with the contract and for references between files. The
source and target of each reference are recorded along with their kinds.

Inline JavaScript is parsed into an AST. Any code that accesses `navigator`, other than the expected Service Worker
registration code, is rejected. Browser tests also verify the registration count, URL, scope, and caching strategy. The
internals of the RSC data and JavaScript files that Next.js generates are not parsed; only the parts referenced from
HTML and other files are checked.

### File list and check result hashes

The path, byte size, media type, SHA-1, and SHA-256 of each checked file are listed in path order. `treeSha256` is
computed over this list, with each field prefixed by its length.

The file list, total size, pages, and PWA data are combined into JSON with a stable key order, together with the sitemap
and robots and the cross-file references. `sealSha256` is computed from that JSON. Only the `quality` job writes the
manifest with `artifact:seal`, and later jobs compare it with the saved values using `artifact:verify`. Verification
never overwrites the manifest.

The manifest is saved in the same Actions artifact as the static files. `sealSha256` is format-checked and also passed
as a job output. It is not embedded directly in shell commands; it is passed to the verification step as a quoted
environment variable.

For the Service Worker cache as well, URLs and file contents are arranged in a fixed order and prefixed with their
lengths before SHA-256 is computed. To avoid self-reference, the Service Worker itself is excluded from the hash input
and from the files cached at first install.

## Benefits and caveats

- Mismatches in metadata or PWA settings that occur without changes to the appearance or URLs can be detected.
- Added, deleted, or modified files, manifest tampering, and site contract mismatches are reported separately.
- Verification at deploy time requires no package installation.
- The SPDX 2.3 SBOM includes the SHA-1 and SHA-256 of every file and the package verification code, and it must pass the
  official validator before it is used for attestation. The SHA-256 of the validated SBOM is also passed as a job output
  and checked again right before attestation.
- When changing the site contract, also review the schema, the settings loaded by the application, the output files, and
  the image comparison baselines.
- HTML checks are read-only. Generated HTML is never rewritten through the parser. Processing stops if the HTML cannot
  be read with the same syntax as a browser.

# ADR-0001: Use the same build artifact for checks and deployment

- Status: Accepted
- Date: 2026-08-25

## Context

If the browser test, Lighthouse, and deploy jobs each build separately, their outputs for the same commit may not match.
The number of builds also increases. If the Build ID changes on every build, it becomes harder to confirm that files
match and where they came from.

## Decision

The Next.js Build ID is set to a fixed value for static deployment, and `out/` is generated only once in the `quality`
job. Its file structure, sizes, CSP, and SHA-256 hashes are checked. The output is then saved as an Actions artifact
with hidden files included.

The Chromium, Firefox, WebKit, and Lighthouse jobs download this artifact and run their checks on it. Deployment uses
the same files. A reproducible tar.gz is created and deployed to Pages with an SPDX SBOM and provenance attestations
(build provenance, SBOM attestation).

A weekly job runs a clean build 2 times, deleting the generated files before each build, and confirms that the paths,
sizes, and SHA-256 hashes of all files match.

## Benefits and caveats

- The checked files can be deployed as-is.
- Even when the per-browser tests run in parallel, there is only 1 build.
- If the output starts changing on every build, for example after a framework update, the weekly comparison detects it.
- The artifact used by later jobs needs a retention period, and its hash must be verified when it is handed off.

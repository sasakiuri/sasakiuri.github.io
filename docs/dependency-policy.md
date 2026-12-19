# Dependency policy

## Principles

Adding a dependency requires a reason that standard APIs and existing packages cannot address. Production dependencies
are limited to what the browser or the production build needs. Analysis, testing, and documentation tools go in
`devDependencies` or in a separate workspace kept for compatibility.

All direct dependencies are pinned to exact versions, and the pnpm lockfile for the root and for each tool is committed.
Node.js and pnpm versions are also pinned with `.node-version`, `.nvmrc`, `packageManager`, and Volta.

## Install-time checks

`pnpm-workspace.yaml` enforces the following.

- Reject versions published less than 1,440 minutes ago.
- Reject packages published within the past 1 year whose npm provenance or signature trust level is lower than in an
  earlier release.
- Reject the installation if the publish time cannot be retrieved from the registry.
- Reject transitive dependencies specified with Git, SSH, or direct tarball URLs.
- Approve install scripts individually with `allowBuilds`, and reject scripts that have not been reviewed.
- Reject circular dependencies between workspaces and peer dependency mismatches.

`packageExtensions` that fill compatibility gaps and overrides for vulnerability fixes must be limited to specific
packages and versions and must state their reason. Settings that ignore all peer dependencies or allow all install
scripts are prohibited.

## Updates and exceptions

Dependabot updates npm packages, GitHub Actions, and the Dev Container weekly. Update PRs must pass all static analysis,
unit tests, browser tests, and image comparison, plus the performance and security checks.

TypeScript major updates are reviewed manually together with the compiler APIs used by the analysis and mutation testing
tools. Minor and patch updates are handled by Dependabot.

npm vulnerability fixes for production and development dependencies are combined into one PR. The 7-day cooldown for
regular updates does not apply to vulnerability fixes, so a fixed version published very recently may fail pnpm's
24-hour fetch restriction. The whole CI is rerun 26 hours after a failure, for up to 3 attempts including the first.
Conflicts, a lower trust level, a missing fixed version, or a bug in the implementation cannot be resolved by rerunning
alone. Reasons for stopping and the steps to take are described in
[the operations guide](operations.md#updating-dependencies).

A vulnerability exception requires the advisory ID, the exact dependency path, the version, whether it is a
development-only dependency, and an expiry date. Exception conditions and expiry dates are managed in
`scripts/lib/dependency-audit-policy.mjs`. The audit and the expiry check share the same expiry logic, and an exception
expires at the end of the specified day in UTC. `Dependency maintenance` checks every morning at 6:11 JST and fails when
an exception is within 7 days of expiry, which shows up in the Actions run results. Exceptions are never extended
automatically. After expiry, the dependency audit also fails. When an exception is added or expires, also update the
Dependency Review allow settings so that both cover the same targets.

Production dependencies may only use licenses on the allowlist. To add a new license or dual-license expression, review
its terms of use first and then update the allowlist in `scripts/check-licenses.mjs`.

## Verification commands

```sh
pnpm install --frozen-lockfile
pnpm deps:check
pnpm deps:audit
pnpm license:check
```

`pnpm install` reapplies the install-time checks to every lockfile entry. `trustLockfile`, which skips the checks by
treating the lockfile as trusted, is not enabled.

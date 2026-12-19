# Contributing

## Setup

Use Node.js 24 and the pnpm version pinned in the `packageManager` field of `package.json`.

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm validate
```

To test all supported browsers locally, install the Playwright browsers and the OS libraries they need to run.

```sh
pnpm exec playwright install --with-deps chromium firefox webkit
pnpm test:e2e:all
```

## Rules for changes

1. Keep public routes, displayed content, PWA settings, and assets in `config/site-contract.json`. Validate them with
   both the JSON Schema used by `pnpm contract:validate` and Zod.
2. Use `ExternalLink` for external links and keep `rel="noreferrer noopener"`.
3. Do not update the Playwright image baselines for fixes that are not meant to change the design.
4. For intended design changes, review the diffs for both desktop and mobile before you run `pnpm test:e2e:update`.
5. Commit messages follow Conventional Commits.
6. Before adding a dependency, check whether a standard API or an existing package can solve the problem. Make sure that
   `pnpm deps:check` and `pnpm license:check` pass.
7. If you change the build or deployment process, run `pnpm build` to generate the hashes of the file list and check
   results (the seal). Then run `pnpm artifact:verify` and `pnpm test:reproducible` to compare the seal, which covers
   the file structure and verification results.

The `pre-commit` hook automatically lints and formats changed files, and the `commit-msg` hook checks the message
format. After making changes, run `pnpm validate`. If you change what the tests cover or how they decide pass or fail,
also run `pnpm test:mutation`.

Use one of `ci`, `deps`, `docs`, `repo`, `site` or `tooling` as the commit scope.

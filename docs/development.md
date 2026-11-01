# Development

Use Bun **1.4.3** (the CI version). Node runs the compiled service; no runtime npm
dependencies are required by the installable archive. The official host checks
use Node **24.14.0**, matching OpenChamber 2.5.2's minimum Node requirement.
Start with the [contribution guide](https://github.com/sofianbll/openchamber-artifact-gallery/blob/main/CONTRIBUTING.md)
for pull requests and preserved behavior.

```sh
bun install --frozen-lockfile --ignore-scripts
bun test src/
bun test/release.ts
bun run release:dry-run --check
bun run build
bun run docs:build
```

## Source map

- `src/artifacts.ts`: explicit artifact recognition and stable source IDs.
- `src/library.ts`: source reads, metadata index, classification, preview cache and
  the authenticated copy/download service operations.
- `src/cache.ts`: bounded metadata snapshots, UTF-8 chunks and native storage manifests;
  `src/cache.test.ts` covers quota, eviction, corruption and interrupted writes.
- `src/service.ts`: authenticated host-managed HTTP service.
- `src/panel.ts`, `panel/styles.css`: SDK UI, navigation, viewer, annotations and bounded loading.
- `src/locale.ts`: French/English UI strings and locale preference.
- `src/transfer.ts`: type-adaptive copy modes, the clipboard limit and safe download names.
- `src/latest.ts`: latest-version identity (normalized path, exact page title, attachments).
- `src/pins.ts`: pinned-resource identity, scope anchors, bounded local pin storage and refresh policy.
- `src/annotations.ts`: anchored-annotation validation, store caps and bounded reference payloads.
- `src/preview.ts`, `vendor/`: pinned native renderer, annotation bridge and sandbox adapter.
- `src/project-icons.ts`, `src/project-icon.ts`: bounded project-icon fetch and cache.
- `assets/`: licensed Geist Sans fonts, embedded at build time.
- `docs/`: bilingual VitePress website, guides and synthetic screenshots.

`panel/main.js` and `service/main.js` are generated **and tracked in Git** so
OpenChamber can install the repository URL without a build step. Rebuild and include
both bundles when their sources change. Release packages include both as well.
`bun.lock` pins dependencies and the SDK popup patch.

## Browser checks

Use a Playwright **1.62.1** installation and its Chromium executable:

```sh
PLAYWRIGHT_PATH=/absolute/path/to/playwright/index.mjs \
CHROMIUM_PATH=/absolute/path/to/chromium \
GALLERY_TEST_OUTPUT=/absolute/path/to/temporary/screenshots \
bun test/browser.ts
```

The script starts a temporary loopback fixture host, runs the compiled panel under
the SDK guest policy, then closes Chromium and the server. It never reads real
session data. `test/benchmark.ts` uses the same browser variables and asserts the
loading bounds against 1,000 synthetic references.

`test/screenshots.ts` exercises a fixture host with fictional data.
`test/host-screenshots.ts` checks an **isolated official frontend**, not a live
OpenChamber instance. By default, captures go to ignored `test-results/host-VERSION/`.
To regenerate the public `host-*.png` images explicitly:

```sh
OPENCHAMBER_PACKAGE=/absolute/path/to/isolated/openchamber-web-2.5.2 \
PLAYWRIGHT_PATH=/absolute/path/to/playwright/index.mjs \
CHROMIUM_PATH=/absolute/path/to/chromium \
GALLERY_TEST_OUTPUT="$PWD/docs/assets" \
bun test/host-screenshots.ts
```

`OPENCHAMBER_PACKAGE` points to an extracted `@openchamber/web` package, with its
declared SDK resolvable. The script uses that version's catalog, frame policy and
frontend, on a temporary loopback port with synthetic APIs, projects, conversations
and artifacts. It never connects to the user's real host or real backend. Inspect
captures before publishing; never publish personal data. See [Compatibility](compatibility.md)
for candidate versions, isolated installation and the official service smoke test.

The pinned SDK 2.5.2 patch in `patches/` ignores input/textarea scroll events when
dismissing popups. Without it, a long search losing focus can close a newly opened
filter. The browser suite covers this regression. Remove the patch once the SDK
fixes that behavior upstream.

## Package and check

```sh
bun run package /absolute/path/to/new/openchamber-artifact-gallery-0.3.0
bun test/package.ts /absolute/path/to/new/openchamber-artifact-gallery-0.3.0
```

The package command builds, validates the SDK manifest, copies an explicit
allowlist, and writes a `.tar.gz` plus SHA-256 checksum. It refuses existing output
paths. The package check uses an isolated home and an ephemeral port to verify the
Node service, authentication and route validation; it does not scan real sessions.

## CI and publishing

- **Checks**: frozen install, backend tests, release contract tests, build
  freshness, VitePress build, Chromium extension/site checks, loading bounds and
  package smoke check on pushes to `main` and `develop` and on pull requests.
- **Compatibility**: baseline and candidate host checks on pushes, pull requests,
  daily and on demand; see [coverage and failure handling](compatibility.md).
- **Pages**: builds VitePress from `main` and deploys `docs/.vitepress/dist` to GitHub Pages.
  Internal planning under `docs/specs/` and `docs/adr/` is excluded from the site.
- **Release pull requests**: `release-please.yml` runs on `develop`, skips tagging
  and opens or updates the release pull request. A guard skips pushes whose only
  commits are `docs`, `chore`, `test`, `ci` or `build`, and skips a version that is
  already prepared for its release branch.
- **Release branch**: `release-branch.yml` cuts `release/vX.Y.Z` from the prepared
  commit and opens the pull request to `main`.
- **Main tag**: `release-tag.yml` creates the annotated tag on `main`, marks the
  merged release pull request as `autorelease: tagged` (release-please cannot do
  that when it skips tagging), then opens the `main` → `develop` back-merge. Tags
  are never created on `develop`.
- **Hotfix**: `hotfix-release-please.yml` opens a patch release pull request on
  `main` after a `hotfix/*` pull request merges.
- **Release**: a `v*` tag runs tests, the release contract, packaging and the
  package smoke check, then publishes a GitHub release with that version's
  changelog section and the prebuilt archive. The tag must match `package.json`
  and be reachable from `main`.
- **Bundles**: release pull requests only touch version metadata; the existing
  `git diff --exit-code -- panel/main.js service/main.js` gate proves the bundles
  stay fresh.

### Release dry-run

```sh
bun run release:dry-run
bun run release:dry-run --check
bun run release:dry-run --from v0.3.0 --date 2026-11-01 --json
```

The dry-run reads Git and repository files only. It reports whether a release is
pending or already prepared on the current branch, the SemVer bump, the tag, the
release branch and the changelog entry. `--check` also validates the
release-please configuration, the workflow wiring, the single version source and
the `docs/specs/**` and `docs/adr/**` site exclusion. It creates no tag, branch,
commit, pull request or release and needs no token. Run it on the release branch
before merging to `main`; `git status` must stay unchanged.

These checks are local and static. They do not call the GitHub API, create a pull
request or observe a live release; the first real release remains the integration
test for the PAT, branch protection and label setup.

### Maintainer setup

These settings are required once, outside this repository's files; none is
applied by the dry-run:

- Create the `develop` integration branch from the current integration branch and
  make it the base for feature pull requests.
- A `RELEASE_PLEASE_TOKEN` repository secret: a fine-grained PAT with
  `contents: write`, `pull-requests: write` and `issues: write` (labels). It is
  required so release pull requests trigger CI and so the tag push triggers
  `release.yml`.
- Protect `main` and `develop` with required pull requests and checks; allow
  GitHub Actions to create pull requests.
- Merge release branches and back-merges with merge commits, never squash or
  rebase. A squash hides the release merge from release-please's marker search.
- Keep `main` as the default branch so repository-URL installs get released code.

## Website

```sh
bun run docs:build
bunx --no-install vitepress preview docs --host 127.0.0.1 --port 4173
```

Open `http://127.0.0.1:4173/openchamber-artifact-gallery/`. VitePress **1.6.4**
builds to `docs/.vitepress/dist`; English is the default and French lives under
`/fr/`. Both have local search and guide navigation. The technical reference
remains in [reference.md](reference.md).

After building, run the isolated site check with the same Playwright variables:

```sh
PLAYWRIGHT_PATH=/absolute/path/to/playwright/index.mjs \
CHROMIUM_PATH=/absolute/path/to/chromium \
GALLERY_TEST_OUTPUT=/absolute/path/to/temporary/site-screenshots \
bun test/site.ts
```

It checks built-page links and images, 390/1440px layouts, bilingual search,
language navigation, screenshot selection and copying the installation URL.
It starts and stops its own temporary static server; no real host is contacted.

The site uses local screenshots and Geist fonts. It has no analytics, remote
fonts, package installer or access to the gallery's local index.

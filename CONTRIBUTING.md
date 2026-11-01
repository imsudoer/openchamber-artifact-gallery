# Contributing

Small bug fixes and documentation corrections can go straight to a pull request.
For substantial features, architectural changes or changed behavior, open an issue
first to discuss the problem and scope. Search existing issues before opening one.
Public contributions are primarily in English.

## Setup and checks

Fork and clone the repository, then use **Bun 1.4.3**:

```sh
bun install --frozen-lockfile --ignore-scripts
bun test src/
bun test/release.ts
bun run release:dry-run --check
bun run build
bun run docs:build
git diff --exit-code -- panel/main.js service/main.js
```

Both generated bundles, `panel/main.js` and `service/main.js`, are tracked so users
can install directly from GitHub. Include regenerated bundles with source changes.
The diff command reports any outstanding bundle changes: review and include them,
then rebuild and rerun it against the committed result to check freshness.

Keep changes focused and explain the problem, solution and test evidence in the PR.
Run the checks relevant to the affected surface:

- Logic/service: the backend tests above, including `src/transfer.ts`,
  `src/latest.ts`, `src/pins.ts` and `src/annotations.ts`; package smoke checks
  for service, manifest or installation changes.
- UI/preview/host integration: compiled browser checks; loading-bound benchmarks
  when changing pagination, caching or thumbnail loading.
- Documentation/site: documentation build and site checks when affected.
- Release automation: `bun test/release.ts` and `bun run release:dry-run --check`
  for changelog sections, version bumps and workflow wiring.

Commands, browser prerequisites, isolated fixtures and package checks are documented
in [Development](docs/development.md); use those instructions rather than a live
private session. State what you did not test and any environment limitations.

## Preserve the contracts

- Keep Session, Project/Chats, All and All projects scopes distinct. Do not infer
  that an unknown directory is Chats or the current project.
- Preserve provenance and source links. Adding an artifact inserts a reference only,
  never full contents, automatic model context or a sent message.
- Browsing other spaces must not retarget the current draft; OpenChamber owns it.
- Preserve preview isolation, authentication and bounded loading. See the
  [technical reference](docs/reference.md) for the existing boundaries.
- Keep English and French strings together in `src/locale.ts`; update both for UI
  changes. Update affected public documentation, including translations.
- Public screenshots must use synthetic fixtures only. Inspect them before sharing;
  never publish real sessions, private paths, tokens, logs or gallery index data.

## Upstream updates and releases

The SDK, OpenCode client and vendored renderer sources are pinned. Treat upgrades
as compatibility changes, not just dependency bumps: follow the
[compatibility checks](docs/compatibility.md), verify affected host contracts and
keep upstream provenance, notices and any required patch handling intact.

## Branches, versions and releases

The repository follows Git Flow. `main` is production, `develop` is integration,
and every change reaches `main` through a release or hotfix branch.

| Branch | Role | Merges into |
| --- | --- | --- |
| `main` | Released code; the repository install target | — |
| `develop` | Integration trunk | — |
| `feature/<ticket>-<slug>` | One ticket | `develop` (squash) |
| `release/vX.Y.Z` | Release window, version and changelog | `main` (merge commit) |
| `hotfix/<slug>` | Urgent fix cut from `main` | `main` (merge commit) |
| `release-please--branches--develop` | Automated release pull request | `develop` |
| `release-please--branches--main` | Automated hotfix release pull request | `main` |

SemVer is strict: a breaking contract or behavior change is major, a feature is
minor, a fix is patch. Before 1.0.0 a breaking change bumps the minor
(`bump-minor-pre-major`), so `0.3.0` becomes `0.4.0`, not `1.0.0`. Only `feat`,
`fix`, `perf`, `revert` and breaking commits open a release. `docs` and
`refactor` commits join the changelog of the next release; `chore`, `test`, `ci`,
`build` and `style` commits neither trigger a release nor appear in the changelog.

`package.json` is the single declared version. `.release-please-manifest.json`
mirrors it for release-please, the tag is `vX.Y.Z`, and the top `CHANGELOG.md`
section must match. `bun run release:dry-run --check` verifies this contract.

Normal release:

1. Merge feature pull requests into `develop` with conventional titles.
2. release-please opens or updates `chore: release X.Y.Z` on `develop`. Merge it
   when the release window opens; this is the only commit that bumps the version
   and changelog.
3. `release-branch.yml` cuts `release/vX.Y.Z` from that commit and opens a pull
   request to `main`. Merge it with a merge commit.
4. `release-tag.yml` creates the annotated tag on `main`, which triggers
   `release.yml` to package and publish the release with that version's notes.
   It then opens the `main` → `develop` back-merge; merge that with a merge
   commit so release-please keeps its release marker.

Hotfix: cut `hotfix/<slug>` from `main`, open a `fix:` pull request to `main`,
merge it, then merge the patch release pull request that
`hotfix-release-please.yml` opens on `main`. The tag workflow handles the rest.

If a release window is abandoned, revert the merged release pull request on
`develop` instead of editing the version by hand; release-please will recompute
the next release from the reverted state.

Validate a release without publishing anything:

```sh
bun run release:dry-run          # pending or prepared release, tag and changelog
bun run release:dry-run --check  # also validates the automation contract
bun run release:dry-run --from v0.3.0 --date 2026-11-01 --json
```

The dry-run only reads Git and repository files. It creates no tag, branch,
commit, pull request or release, needs no token and does not change distribution
configuration. Run it on a release branch before merging to `main`; it must leave
`git status` unchanged. See [Development](docs/development.md) for the maintainer
setup (PAT, branch protection and merge-commit policy).

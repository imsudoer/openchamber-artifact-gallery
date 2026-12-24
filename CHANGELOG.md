# Changelog

## 0.4.0 — 2026-12-24

- Read OpenCode through OpenChamber's authenticated local proxy
  (`OPENCHAMBER_OPENCODE_URL` and the service bearer) when the host provides it,
  declaring `provides: ["opencode"]`; `Service.discover()` remains as fallback.
- Raise the minimum host to OpenChamber 2.7.0 and update the pinned SDK and popup
  patch to 2.7.0.
- Index generated images from `openchamber_image`, local images embedded in
  `render.page` pages and inline SVGs from rendered pages. Inline SVGs open as
  standalone SVG previews.
- Bump the cached snapshot version to 2 rebuilds old indexes with the new sources.
- Keep persisted caches usable after an individual session read fails, and treat
  an older snapshot version as a normal rebuild instead of a storage error.
- Add tests for the OpenCode proxy branch, generated/page images, inline SVGs and
  cache validation.

## 0.3.0 — 2026-10-28

- Persist bounded gallery index snapshots with native OpenChamber storage and a
  shared service lease, with an in-memory fallback when storage is unavailable.
- Add cached, theme-aware project icons and refreshed public visual assets.
- Run every source test in CI and stabilize headless browser interactions/cleanup.
- Reconcile English/French privacy, storage and extension reference documentation.
- Add contribution guidelines and issue/pull-request templates.
- Check the baseline and latest OpenChamber host on pushes, pull requests and a
  weekly schedule, with manual candidate-version checks and isolated service tests.
- Document compatibility coverage, dependency upgrades and release maintenance in
  English and French. Compatibility captures stay outside public assets by default.

## 0.2.1 — 2026-10-28

- Install directly from the GitHub repository URL in OpenChamber Extensions.
  Both compiled entries now ship in Git; CI rejects stale bundles.
- English-first extension name, public presentation and screenshots.
- Redesigned landing page and searchable English/French documentation.
- Expanded screenshots showing the real OpenChamber UI with synthetic sources.

## 0.2.0 — 2026-10-28

First standalone public release.

- Contextual Session, Project/Chats and All scopes with a space explorer.
- Dated groups, source details and provenance-only composer attachments.
- Reopening attachment chips through the host bridge.
- Paginated metadata, two concurrent reads and at most six active thumbnails.
- Persisted preview, density, page-size, refresh and language preferences.
- English/French UI with host locale inheritance and an explicit override.
- Native semantic text sizes, embedded Geist Sans and host theme/radius tokens.
- Prebuilt archive, checksum, synthetic screenshots and static documentation site.

Known limits: host interface scale/padding are not exposed by SDK 2.5.2; external
fonts may fall back. Local host only. See the guide for complete boundaries.

## 0.1.0 — 2026-10-28

Local prototype integration: history collection, source index, native HTML
previews, filtering and source-session navigation. Not publicly distributed.

# Technical reference

## Scopes and navigation

- **Session** matches the active conversation by ID. A new session stays empty.
- **Project / Chats** follows that conversation's space.
- **All** includes projects, managed Chats and identifiable unclassified sources.
- **All projects** excludes Chats and unclassified sources.

Changing conversation preserves the scope. Search, type, page and expanded preview
reset; an explicit space filter under All stays selected. Unknown directories are
never inferred to be Chats or a shared current project.

Chats roots come from the local host's `/api/fs/home` endpoint, including custom,
legacy and canonical roots. This is a version-specific host route, not a public
SDK workspace API. If access is refused, classification stays unavailable; no
credential lookup is attempted to circumvent that refusal.

The full page has a space explorer. Panel and narrow views expose it through
**Explore** under All. Dates use the device's local timezone.

### Project icons

SDK projects contain only ID/name/directory. Initials render immediately; the panel
uses the authenticated service `GET /project-icon?id=…&origin=…&theme=light|dark`.
Only IDs from the latest `/sync` and its exact validated loopback origin are accepted.
The service GETs the internal, version-specific host route
`/api/projects/{encodeURIComponent(id)}/icon?theme=…` with no credentials,
`redirect: 'error'`, a 2.5-second timeout and a streamed 5 MiB limit. PNG, JPEG, SVG,
WebP and ICO MIME types only return `{mime,data}` (base64); other results return
`null`. Authentication failures keep the initial without credential lookup.

The panel converts base64 to Blob/object URL and uses `<img alt="">`, never inline
SVG. Its memory-only cache has at most 200 entries and 16 MiB of image file bytes
(before base64), keyed by origin/project/theme, with two requests in flight.
Eviction replaces displayed images with initials before revoking their URLs;
failures and evicted bytes are memoized to avoid retries on every render. Reopening,
toggling the setting or switching origin/theme starts fresh. Disabled mode ignores
late replies and makes no new requests. Closure also releases URLs. These bounds
do not cap decoded image memory or total RAM. **Project icons** is enabled by default
and saved in the existing native preferences; icons never enter storage or the index.

### Focused reader, Library and latest versions

**Full screen** opens the focused reader: the artifact render alone, with the
adaptive preview inset, a close control, the direct add/copy/download/pin actions,
and previous/next plus an `n / total` position slider for the already loaded page.
Arrow keys also move between artifacts while the reader chrome has focus. The
focused reader hides the resource list, latest/type/scope toolbar, pagination and
provenance, keeps exactly one preview frame, and never preloads another artifact.
Its **Annotations** toggle opens the existing annotations UI as a compact drawer.

**Library** is the resource manager: latest toggle, type and scope filters,
resource list, pagination, pins and annotations. It is reachable from the detail
view and from the focused reader; **Reader** returns to the focused mode on the
same artifact. Switching modes does not reload the preview. The focused reader
navigates only the rows already loaded in `viewerRows`; it does not request the
remaining pages. The Library keeps the full pagination.

The viewer promotes the existing detail dialog to the full panel and opens from a
card, the detail view or the pinned strip. Closing it restores the card menu
trigger or the detail view and its focus. It reuses the same sandboxed preview,
two concurrent source reads and one active preview in the viewer; thumbnails
unload while it is open.

Opening resolves the latest resource through the existing
`GET /index?...&latest=1` parameter, validated as `0` or `1`. File-backed rows
group by normalized absolute path; `render.page` rows group by exact
whitespace-normalized title within the selected Session, Project/Chats or All
scope; attachments are never grouped. The viewer requests at most 24 rows per
page and shows the displayed version's date, space, conversation, origin and
format. Its latest toggle, scope and type filter persist in instance storage under
`viewer-state`. A failed `/preview` replaces the stage with an explicit
unavailable state; earlier resource bytes are never reused.

### Pinned resources

**Pin** is available on cards, in the detail view and in the viewer. A pin stores
one small validated value under its own `pin:<uuid>` key with a random identity
assigned at pin time, the referenced `artifactId` and, for files and rendered
pages, the resource-resolution data (normalized path, or exact title, plus the
session or project anchor for the pin's scope). That anchor keeps a same-title or
same-path artifact in another session or project from being treated as the pinned
resource. A file pin follows the newest representation of its normalized path in
that scope; a page pin follows the newest exact title. Pins are capped at 200 with
an explicit refusal instead of silent eviction, and the pinned strip resolves each
artifact through `/item`. Periodic refresh is a local preference under
`pin-refresh`; it defaults on.

A pinned artifact refreshes at open, on demand from **Refresh source** in the
Library, and every 60 seconds while the viewer is visible, through the existing
`/preview` and `/index` reads and the
existing display path, so a frame-load hook runs on every replacement. Refresh is
suspended while the panel is hidden, while the preference is off and while an
element marked `data-annotation-editor="true"` is open. For an iframe page, scroll is
captured and restored through the vendored eval bridge; for Markdown, text and
CSV/TSV document text, the panel restores the preview container's scroll position.
A bridge failure degrades to no scroll restore. The frame is replaced by one
`srcdoc` assignment. A failed read leaves the previous frame and an explicit
unavailable notice; nothing is substituted. No pin or refresh action sends a
message or writes outside this instance.

On the panel surface only, the pinned strip also selects one compact preview above
the list. It reuses the same `/preview`, `/index`, sandbox and `display` path, and
adds at most one frame; while it is shown, the thumbnail budget drops from six to
five so the total stays at six. It reloads on selection, on **Refresh source**, on
panel reopen and when the panel becomes visible again, and it has no timer or
periodic refresh of its own. Unpinning the shown artifact hides it; a reload
selects the first pin whose source still resolves. The page surface keeps the
strip without this preview.

### Work Status section

`contributes.statusSection` reuses `panel/index.html` with the title
**Artifact Gallery**, an initial height of 260 px and `defaultExpanded: true`.
On `ctx.surface === 'status'` the page takes a dedicated path: it reads the
existing pins from instance storage, selects the most recent valid one, resolves
it through `GET /item` and renders one preview through the existing `display`
path and sandbox. It does not mount the gallery, restore the index cache, scan
sessions, start thumbnails or run gallery timers, and it never requests
`/index`. **Open** calls `host.openSurface('plugin:artifact-gallery')`. The
section reports its content height through one `ResizeObserver` and
`host.setHeight`, capped at 320 px, and disconnects it on `pagehide`. A theme
change reloads only the status preview; the empty and unavailable states stay
explicit. The frame is rebuilt from storage whenever the host shows it.

## Reusing an artifact

**Add to message** uses `host.attach` to add a provenance reference to the current
composer, without sending. Browsing another space does not retarget the draft.
The chip carries identifiers and a source link, not HTML or file contents. Clicking
it reopens the artifact through `host.onItem` and the service's `/item` route.
OpenChamber owns each session's draft.

Dragging from the sandboxed frame into the real host composer did not work in the
host check; the verified add button is the supported path. Full-content attachment
and cross-harness mentions are not implemented.

### Anchored annotations

In the viewer, a text selection in an HTML page preview becomes an anchored comment
through the vendored page bridge: the stored anchor is exactly the bridge's
`{text, prefix, suffix, start}` in the page's body-text space, capped at 2,000
characters. A selection the page cannot measure, and any artifact type without a
page frame, gets an explicit whole-artifact anchor instead of an approximate one.
Comments can be created, edited, deleted and listed; each one is stored under its
own instance key `annotation:<uuid>` and keyed to the stable artifact id, so
unpinning or reopening never hides it. The store refuses explicitly at 500
annotations and never prunes user data.

Marks are reposted after every preview frame load, and the panel verifies through
the vendored evaluation bridge which anchors the page actually painted. The mark
fill mixes the host selection token with the accent and adds a readable underline,
so it stays visible on both light and dark page surfaces. An anchor whose text is
gone stays stored and is labelled "anchor not found in this version"; when the
bridge or the Highlight API is unavailable, the panel claims nothing. Opening an
annotation editor marks it with `data-annotation-editor="true"` so a refresh can be
suspended. At phone width the viewer body scrolls with the pager outside it, and the
annotations heading/add row stays fixed while only the list scrolls.

**Insert a reference** adds a bounded chip through `host.attach` with
`{artifactId, sessionId, messageId, annotationId, anchor?}`; it never calls
prompt, send or compose. The chip's link carries an `annotation` parameter.
Clicking it reopens the viewer on the exact artifact and reveals the anchor; older
chips that only carry `artifactId` keep opening the detail view.

### Copy and download

**Copy** and **Download** are direct actions on every card and in the detail and
viewer views; **Copy** re-reads
the source when you act. Rendered pages and local HTML copy their HTML source;
Markdown, text and CSV/TSV copy their text. Images, PDF, Office and other binary
files copy their local path; an attachment with no local path gets an explicit
**Copy reference** action that copies the same bounded provenance reference used by
**Add to message** (title, space, session, message, source and link), never its
content. The host clipboard accepts at most 32,000 characters; longer content fails
explicitly and nothing is written. A clipboard refusal is shown as an error.

**Download** also re-reads the source, then the authenticated local service writes
the original bytes to `~/Downloads` with a safe name taken from the original file or
the title. Existing names get ` (1)`, ` (2)`, and so on; nothing is overwritten. A
rendered page saves its HTML source. A missing, moved or unreadable source fails
before any file is created. Content and path copies and the downloaded file include
no session IDs, message IDs, project names, directories or timestamps; only the
user's explicit reference copy carries that bounded provenance, and it never carries
artifact content.

The host's guest iframe is sandboxed without `allow-downloads`, so a browser anchor
download is blocked; the service write is the extension-only save path. No core or
SDK change is required.

## Appearance and language

The gallery uses `@openchamber/sdk/ui` and the theme supplied by `HostReadyContext`:
colors, font stacks, light/dark mode and corner radius. Its typography matches the
host's default semantic sizes: 14px headings, 13.5px labels, 12.5px metadata and 12px
small text at a 16px root. Geist Sans is embedded so authenticated guest asset URLs
do not prevent the default font from loading.

The gallery corrects the SDK's `.875rem` root assignment, which otherwise shrinks
rem-based labels twice. It does **not** access the parent DOM or private settings.

**Known host-contract limits in OpenChamber 2.5.2:**

- Interface scale and custom padding are not sent to extensions.
- Font/radius-only changes are not explicit dependencies of the host's ready
  snapshot. Reopening may be necessary to receive new values.
- Nonbundled CDN fonts are unavailable in the offline frame. Installed fonts and
  the received fallback stack still work; Geist Sans is included.
- Guest iframes are sandboxed without `allow-downloads`, so the gallery saves
  downloads through its local service instead of an anchor download.

These require upstream host/SDK support for complete synchronization. The gallery
does not advertise full appearance parity.

**Automatic / English / Français** lives in gallery Settings. Automatic follows
`ready.locale` (French locales → French, others → English); an explicit choice wins
across reloads. Returning to Automatic follows the current host locale again.
User-authored titles and artifacts are not translated. The host's extension entry
uses its fixed manifest label **Artifact Gallery**.

## Storage and boundaries

- A scan runs on opening. While visible, automatic refresh scans changed sessions
  roughly once a minute. Refresh requests a scan immediately; an in-flight scan may
  finish after the page closes. Turning automatic refresh off stops periodic scans.
- All session/message pages are traversed, including history before folder moves.
  Unchanged sessions skip message reads. Failed reads preserve existing references.
- Recognized sources: `render.page`, interrupted answer pages, browser captures,
  `file.open`, assistant Markdown links to local deliverables, image/PDF attachments.
  Code patches and incidental tool logs are excluded. This is not a filesystem crawl.
- The metadata index stores IDs, titles, paths, dates and provenance, never HTML or
  attachment bytes. The runtime index is memory-only, bounded to 400 KiB of
  serialized metadata; oldest updated sessions are evicted and oversized sessions
  skipped. The panel restores before sync and exports completed scans via `/cache`.
  Restore uploads stay below the SDK's 64,000-character request limit.
  Instance-scoped `host.storage` chunks (`gallery-index:<generation>:<n>`) stay
  at or below 48 KiB of UTF-8 JSON. `gallery-index:manifest` is committed last,
  then old chunks are removed. Two generations plus JSON escaping and the untouched
  `preferences` key fit below the 2 MiB/2000-key quota. A renewable 60-second service
  lease serializes panels and recovers after closure. This is not a transaction.
  Failed storage explicitly falls back to memory-only mode. The host removes native
  storage on uninstall. No runtime index uses `agent-os`; the old file is never
  read, migrated or deleted automatically. See [privacy](privacy.md).
- Each preview rechecks the source message and reads the current file. Deleted or
  moved sources can become unavailable. References are not backups.
- Resource bytes are temporary: keys expire after two minutes, with a 64 MiB cache
  budget. Two source reads run concurrently; six visible thumbnails stay active.
  Hidden-document, offscreen and modal-background thumbnails unload.
- Pagination replaces cards. The index endpoint returns a page of metadata, and a
  version token omits unchanged rows. These are loading bounds, not total RAM caps.
- The service uses authenticated loopback requests and `Service.discover()`. It
  never starts/reloads OpenCode or calls a model. OpenChamber owns its lifecycle.

HTML previews use the native renderer in an opaque, network-blocked iframe. Saved
answers remain readable; old requests cannot be submitted. Inline local images
use the native 10 MiB/image and 25 MiB/page limits. Standalone images allow 10 MiB;
documents allow 20 MiB, with a separate encoded-attachment limit before decoding.

Markdown, text and CSV/TSV render as text. HTML files can render locally; external
and relative assets are not loaded. PDF/Office files link to their source session
for the native reader. Only the local instance is supported; narrow-viewport tests
do not establish support for the mobile or VS Code extension hosts.

## Measurements and verification

Synthetic comparison on 2026-10-28: 1,000 references, ten pages of 24 cards,
1440×900 Chromium viewport, same observation window. The default page size is 12.

| Measurement | Initial 0.1.0 | Contextual implementation |
| --- | ---: | ---: |
| Mounted cards after ten pages | 240 | 24 |
| Active thumbnail iframes | 20 | 6 |
| Guest DOM nodes | 1,964 | 343 |
| Initial index response | 331,769 B | 8,848 B |
| Unchanged index response | 331,769 B | 376 B |

The final appearance/language run observed 100 preview reads and 13,228,693 bytes
of guest JS heap; the initial baseline observed 206 and 19,196,353 respectively.
Heap/read counts vary by run. No total process RAM/CPU ceiling has been measured.

Verified locally: 34 backend tests / 225 assertions; compiled browser checks for
scope retention, cross-space attachments, chip reopening, persisted preferences,
locale priority, loaded fonts, theme tokens, isolation, stale answers, filters,
desktop/mobile overflow, type-adaptive copy, download, missing-source refusal,
clipboard refusal, direct copy/download/full-screen actions with one small overflow
menu, inline themed icons, keyboard focus
restoration, reduced motion, live announcements, long unbroken titles and a
preference-write retry. Real OpenChamber checks observed the running service,
gallery navigation, provenance attachment without sending, reopening that chip
in the real host, and corrected 13.5px titles with Geist loaded. Linux CI also
passed the backend, browser, loading-bound and packaged Node service checks.

No Safari, Firefox, physical-device or remote-host qualification. The built-in
extension registry is maintainer-controlled; publication does not imply listing.

## Disable, update or remove

For URL installs, use the native update controls in Settings → Extensions.
For folder installs, disable **Artifact Gallery** before replacing its installed
folder, then re-enable it. Keep an older release folder to roll back. Remove
unregisters the extension; it does not delete conversations or deliverables.

Refresh reconstructs missing/evicted metadata from sources. To clear all native
extension storage, uninstall and reinstall (this also resets preferences). Neither
operation deletes sources or the old legacy file. Keep private caches out of reports.

# Find an artifact

## Choose how far to look

| Scope | What you see |
| --- | --- |
| **Session** | Artifacts from the active conversation. A new conversation starts empty. |
| **Project / Chats** | Artifacts in the active conversation's space. |
| **All** | Projects, managed Chats and identifiable sources with no known space. |
| **All projects** | Project sources only, excluding Chats and unknown spaces. |

![The gallery explorer inside OpenChamber](assets/host-gallery.png)

The full page has a space explorer. In the side panel or a narrow window, select
**All**, then **Explore** to choose a space. When the index has dropped older
sessions, it shows **Indexed** and an incomplete-index notice. An unidentified
project is never treated as Chats.

## Search, filter and browse by date

Search by title or source conversation, then use the type filter to narrow results
to pages, images, tables or documents. Dates and times use your device's timezone.
The view shows 12 artifacts per page by default; choose 24 in gallery Settings.
The side panel uses rows: open the artifact, open it full screen, or use **⋯** for
the other actions. The full gallery page keeps its larger thumbnails.

Page controls appear when there is more than one page and replace the visible
artifacts. An empty view, a scan in progress and a failed read have separate
messages. A read failure offers **Try again** and preserves existing results.

## Focused reader and Library

Choose **Full screen** on a card thumbnail, in the detail view or on a pinned
preview. The focused reader fills the panel with the artifact alone: its adaptive
preview inset, a close control, the direct add/copy/download/pin actions, and
previous/next plus an `n / total` slider for the page already loaded. Arrow keys
also move between artifacts. It keeps the preview sandbox and loading bounds,
shows one preview frame, never preloads another artifact, and closes back to the
exact card or detail view you came from. **Annotations** opens the existing
annotations UI as a compact drawer.

**Browse artifacts** opens the resource manager on the same artifact: the **Newest**
toggle, type and scope filters, resource list, pagination, pins and annotations.
It is reachable from the detail view and from the focused reader; **Reader**
returns to the focused mode. The focused reader navigates only the loaded page;
the Library keeps the full pagination.

The **Newest** toggle groups artifacts by resource: files by their
normalized path, and immutable rendered pages by their exact title within the
selected scope. While it is active, a short helper under the toggle recalls that
rule; its tooltip gives the full explanation. Attachments are never grouped. Combine it with the type filter
and the Session, Project/Chats or All scope. The displayed date, space,
conversation and origin identify the version you are reading. Library filters and
the latest toggle persist on this OpenChamber instance. A missing or moved source
is shown as unavailable; the Library never substitutes an earlier preview.

## Comment on an artifact

In the viewer, select text in an HTML page preview and choose **Annotate selection**
to anchor a local comment to that exact passage. In the focused reader, open
**Annotations** first to reach the same list and controls. Other artifact types, and
selections the page cannot measure, get an explicit **whole artifact** anchor
instead of an approximate one. Comments can be edited or deleted from the list.

Annotations stay on this OpenChamber instance, are keyed to the artifact and
remain readable when its source disappears. **Insert a reference** adds a
provenance chip to the current draft; it never sends a message. Opening that chip
reopens the viewer on the anchor. If a later version no longer contains the
quoted text, the comment stays stored and is labelled as an anchor not found in
this version.
## Pin a resource

**Pin** on a card, in the detail view or in the viewer keeps an artifact in view
under a local identity assigned at pin time. Pinned artifacts stay listed in a
**Pinned** strip above the gallery, outside the current filters, and the pin
survives panel reloads. Unpinning removes only the pin.

In the side panel, the pinned strip also drives one compact preview above the
list. Choose a chip to show that artifact there; **Refresh source** re-reads it,
**Full screen** opens the focused reader, and unpinning the shown artifact hides
it. The preview reloads when the panel reopens or becomes visible again. It has no
periodic refresh of its own, and while it is shown at most five thumbnails stay
active. The full page keeps the pinned strip without this preview.

The same most recent pin feeds the **Artifact Gallery** section in Work Status.
It shows one compact live preview, with **Open** to reach the full gallery or
reader. The section reads only the pins and the pinned source: it does not scan
sessions, restore the index cache or run gallery timers. With no pin it shows a
short empty state and the same **Open** action.

A pinned artifact re-reads its source when opened and when you choose **Refresh
source** in the Library; while the viewer is visible it also refreshes every
60 seconds. Periodic refresh pauses while the panel is hidden and can be turned
off in Settings. The Library shows the time of the last refresh. A file is re-read
from its source; a file pin follows the newest representation of its normalized
path in the pin's scope, and an immutable page is re-resolved only as the newest
render with the exact pinned title there. The viewer keeps its scroll position
(iframe page or document text) and the parent's zoom, and it is replaced in one
step. An unavailable source is labelled explicitly; the previous frame stays and
nothing is substituted.

## When you change conversation

Your chosen scope stays selected. The search, type filter, page and expanded preview
reset. If you explicitly selected a space under **All**, that space stays selected.

The **Add to draft** destination follows the active conversation, not the space
you are exploring. [Learn how references work](reuse.md).

## Keep the index current

Opening the gallery requests a scan. While visible, automatic refresh checks for
changed sessions roughly once a minute. Use **Refresh** after creating a new artifact.
You can turn periodic refresh off in gallery Settings; a scan already running may
still finish. Failed source reads preserve existing references.

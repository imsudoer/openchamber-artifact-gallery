# Preview & reuse

## Open the original

Select an artifact to expand it. The detail view puts actions first, then a short
source summary. Expand **Details (7 fields)** for the full provenance, or choose
**View session** in **⋯**. If an unavailable source cannot be previewed, retry or
return to the list; actions that need the source are unavailable.

![Expanded artifact in OpenChamber with provenance](assets/host-preview.png)

| Format | Preview behavior |
| --- | --- |
| Rendered page / local HTML | Interactive, isolated HTML preview; external resources do not load. |
| Image / capture | Image preview, up to 10 MiB. |
| Markdown, text, CSV / TSV | Readable text; tables are shown as their source text. |
| PDF / Office | Source-session link for the host's native reader. |

Saved answers in old interactive pages remain readable. Expired requests cannot
be submitted again. Previews read the source at opening time, so removed or moved
files may no longer be available.

## Open a render beside the chat

On desktop, open an assistant message’s **⋯** menu and choose **Open render beside
chat**. Artifact Gallery opens in the host’s side panel, on the right by default.
If the message contains several HTML renders, choose one from the titles in
message order. If it contains none, the panel says **No render in this message.**
The panel reads the message directly, without relying on the gallery index.
To answer a form, use the original render in the chat.

## Focused reader and Library

**Full screen** opens the focused reader: the artifact alone, with its adaptive
preview inset, a close control, the direct add/copy/download/pin actions, and
previous/next plus an `n / total` slider for the loaded page. Arrow keys also move
between artifacts. **Annotations** opens the existing annotations UI as a compact
drawer. The focused reader shows one preview frame and never preloads another
artifact.

**Browse artifacts** opens the resource manager on the same artifact: latest filters,
resource list, pagination, pins and annotations. It is reachable from the detail
view and from the focused reader; **Reader** returns to the focused mode. The
focused reader navigates only the loaded page; the Library keeps the full
pagination.

![Focused reader showing the artifact alone](assets/host-reader.png)

## Copy or download

Use **Copy** directly on a card, or in the detail and viewer views. Rendered
pages and local HTML copy their HTML source; Markdown, text and CSV/TSV copy
their text. Images, PDF, Office and other binary files copy their local path; an
attachment with no path gets **Copy reference**, which copies the same bounded
provenance reference as **Add to message** (title, space, session, message, source
and link), never its content. The clipboard accepts up to 32,000 characters; longer
content fails explicitly, and a clipboard refusal is shown as an error.

Choose **Download** next to it to save the original bytes to your
Downloads folder. The name comes from the original file or the title; an
existing name gets a numeric suffix. A rendered page saves its HTML source. A
missing or moved source fails before any file is written. Content and path copies
and the downloaded file contain only the artifact content (or its path), never
session, message, project or timestamp metadata. Only the explicit reference copy
carries that bounded provenance, and it never carries artifact content.

## Add it to your message

1. Keep the destination conversation active.
2. Find the artifact in any scope.
3. Choose **Add to message** on its card or expanded preview.
4. Review the reference chip in your composer, write your message and send when ready.

![An artifact reference in the OpenChamber composer](assets/host-reuse.png)

The chip contains identifiers and provenance, **not the full HTML or file bytes**.
It does not silently load the artifact into model context. Ask the agent to inspect
the referenced source when you want it to use the content.

Click the chip to reopen the artifact. OpenChamber owns the draft for each session.
Browsing another project never redirects that draft.

## Current boundaries

Use the **Add to message** button. Drag-and-drop from the sandboxed extension frame
is not supported. Downloads go to your Downloads folder through the gallery's local
service; the sandboxed frame cannot trigger a browser download directly. Full-content
attachments and cross-harness mentions are not implemented.
[See storage and preview limits](privacy.md).

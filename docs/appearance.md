# Appearance & language

## Follow OpenChamber

The gallery follows the host's light/dark theme, supplied colors, font stack and
corner radius. Geist Sans is bundled for reliable offline rendering. The extension
uses OpenChamber's default semantic text sizes.

![The gallery in the real OpenChamber light theme](assets/host-light.png)

::: info SDK 2.5.2 limits
Custom interface scale and padding are **not transmitted to extensions**. Font- or
radius-only changes may need the gallery to be reopened before the host sends new
values. Nonbundled web fonts can fall back to installed fonts. Complete appearance
synchronization requires host/SDK support.
:::

## Project icons

**Gallery settings → Project icons** is enabled by default. The explorer and its
menu show the initial immediately, then try the project's original/custom image
for the current theme. This is best effort: missing images or host authentication
requirements keep the initial. Turning it off releases images and stops requests.
Only this preference is saved; image bytes stay in memory.

## Artifact actions and keyboard

Each card keeps **Add to message** and **Pin** visible, adds **Copy**, **Download**
and **Full screen** as direct icon actions, and keeps only **View session** in a
single small overflow menu. The detail and viewer views show copy and download as
icon-and-text buttons, and the detail view also exposes full screen directly. A
compact type badge in each card's metadata row marks the broad format — page, image,
document or table — without covering the rendered page's own title. The toolbar's
Settings and Refresh controls keep the host's icon-and-text form. Actions use inline
line icons that inherit the host colors in light and dark themes; no raster image or
emoji stands in for a control.

Everything is reachable from the keyboard. `Tab` moves between controls, `Enter` or
`Space` activates them, arrow keys move inside the actions menu, and `Escape` closes
it. Focus returns to the control that opened a menu, a preview or a settings dialog,
including after the gallery repaints a scope, a space or a page. Action results are
announced through polite status and alert regions, and a compact **Last read** line
shows when the index was last refreshed.

Hover and focus transitions are short and subtle. With the host's reduced-motion
preference, transitions and animations are disabled.

## Choose a language

Open **Gallery settings → Language**:

- **Automatic** follows OpenChamber: French locales use French; other locales use English.
- **English** or **Français** saves a persistent choice that overrides the host locale.

Return to Automatic to follow the host again. Artifact titles and source content
are never translated. The host's extension entry always uses the manifest label
**Artifact Gallery**. This website defaults to English independently of app language.

## Keep previews comfortable

![Gallery preferences inside OpenChamber](assets/host-settings.png)

Gallery Settings also controls automatic refresh, 12/24 cards per page and preview
loading. Preferences are grouped under **Display**, **Updates** and **Spaces** with
small inline icons; the same preferences and saved values are unchanged. Choose
**On opening only** if you want no live card thumbnails; expanded previews still
work.

The same gallery adapts to narrow windows. These viewport checks are not a claim
of support for OpenChamber's mobile or VS Code hosts.

![Gallery in a narrow OpenChamber window, with fictional data](assets/host-narrow.png)

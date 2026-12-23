import { connectHost, type HostReadyContext, type AttachIssueRequest, type GuestMessageItem } from '@openchamber/sdk';
import { applyHostReady, mountButton, mountMenu, mountSearchField, mountSelect, type MenuProps } from '@openchamber/sdk/ui';
import { fontCss, previewDocument, previewThemeMessage } from './preview';
import { icon, type IconName } from './icons';
import type { Library, MessageRender } from './library';
import { locale, setLocale, t, type Language } from './locale';
import { chunksFor, readCache, persistCache, withCacheLease } from './cache';
import { ProjectIcons } from './project-icons';
import { CLIPBOARD_MAX, CLIPBOARD_OVERSIZE, copyMode } from './transfer';
import { resourceKey } from './latest';
import { PIN_REFRESH_KEY, PIN_REFRESH_MS, pinFor, pinPreference, periodicRefreshAllowed, readPins, removePin, resolvePin, writePin, type Pin } from './pins';
import { createPreviewFrameHost, PREVIEW_BRIDGE_CHANNEL, type PreviewFrameHost } from '../vendor/previewFrameHost';
import { htmlRenderMarksMessage, htmlRenderRevealMessage, readHtmlRenderFrameMessage } from '../vendor/htmlRender';
import { ANNOTATION_MAX, ANNOTATION_PREFIX, COMMENT_MAX, annotationKey, annotationRefusal, annotationReference, anchorFor, readReference, validateAnnotation, type Anchor, type Annotation } from './annotations';

type Item = ReturnType<Library['list']>[number];
type Index = ReturnType<Library['index']>;
type Preferences = { previews: 'visible' | 'manual'; density: 'comfortable' | 'compact'; pageSize: 12 | 24; automatic: boolean; projectIcons: boolean; language: Language };
type ViewerState = { latest: boolean; scope: 'session' | 'space' | 'all'; type: string };
type ViewerMode = 'focus' | 'library';
const host = connectHost(), app = document.getElementById('app')!;
// Embedded fonts also work behind the host's per-document guest asset token.
const fonts = document.createElement('style'); fonts.textContent = fontCss; document.head.append(fonts);
const el = (tag: string, className = '', text = '') => { const node = document.createElement(tag); node.className = className; node.textContent = text; return node; };
const button = (label: string, action: () => void, className = '') => { const node = document.createElement('button'); node.type = 'button'; node.className = className; node.textContent = label; node.onclick = action; return node; };
const iconButton = (name: IconName, label: string, action: () => void, className = 'icon-button') => { const node = button('', action, className); node.setAttribute('aria-label', label); node.title = label; node.append(icon(name)); return node; };
const kinds: Record<string, string> = { page: 'Pages rendues', image: 'Images', document: 'Documents', table: 'Tableaux' };
const typeLabels: Record<string, string> = { page: 'Page', image: 'Image', document: 'Document', table: 'Tableau' };
let context: HostReadyContext, initialized = false, mounted = false;
let items: Item[] = [], spaces: NonNullable<Index['spaces']> = [], result: Index | null = null;
let scope: 'session' | 'space' | 'all' = 'session', project = 'all', type = 'all', query = '', page = 1;
let settings: Preferences = { previews: 'visible', density: 'comfortable', pageSize: 12, automatic: true, projectIcons: true, language: 'auto' };
const projectIcons = new ProjectIcons(request);
let iconProjects = new Set<string>();
let lastSync = 0, refreshing = false, fetching = false, pending = false, viewEpoch = 0, version = '', generation = 0;
let loadedView = -1, indexError = '';
let timer: ReturnType<typeof setTimeout>, searchTimer: ReturnType<typeof setTimeout>, contextTimer: ReturnType<typeof setTimeout>;
let saveQueue = Promise.resolve(), pendingFocus = '', returnFocus: HTMLElement | null = null;
let pendingItem: string | null = null;
let messageVersion = 0;
let renderedMessage: GuestMessageItem | null = null;
const messageRender = el('section', 'message-render');
let modalVersion = 0, activePreview: HTMLIFrameElement | null = null;
let detail: Item | null = null;
let viewerState: ViewerState = { latest: true, scope: 'session', type: 'all' };
let viewerRows: Item[] = [], viewerSelected: Item | null = null, viewerReturn: Item | null = null;
let viewerPage = 1, viewerPages = 1, viewerTotal = 0, viewerEpoch = 0, viewerSave = Promise.resolve();
let viewerMode: ViewerMode = 'focus';
let viewerTitle: HTMLElement, viewerProvenance: HTMLElement, viewerList: HTMLElement, viewerPreview: HTMLElement, viewerActions: HTMLElement, viewerStatus: HTMLElement, viewerActionStatus: HTMLElement, viewerActionError: HTMLElement, viewerPager: HTMLElement;
let viewerToolbar: HTMLElement, focusBar: HTMLElement, focusPrev: HTMLButtonElement, focusNext: HTMLButtonElement, focusCounter: HTMLElement, focusRange: HTMLInputElement, focusNote: HTMLElement, focusAnnotationsButton: HTMLButtonElement, focusLibraryButton: HTMLButtonElement, readerButton: HTMLButtonElement;
let viewerRefreshButton: HTMLButtonElement, viewerRefreshStatus: HTMLElement, viewerLastRefresh = 0, viewerRefreshing = false, viewerRefreshTimer: ReturnType<typeof setTimeout>;
let pins: Pin[] = [], pinRows = new Map<string, Item | 'missing'>(), pinRowsLoaded = false, pinRefresh = { periodic: true };
let miniPin: string | null = null, miniLoadedPin: string | null = null, miniVersion = 0, miniRefreshing = false, miniSuppressed = false, miniLastRefresh = 0;
let miniRefreshButton: HTMLButtonElement | null = null;
// Work Status is a separate lightweight surface: one pin, one preview, no gallery state.
let statusMounted = false, statusSizes: ResizeObserver | null = null, statusHeight = 0, statusVersion = 0, statusLoading = false, statusPin: Pin | null = null, statusItem: Item | null = null;
let statusRoot: HTMLElement, statusTitle: HTMLElement, statusPreview: HTMLElement, statusEmpty: HTMLElement, statusMeta: HTMLElement, statusOpen: HTMLButtonElement;
let viewerAnnotations: HTMLElement, annotationAdd: HTMLButtonElement, annotationStatus: HTMLElement, annotationError: HTMLElement, annotationEditorSlot: HTMLElement, annotationList: HTMLElement;
// Annotations are keyed by artifact id (ADR 0002), one instance key each; nothing here is pin state.
let annotations: Annotation[] = [], annotationsArtifact = '', pendingSelection: { text: string; anchor?: Anchor } | null = null;
let annotationEditor: { id?: string; kind: 'text' | 'whole'; anchor?: Anchor } | null = null;
let focusedAnnotation = '', pendingDelete = '', resolvedAnnotations: Set<string> | null = null, pendingAnnotation: string | null = null;
let annotationHost: PreviewFrameHost | null = null;
let frameReady = false, pendingReveal: Anchor | null = null;
let cacheReady = false, cacheRestored = false, cacheSaving = false, disposed = false, cacheWarning = '';
let cacheTimer: ReturnType<typeof setTimeout>;

function withCacheStorage<T>(action: (storage: typeof host.storage, owner: string, renew: () => Promise<void>) => Promise<T>): Promise<T> {
  return withCacheLease(host.storage, request, () => disposed, action);
}
function cacheFailed() { cacheWarning = 'Cache indisponible : mode mémoire, reconstruction depuis les sources.'; renderStatus(); }
async function persistWhenSettled() {
  if (cacheSaving || disposed) return;
  cacheSaving = true; clearTimeout(cacheTimer);
  try {
    const running = await withCacheStorage(async storage => {
      const saved = await request('/cache');
      return persistCache(storage, saved, cacheRestored);
    });
    if (running) { cacheTimer = setTimeout(() => void persistWhenSettled(), 1500); return; }
    cacheWarning = ''; renderStatus();
  } catch { cacheFailed(); }
  finally { cacheSaving = false; }
}
const header = el('header', 'toolbar'), actions = el('div', 'toolbar-actions'), scopes = el('div', 'scope-tabs'), scopeContext = el('div', 'scope-context');
const layout = el('div', 'gallery-layout'), explorer = el('nav', 'explorer'), work = el('div', 'gallery-work'), controls = el('div', 'controls');
const pinned = el('section', 'pinned'); pinned.setAttribute('aria-label', 'Ressources épinglées');
// One compact pinned preview in the panel sidebar; the page surface keeps the strip only.
const mini = el('section', 'mini'); mini.setAttribute('aria-label', 'Aperçu épinglé'); mini.hidden = true;
const miniHead = el('header', 'mini-head'), miniTitle = el('h2', 'mini-title'), miniActions = el('div', 'mini-actions'), miniPreview = el('div', 'mini-preview'), miniStatus = el('p', 'mini-status');
miniStatus.setAttribute('role', 'status'); miniStatus.setAttribute('aria-atomic', 'true');
miniHead.append(miniTitle, miniActions); mini.append(miniHead, miniPreview, miniStatus);
const notice = el('p', 'notice'), errorLine = el('p', 'error'), transferStatus = el('p', 'transfer-status'), content = el('section', 'content'), destination = el('p', 'destination'), footer = el('footer', 'gallery-footer'), lastRead = el('p', 'last-read');
const indexNote = el('p', 'index-note');
notice.setAttribute('role', 'status'); errorLine.setAttribute('role', 'alert'); transferStatus.setAttribute('role', 'status');
errorLine.setAttribute('aria-atomic', 'true'); transferStatus.setAttribute('aria-live', 'polite'); transferStatus.setAttribute('aria-atomic', 'true');
content.setAttribute('aria-label', 'Artefacts'); explorer.setAttribute('aria-label', 'Explorer les espaces');
scopes.setAttribute('role', 'group'); scopes.setAttribute('aria-label', 'Portée de la galerie');
const dialog = document.createElement('dialog'); dialog.className = 'preview-dialog'; dialog.setAttribute('aria-labelledby', 'preview-title');
const projectMenu = el('div', 'project-menu'); projectMenu.id = 'project-menu'; projectMenu.setAttribute('popover', 'auto');
const exploreButton = button('Explorer', () => projectMenu.showPopover(), 'plain-button explore-button');
exploreButton.setAttribute('aria-haspopup', 'true'); exploreButton.setAttribute('aria-controls', 'project-menu'); exploreButton.setAttribute('aria-expanded', 'false');
projectMenu.addEventListener('toggle', () => { exploreButton.setAttribute('aria-expanded', String(projectMenu.matches(':popover-open'))); renderSpaces(projectMenu); });
let search: ReturnType<typeof mountSearchField>, typePicker: ReturnType<typeof mountSelect>, settingsButton: ReturnType<typeof mountButton>, refreshButton: ReturnType<typeof mountButton>;
let settingsNode: HTMLButtonElement, refreshNode: HTMLButtonElement;

// Bound source reads across thumbnails and the expanded preview, including resource chunks.
let reads = 0; const waiters: (() => void)[] = [];
class GalleryRequestError extends Error {
  constructor(message: string, readonly status: number, readonly path: string) { super(message); }
}
async function request(path: string, body?: unknown) {
  const source = /^\/(preview|resource|copy|download|message-renders)\?/.test(path);
  if (source) { if (reads >= 2) await new Promise<void>(resolve => waiters.push(resolve)); else reads++; }
  try {
    const response = await host.serviceRequest({ method: body === undefined ? 'GET' : 'POST', path, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const data = typeof response.body === 'string' ? JSON.parse(response.body) : response.body;
    if (response.status < 200 || response.status >= 300) throw new GalleryRequestError(t(data?.error || 'Lecture impossible ({status}).', { status: response.status, count: CLIPBOARD_MAX }), response.status, path);
    return data;
  } finally { if (source) { const next = waiters.shift(); if (next) next(); else reads--; } }
}
function report(error: unknown) { errorLine.textContent = t(error instanceof Error ? error.message : 'Connexion indisponible.'); }
const copyLabels = { content: 'Copier le contenu', path: 'Copier le chemin', reference: 'Copier la référence' } as const;
const copyLabel = (item: Item) => t(copyLabels[copyMode(item)]);
async function copyArtifact(item: Item, status: HTMLElement, errors: HTMLElement) {
  status.textContent = t('Copie en cours…'); errors.textContent = '';
  try {
    const payload = await request('/copy?id=' + item.id);
    // A reference copy is the user's explicit provenance gesture; content and path copies stay artifact-only.
    const text = payload.mode === 'reference' ? referenceText(item) : payload.text;
    if (text.length > CLIPBOARD_MAX) throw Error(CLIPBOARD_OVERSIZE);
    try { await host.writeClipboard(text); }
    catch { throw Error('Copie impossible : le presse-papiers a refusé le contenu.'); }
    status.textContent = t(payload.mode === 'content' ? 'Contenu copié.' : payload.mode === 'path' ? 'Chemin copié.' : 'Référence copiée.');
  } catch (error) {
    status.textContent = '';
    errors.textContent = t(error instanceof Error ? error.message : 'Copie impossible : le presse-papiers a refusé le contenu.', { count: CLIPBOARD_MAX });
  }
}
async function downloadArtifact(item: Item, status: HTMLElement, errors: HTMLElement) {
  status.textContent = t('Téléchargement…'); errors.textContent = '';
  try {
    const saved = await request('/download?id=' + item.id, {});
    status.textContent = t('Enregistré dans Téléchargements : {name}.', { name: saved.name });
  } catch (error) {
    status.textContent = '';
    errors.textContent = t(error instanceof Error ? error.message : 'Téléchargement impossible.');
  }
}
async function openSession(item: Item) {
  try { await host.openSession(item.sessionId); closeDialog(); }
  catch (error) { report(error); }
}
const pinnedPin = (artifactId: string) => pins.find(pin => pin.artifactId === artifactId);
/** The pin whose resource currently resolves to this row: its own artifact, or the pinned page title. */
const pinForViewer = (item: Item) => pins.find(pin => resolvePin(pin, [item])?.id === item.id);
/** A pin keeps its random local identity across refreshes and reopenings (ADR 0002). */
async function togglePin(item: Item, control?: HTMLButtonElement) {
  const existing = pinForViewer(item);
  try {
    if (existing) { await removePin(host.storage, existing.pinId); pins = pins.filter(pin => pin.pinId !== existing.pinId); }
    else {
      // A viewer pin follows the viewer's scope; a card or detail pin follows the gallery scope.
      const pinScope = dialog.open && dialog.classList.contains('viewer-dialog') ? viewerState.scope : scope;
      const pin = pinFor(item, pinScope, crypto.randomUUID(), Date.now());
      await writePin(host.storage, pin); pins = [pin, ...pins];
      if (miniEnabled()) { miniPin = pin.pinId; miniSuppressed = false; miniLastRefresh = 0; }
    }
    if (existing && miniPin === existing.pinId) { miniPin = null; miniSuppressed = true; miniVersion++; }
    pinRows = new Map([...pinRows].filter(([id]) => pinnedPin(id)));
    if (!existing) pinRows.set(item.id, item);
    if (control) {
      control.setAttribute('aria-pressed', String(!existing));
      control.setAttribute('aria-label', t(existing ? 'Désépingler {title}' : 'Épingler {title}', { title: item.title }));
      control.title = control.getAttribute('aria-label')!;
    }
    renderPinned(); schedulePinRefresh();
    // The open viewer already re-read this source, so pinning it now has a truthful refresh date.
    if (viewerSelected?.id === item.id) { if (!existing) viewerLastRefresh = Date.now(); updateViewerChrome(item); }
    transferStatus.textContent = t(existing ? 'Épingle retirée.' : 'Artefact épinglé.');
  } catch (error) { reportPin(error); }
}
/** A refusal raised from the modal viewer must be visible in the viewer, not behind it. */
function reportPin(error: unknown) {
  const message = t(error instanceof Error ? error.message : 'Connexion indisponible.');
  if (dialog.open && dialog.classList.contains('viewer-dialog')) viewerActionError.textContent = message;
  else report(error);
}
function pinToggle(item: Item) {
  const isPinned = Boolean(pinForViewer(item));
  const control = iconButton('pin', t(isPinned ? 'Désépingler {title}' : 'Épingler {title}', { title: item.title }), () => void togglePin(item, control), 'icon-button pin-toggle');
  control.setAttribute('aria-pressed', String(isPinned));
  control.dataset.focus = 'pin:' + item.id;
  return control;
}
/** Pinned artifacts stay reachable outside the current filters; a gone source stays explicit. */
function renderPinned() {
  pinned.replaceChildren(); pinned.hidden = !pins.length;
  if (pins.length) {
    pinned.append(el('h2', '', t('Épinglés')));
    const list = el('div', 'pinned-list');
    for (const pin of pins) {
      const row = pinRows.get(pin.artifactId), title = row && row !== 'missing' ? row.title : t(pinRowsLoaded ? 'Source indisponible' : 'Chargement…');
      const item = el('div', 'pinned-item'), open = button('', () => {
        if (!row || row === 'missing') return;
        if (miniEnabled()) selectMini(pin); else void openViewer(row, open, 'card', false, 'library');
      }, 'pinned-open');
      open.dataset.focus = 'pin:' + pin.pinId;
      if (miniEnabled()) open.setAttribute('aria-pressed', String(miniPin === pin.pinId));
      open.append(el('span', 'pinned-title', title), el('span', 'pinned-meta', t('Épinglé · {date}', { date: dateLabel(new Date(pin.createdAt)) })));
      open.disabled = !row || row === 'missing';
      const unpin = iconButton('pin', t('Désépingler {title}', { title }), () => void unpinFromStrip(pin), 'icon-button pin-toggle');
      unpin.setAttribute('aria-pressed', 'true');
      item.append(open, unpin); list.append(item);
    }
    pinned.append(list);
  }
  renderMini();
}
async function unpinFromStrip(pin: Pin) {
  try {
    await removePin(host.storage, pin.pinId); pins = pins.filter(entry => entry.pinId !== pin.pinId); pinRows.delete(pin.artifactId);
    if (miniPin === pin.pinId) { miniPin = null; miniSuppressed = true; miniVersion++; }
    renderPinned(); schedulePinRefresh(); if (viewerSelected?.id === pin.artifactId) updateViewerChrome(viewerSelected); transferStatus.textContent = t('Épingle retirée.');
  }
  catch (error) { report(error); }
}
async function loadPinRows() {
  const next = new Map<string, Item | 'missing'>();
  for (const pin of pins) {
    try { next.set(pin.artifactId, await request('/item?id=' + pin.artifactId)); }
    catch { next.set(pin.artifactId, 'missing'); }
  }
  pinRows = next; pinRowsLoaded = true; renderPinned(); selectFirstMini();
}
/** The compact preview exists only in the panel; the full page keeps the pinned strip alone. */
function miniEnabled() { return context.surface === 'panel'; }
function miniRow(): Item | null {
  const pin = miniPin ? pins.find(entry => entry.pinId === miniPin) : undefined;
  const row = pin ? pinRows.get(pin.artifactId) : undefined;
  return row && row !== 'missing' ? row : null;
}
function miniActive() { return miniEnabled() && !mini.hidden && Boolean(miniRow()); }
function selectFirstMini() {
  if (!miniEnabled() || miniPin || miniSuppressed) return;
  const pin = pins.find(entry => { const row = pinRows.get(entry.artifactId); return row && row !== 'missing'; });
  if (!pin) return;
  miniPin = pin.pinId; miniLastRefresh = 0; renderPinned();
}
function selectMini(pin: Pin) {
  const row = pinRows.get(pin.artifactId);
  if (!row || row === 'missing') return;
  miniPin = pin.pinId; miniSuppressed = false; miniLastRefresh = 0;
  renderPinned();
}
function renderMini() {
  if (!miniEnabled()) { mini.hidden = true; return; }
  const wasHidden = mini.hidden, item = miniRow();
  mini.hidden = !item;
  if (!item) {
    miniLoadedPin = null; miniVersion++; miniPreview.replaceChildren(); miniStatus.textContent = ''; delete miniStatus.dataset.tone;
    if (!wasHidden) scheduleThumbnails(); return;
  }
  miniTitle.textContent = item.title; miniTitle.title = item.title;
  miniActions.replaceChildren();
  miniRefreshButton = iconButton('refresh', t('Rafraîchir la source'), () => void loadMini(item, true), 'icon-button mini-refresh');
  miniRefreshButton.disabled = miniRefreshing;
  const maximize = iconButton('maximize', t('Plein écran'), () => void openViewer(item, maximize, 'card'), 'icon-button mini-maximize');
  miniActions.append(miniRefreshButton, maximize, pinToggle(item));
  miniStatus.textContent = miniLastRefresh ? t('Dernier rafraîchissement · {time}', { time: new Date(miniLastRefresh).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) }) : '';
  // The viewer already owns the active preview; the mini render loads once it closes.
  if (miniLoadedPin !== miniPin) {
    miniPreview.replaceChildren();
    if (!dialog.open) void loadMini(item, false);
  }
  if (wasHidden) scheduleThumbnails();
}
async function loadMini(item: Item, announce: boolean) {
  if (!miniEnabled() || !miniRow()) return;
  // Remember the attempt before the first await so a re-render never starts a duplicate read.
  miniLoadedPin = miniPin;
  const version = ++miniVersion;
  miniRefreshing = true; if (miniRefreshButton) miniRefreshButton.disabled = true;
  if (announce) { miniStatus.textContent = t('Rafraîchissement…'); delete miniStatus.dataset.tone; }
  try {
    const pin = miniPin ? pins.find(entry => entry.pinId === miniPin) : undefined;
    // A title pin re-resolves its newest exact title; a path pin follows its newest representation.
    const resolved = pin?.resourceKey ? await resolvePinnedRow(pin) : item;
    const target = resolved ?? (pin?.resourceKey?.kind === 'path' ? item : null);
    if (version !== miniVersion) return;
    if (!target) throw Error('Aucune version ne correspond encore à la ressource épinglée.');
    await display(miniPreview, target, false, true);
    if (version !== miniVersion) return;
    miniLastRefresh = Date.now();
    delete miniStatus.dataset.tone;
    miniStatus.textContent = t('Dernier rafraîchissement · {time}', { time: new Date(miniLastRefresh).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) });
  } catch (error) {
    if (version !== miniVersion) return;
    // The attempt key is already remembered, so a re-render does not retry on its own.
    const message = error instanceof Error ? error.message : 'Source indisponible.';
    miniStatus.dataset.tone = 'error';
    miniStatus.textContent = t('Rafraîchissement indisponible : {message}', { message });
    if (!miniPreview.childElementCount) miniPreview.replaceChildren(viewerUnavailable(message));
  } finally {
    if (version === miniVersion) { miniRefreshing = false; if (miniRefreshButton) miniRefreshButton.disabled = false; }
  }
}
/** One small overflow per artifact: only genuinely secondary actions stay there. */
function artifactActions(root: HTMLElement, item: Item, surface: 'card' | 'detail' | 'viewer', status: HTMLElement, errors: HTMLElement) {
  const direct = (name: IconName, label: string, action: () => void) => {
    if (surface === 'card') { const node = iconButton(name, label, action, 'icon-button direct-action'); root.append(node); return node; }
    const node = button('', action, 'action-button'); node.title = label; node.append(icon(name), el('span', '', label)); root.append(node); return node;
  };
  const copy = direct('copy', copyLabel(item), () => void copyArtifact(item, status, errors));
  const download = direct('download', t('Télécharger'), () => void downloadArtifact(item, status, errors));
  if (surface === 'detail') {
    const library = direct('folder', t('Parcourir les artefacts'), () => void openViewer(item, library, 'detail', false, 'library'));
  }
  if (surface !== 'card') {
    const { trigger } = artifactMenu(root, item, [{ id: 'session', label: t('Voir la session') }], () => void openSession(item));
    trigger.dataset.focus = surface + ':menu';
  }
  return { copy, download };
}
function artifactMenu(root: HTMLElement, item: Item, items: MenuProps['items'], onSelect: MenuProps['onSelect']) {
  const label = t('Plus d’actions pour {title}', { title: item.title });
  const menu = mountMenu(root, { label, variant: 'ghost', size: 'sm', items, onSelect });
  const trigger = root.lastElementChild!.querySelector('button')!;
  trigger.classList.add('icon-button', 'overflow-trigger');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.prepend(icon('more'));
  trigger.querySelector('span')?.classList.add('visually-hidden');
  trigger.title = label;
  return { trigger, menu };
}
function panelRowActions(root: HTMLElement, item: Item) {
  const options = () => [
    { id: 'attach', label: t('Ajouter au message'), disabled: !context.session },
    { id: 'pin', label: t(pinForViewer(item) ? 'Désépingler' : 'Épingler') },
    { id: 'copy', label: copyLabel(item) },
    { id: 'download', label: t('Télécharger') },
    { id: 'space', label: t('Voir cet espace') },
  ];
  const { trigger, menu } = artifactMenu(root, item, options(), id => {
    if (id === 'attach') void attach(item);
    if (id === 'pin') void togglePin(item);
    if (id === 'copy') void copyArtifact(item, transferStatus, errorLine);
    if (id === 'download') void downloadArtifact(item, transferStatus, errorLine);
    if (id === 'space') setProject(item.projectId);
  });
  trigger.dataset.focus = 'row-menu:' + item.id;
  trigger.addEventListener('click', () => menu.update({ items: options() }), true);
}
const closeDialog = () => dialog.close();
dialog.addEventListener('close', () => {
  const target = returnFocus, itemId = detail?.id; returnFocus = null;
  resetAnnotations();
  modalVersion++; activePreview = null; detail = null; viewerSelected = null; viewerReturn = null; viewerRows = []; viewerEpoch++;
  clearTimeout(viewerRefreshTimer); viewerLastRefresh = 0; viewerRefreshing = false;
  dialog.replaceChildren(); scheduleThumbnails(); renderMini();
  if (document.activeElement !== document.body) return;
  (target?.isConnected ? target : itemId ? content.querySelector<HTMLElement>(`[data-focus="card:${itemId}"]`) : null)?.focus({ preventScroll: true });
});
dialog.addEventListener('cancel', event => {
  if (!dialog.classList.contains('viewer-dialog')) return;
  event.preventDefault();
  // Escape closes the annotation drawer before leaving the focused reader.
  if (viewerMode === 'focus' && dialog.classList.contains('focus-annotations')) { toggleFocusAnnotations(); return; }
  void closeViewer();
});
dialog.addEventListener('click', event => { if (event.target === dialog) { const r = dialog.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) { if (dialog.classList.contains('viewer-dialog')) void closeViewer(); else closeDialog(); } } });
dialog.addEventListener('keydown', event => {
  if (viewerMode !== 'focus' || event.defaultPrevented) return;
  const target = event.target;
  if (target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable="true"]')) return;
  if (event.key === 'ArrowLeft') { event.preventDefault(); navigateFocus(-1); }
  else if (event.key === 'ArrowRight') { event.preventDefault(); navigateFocus(1); }
});

function filters() {
  return new URLSearchParams({ scope, project, type, q: query, page: String(page), size: String(settings.pageSize), ...(context.session ? { session: context.session.id } : {}), ...(context.directory ? { directory: context.directory } : {}) });
}
function resetFilters() { query = ''; type = 'all'; page = 1; search.update({ value: '' }); typePicker.update({ value: 'all' }); clearTimeout(searchTimer); }
function focusKey() { const node = document.activeElement; return node instanceof HTMLElement ? node.closest<HTMLElement>('[data-focus]')?.dataset.focus ?? '' : ''; }
/** Repaints without losing the keyboard position; a removed control falls back to body. */
function rerender(contentToo = false) {
  const key = pendingFocus || focusKey();
  renderChrome(); if (contentToo) renderContent();
  if (contentToo) pendingFocus = '';
  if (!key || document.activeElement !== document.body) return;
  // Host project ids are untrusted, so match the attribute value instead of building a selector.
  [...document.querySelectorAll<HTMLElement>('[data-focus]')].find(node => node.dataset.focus === key)?.focus({ preventScroll: true });
}
function changeView() {
  pendingFocus = focusKey();
  viewEpoch++; version = ''; indexError = ''; transferStatus.textContent = '';
  rerender(true); void loadIndex();
}
function setScope(value: typeof scope) { scope = value; if (value === 'all') project = 'all'; resetFilters(); changeView(); }
function setProject(value: string) { scope = 'all'; project = value; projectMenu.hidePopover(); resetFilters(); changeView(); }
const allLabel = () => result?.incomplete ? 'Indexés' : 'Tout';
function renderSpaces(root: HTMLElement) {
  root.replaceChildren(el('h2', '', t('Espaces')));
  const choices = [{ id: 'all', name: t(allLabel()), count: result?.context.total ?? 0 }, { id: 'chats', name: 'Chats', count: spaces.find(p => p.id === 'chats')?.count ?? 0 }, { id: 'projects', name: t('Tous les projets'), count: result?.context.projectsCount ?? 0 }, ...spaces.filter(p => p.id !== 'chats').map(p => ({ ...p, name: p.kind === 'unknown' ? t('Projet non identifié') : p.name }))];
  for (const space of choices) {
    const node = button('', () => setProject(space.id), 'space-button');
    node.setAttribute('aria-label', t('Explorer {name}', { name: space.name })); node.setAttribute('aria-pressed', String(scope === 'all' && project === space.id));
    node.dataset.focus = 'space:' + space.id;
    const chip = el('span', 'space-icon');
    if (space.id === 'chats') chip.append(icon('chats', 16)); else chip.textContent = space.name.slice(0, 1).toLocaleUpperCase(locale);
    chip.dataset.initial = space.id === 'chats' ? '' : chip.textContent ?? '';
    node.append(chip, el('span', 'space-name', space.name), el('span', 'space-count', String(space.count))); root.append(node);
    if (iconProjects.has(space.id) && (root !== projectMenu || projectMenu.matches(':popover-open'))) projectIcons.attach(chip, space.id);
  }
  projectIcons.prune();
}
function renderChrome() {
  if (!mounted) return;
  projectIcons.configure(settings.projectIcons, location.origin, context.theme.mode);
  document.documentElement.lang = locale; document.title = t('Galerie'); header.querySelector('h1')!.textContent = t('Galerie');
  content.setAttribute('aria-label', t('Artefacts')); explorer.setAttribute('aria-label', t('Explorer les espaces')); scopes.setAttribute('aria-label', t('Portée de la galerie')); pinned.setAttribute('aria-label', t('Ressources épinglées')); mini.setAttribute('aria-label', t('Aperçu épinglé'));
  exploreButton.textContent = t('Explorer'); settingsButton.update({ label: t('Réglages') }); refreshButton.update({ label: t('Actualiser') });
  settingsNode.setAttribute('aria-label', t('Réglages de la galerie')); settingsNode.title = t('Réglages de la galerie');
  refreshNode.title = t('Actualiser');
  typePicker.update({ options: [{ id: 'all', label: t('Tous les types') }, ...Object.entries(kinds).map(([id, label]) => ({ id, label: t(label) }))] });
  controls.querySelector('.picker button')?.setAttribute('aria-label', t('Filtrer par type'));
  app.dataset.surface = context.surface; app.dataset.density = settings.density;
  const activeSpace = result?.context.space, middle = activeSpace?.kind === 'chats' ? 'Chats' : 'Projet';
  scopes.replaceChildren();
  for (const [id, label, count] of [['session', 'Session', result?.context.sessionCount], ['space', middle, result?.context.spaceCount], ['all', allLabel(), result?.context.total]] as const) {
    const node = button(t(label), () => setScope(id), 'scope-tab'); node.setAttribute('aria-label', t(label)); node.setAttribute('aria-pressed', String(scope === id));
    node.dataset.focus = 'scope:' + id;
    const number = el('span', 'scope-count', count === undefined ? '—' : String(count)); number.setAttribute('aria-hidden', 'true'); node.append(number); scopes.append(node);
  }
  const name = scope === 'session' ? context.session?.title ?? t('Aucune session active') : scope === 'space' ? (activeSpace?.kind === 'unknown' ? t('Projet non identifié') : activeSpace?.name) ?? t('Espace en cours de lecture') : project === 'all' ? t('Chats et projets') : project === 'projects' ? t('Tous les projets') : project === 'chats' ? 'Chats' : project === 'unknown' ? t('Projet non identifié') : spaces.find(p => p.id === project)?.name ?? t('Espace indisponible');
  const spaceNameNode = el('strong', '', name); spaceNameNode.title = name;
  scopeContext.replaceChildren(spaceNameNode, el('span', '', t(scope === 'all' ? 'Exploration libre' : 'Suit la session active')));
  exploreButton.hidden = scope !== 'all';
  destination.textContent = context.session ? t('Ajout au brouillon · {title}', { title: context.session.title }) : t('Ouvre une conversation pour y ajouter une référence.');
  search.update({ label: t('Rechercher les artefacts'), placeholder: t(scope === 'session' ? 'Rechercher dans cette session…' : scope === 'space' ? middle === 'Chats' ? 'Rechercher dans Chats…' : 'Rechercher dans ce projet…' : 'Rechercher les artefacts…') });
  renderSpaces(explorer);
  renderStatus();
  renderMini();
}
function mount() {
  header.append(el('h1', '', 'Galerie'), actions); actions.append(exploreButton);
  settingsButton = mountButton(actions, { label: t('Réglages'), variant: 'ghost', size: 'sm', onClick: openSettings });
  settingsNode = actions.lastElementChild as HTMLButtonElement;
  settingsNode.setAttribute('aria-label', t('Réglages de la galerie'));
  settingsNode.prepend(icon('settings'));
  refreshButton = mountButton(actions, { label: t('Actualiser'), variant: 'ghost', size: 'sm', onClick: () => void refresh(true) });
  refreshNode = actions.lastElementChild as HTMLButtonElement;
  refreshNode.prepend(icon('refresh'));
  const searchSlot = el('div', 'search'), typeSlot = el('div', 'picker'); controls.append(searchSlot, typeSlot);
  search = mountSearchField(searchSlot, { value: '', label: 'Rechercher les artefacts', placeholder: 'Rechercher', onChange(value) { query = value.slice(0, 1000); search.update({ value: query }); page = 1; clearTimeout(searchTimer); searchTimer = setTimeout(changeView, 180); } });
  typePicker = mountSelect(typeSlot, { value: type, options: [{ id: 'all', label: 'Tous les types' }, ...Object.entries(kinds).map(([id, label]) => ({ id, label }))], onChange(value) { type = value; page = 1; typePicker.update({ value }); changeView(); } });
  typeSlot.querySelector('button')?.setAttribute('aria-label', 'Filtrer par type');
  work.append(controls, pinned, ...(miniEnabled() ? [mini] : []), notice, indexNote, errorLine, transferStatus, content); layout.append(explorer, work);
  footer.append(destination, lastRead);
  app.replaceChildren(header, scopes, scopeContext, layout, footer, projectMenu, dialog); mounted = true; rerender(true);
}
async function loadIndex() {
  if (fetching) { pending = true; return; }
  fetching = true; const epoch = viewEpoch, params = filters(); if (version) params.set('version', version);
  try {
    const next: Index = await request('/index?' + params);
    if (epoch !== viewEpoch) return;
    const coverageChanged = next.incomplete !== result?.incomplete, recovered = Boolean(indexError);
    result = next; version = next.version; page = next.page; loadedView = epoch; indexError = '';
    if (!next.unchanged) { items = next.artifacts ?? []; spaces = next.spaces ?? []; rerender(true); }
    else if (!items.length || coverageChanged || recovered) rerender(!items.length);
    else pendingFocus = '';
    const s = next.status;
    renderStatus();
    clearTimeout(timer);
    if (document.visibilityState === 'visible' && (s.running || settings.automatic)) timer = setTimeout(() => void refresh(), s.running ? 1500 : 15_000);
  } catch (error) { if (epoch === viewEpoch) indexFailed(error); }
  finally { fetching = false; if (pending) { pending = false; void loadIndex(); } }
}
function renderStatus() {
  const s = result?.status, rowsVisible = loadedView === viewEpoch && items.length > 0;
  const settled = loadedView === viewEpoch && !s?.running && !indexReadError();
  notice.textContent = result && (rowsVisible || settled) ? [
    result.total === 1 ? t('1 artefact') : t('{count} artefacts', { count: result.total }),
    ...(s?.running ? [t('collecte {done}/{total}', { done: s.done, total: s.total || '…' })] : []),
    ...(s?.failed ? [t('{count} sessions non lues', { count: s.failed })] : []),
  ].join(' · ') : '';
  indexNote.hidden = !result?.incomplete;
  indexNote.replaceChildren(el('strong', '', t('Index incomplet :')), ' ' + t('des sessions anciennes n’y sont pas.'));
  errorLine.textContent = [rowsVisible ? indexReadError() : '', result?.warning, cacheWarning].filter(Boolean).map(message => t(message)).join(' · ');
  lastRead.textContent = lastSync ? t('Dernière lecture · {time}', { time: new Date(lastSync).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) }) : '';
}
function indexReadError() {
  const s = result?.status;
  return indexError || s?.error || (s && !s.running && s.failed ? t('{count} sessions non lues', { count: s.failed }) : '');
}
function indexFailed(error: unknown) {
  indexError = error instanceof Error ? error.message : 'Connexion indisponible.';
  renderStatus();
  if (loadedView !== viewEpoch || !items.length) renderContent();
}
function updateLanguage() {
  if (!setLocale(context.locale, settings.language) || !mounted) return;
  rerender(true);
  if (dialog.open) { if (dialog.classList.contains('settings-dialog')) openSettings(); else if (dialog.classList.contains('viewer-dialog') && viewerSelected && !annotationEditor) void openViewer(viewerSelected, null, 'viewer', false, viewerMode); else if (detail) void openDetail(detail); }
}
async function refresh(force = false) {
  if (refreshing || !mounted || !cacheReady || messageRender.isConnected) return;
  clearTimeout(timer); refreshing = true;
  try {
    if (force || settings.automatic && Date.now() - lastSync > 45_000) {
      const snapshot = await host.listProjects();
      if (snapshot.state !== 'ready') { timer = setTimeout(() => void refresh(true), 3000); throw Error('Chargement des projets OpenChamber…'); }
      await request('/sync', { projects: snapshot.projects, sessionId: context.session?.id, hostOrigin: location.origin }); lastSync = Date.now();
      iconProjects = new Set(snapshot.projects.map(p => p.id));
      projectIcons.retain(iconProjects);
      void persistWhenSettled();
    }
    await loadIndex();
  } catch (error) { indexFailed(error); }
  finally { refreshing = false; }
  if (pins.length) void loadPinRows();
}
function followContext() {
  if (messageRender.isConnected && renderedMessage?.sessionId !== context.session?.id) closeMessageRender();
  if (!mounted) return;
  closeDialog(); resetFilters(); result = null; viewEpoch++; version = ''; indexError = ''; transferStatus.textContent = ''; rerender(true);
  clearTimeout(contextTimer); contextTimer = setTimeout(() => void loadIndex(), 0);
}
document.addEventListener('visibilitychange', () => {
  if (!mounted) return; scheduleThumbnails(); schedulePinRefresh();
  if (document.visibilityState === 'visible') { void refresh(); const row = miniRow(); if (row && !dialog.open) void loadMini(row, false); }
  else clearTimeout(timer);
});
window.addEventListener('pagehide', () => { disposed = true; projectIcons.clear(); clearTimeout(cacheTimer); clearTimeout(timer); clearTimeout(searchTimer); clearTimeout(contextTimer); clearTimeout(viewerRefreshTimer); clearThumbnails(); frameSizes.disconnect(); statusSizes?.disconnect(); statusMounted = false; miniVersion++; host.dispose(); });

const frameSizes = new ResizeObserver(entries => {
  for (const entry of entries) {
    const frame = entry.target.querySelector<HTMLIFrameElement>('.thumbnail-frame, .mini-frame');
    if (!frame) continue;
    const mini = frame.classList.contains('mini-frame');
    // The mini frame fits both axes so its bounded area never overflows sideways.
    const scale = mini ? Math.min(entry.contentRect.width / 720, entry.contentRect.height / 440) : entry.contentRect.width / 720;
    frame.style.transform = mini ? `translateX(-50%) scale(${scale})` : `scale(${scale})`;
  }
});
const observer = new IntersectionObserver(entries => { for (const entry of entries) (entry.target as HTMLElement).dataset.visible = String(entry.isIntersecting); scheduleThumbnails(); });
const active = new Set<HTMLElement>(), queue: HTMLElement[] = []; let loading = 0;
function unload(root: HTMLElement) { root.dataset.epoch = String(Number(root.dataset.epoch ?? 0) + 1); frameSizes.unobserve(root); root.replaceChildren(el('span', 'placeholder', root.dataset.format ?? '')); active.delete(root); }
function clearThumbnails() { generation++; observer.disconnect(); queue.length = 0; for (const root of active) unload(root); }
function scheduleThumbnails() {
  // One mini preview shares the frame budget: at most five thumbnails stay active beside it.
  const visible = settings.previews === 'visible' && !dialog.open && document.visibilityState === 'visible' ? [...content.querySelectorAll<HTMLElement>('.thumbnail[data-visible="true"]')].slice(0, miniActive() ? 5 : 6) : [];
  for (const root of active) if (!visible.includes(root)) unload(root);
  for (const root of visible) if (!active.has(root)) { active.add(root); queue.push(root); }
  void drain(); void drain();
}
async function drain() {
  if (loading >= 2) return;
  const root = queue.shift(); if (!root) return;
  if (!root.isConnected || !active.has(root)) { void drain(); return; }
  loading++; const epoch = root.dataset.epoch;
  try { const item = items.find(i => i.id === root.dataset.id); if (item) await display(root, item, false); }
  catch { if (root.isConnected && active.has(root) && root.dataset.epoch === epoch) root.replaceChildren(el('span', 'unavailable', t('Aperçu indisponible'))); }
  finally { loading--; void drain(); }
}
function dateLabel(date: Date) {
  const today = new Date(), yesterday = new Date(); yesterday.setDate(today.getDate() - 1);
  return date.toDateString() === today.toDateString() ? t('Aujourd’hui') : date.toDateString() === yesterday.toDateString() ? t('Hier') : date.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
}
/** Broad type stays scannable in the metadata row, outside the render's own title. */
function typeBadge(item: Item) {
  const node = el('span', 'type-badge', t(typeLabels[item.kind] ?? item.format));
  node.dataset.type = item.kind;
  return node;
}
function renderContent() {
  clearThumbnails(); content.replaceChildren();
  if (loadedView !== viewEpoch || !items.length) { renderIndexState(); return; }
  const rowMode = context.surface === 'panel';
  let day = '', grid: HTMLElement;
  for (const item of items) {
    const date = new Date(item.createdAt), label = dateLabel(date);
    if (label !== day) { day = label; const group = el('section', 'day-section'), head = el('header', 'day-heading'); head.append(el('h2', '', label), el('span', '', date.toLocaleDateString(locale))); grid = el('div', 'grid'); group.append(head, grid); content.append(group); }
    const card = el('article', 'artifact'), open = button('', () => void openDetail(item), 'artifact-open'), thumb = el('div', 'thumbnail');
    card.dataset.id = item.id; open.dataset.focus = 'card:' + item.id;
    thumb.dataset.id = item.id; thumb.dataset.format = item.format; thumb.append(el('span', 'placeholder', item.format)); open.setAttribute('aria-label', t('Ouvrir {title}', { title: item.title })); open.title = item.title;
    const title = el('span', 'artifact-title', item.title);
    const meta = el(rowMode ? 'span' : 'div', 'artifact-meta'), time = document.createElement('time'); time.dateTime = date.toISOString(); time.textContent = date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }); time.title = date.toLocaleString(locale);
    const session = el('span', '', item.sessionTitle); session.title = item.sessionTitle; meta.append(typeBadge(item), time, session);
    const maximize = iconButton('maximize', t('Plein écran'), () => void openViewer(item, maximize, 'card'), 'icon-button overlay-action');
    const actions = el('div', 'artifact-actions');
    if (rowMode) {
      card.classList.add('artifact-row');
      const info = el('span', 'artifact-row-info'); info.append(title, meta);
      if (item.spaceKind === 'unknown') info.append(el('span', 'artifact-row-space', spaceName(item)));
      open.append(thumb, info);
      actions.append(maximize); panelRowActions(actions, item);
      card.append(open, actions);
    } else {
      open.append(thumb, title);
      const foot = el('div', 'artifact-foot'), source = button(spaceName(item), () => setProject(item.projectId), 'artifact-project');
      source.title = source.textContent ?? '';
      const add = iconButton('plus', t('Ajouter {title} au message', { title: item.title }), () => void attach(item), 'icon-button quick-attach');
      add.disabled = !context.session;
      add.title = context.session ? t('Ajouter au brouillon actif') : t('Ouvre une conversation pour y ajouter cette référence.');
      const overlay = el('div', 'artifact-overlay'); overlay.append(maximize);
      foot.append(source, actions); actions.append(add, pinToggle(item)); artifactActions(actions, item, 'card', transferStatus, errorLine);
      card.append(open, overlay, meta, foot);
    }
    grid!.append(card);
    if (settings.previews === 'visible' && (item.kind === 'page' || item.kind === 'image')) observer.observe(thumb);
  }
  if ((result?.pages ?? 1) <= 1) return;
  const pagination = el('div', 'pagination');
  for (const [label, delta] of [['Page précédente', -1], ['Page suivante', 1]] as const) {
    const node = button(t(label), () => { page += delta; changeView(); window.scrollTo(0, 0); }, 'plain-button'); node.disabled = delta < 0 ? page <= 1 : page >= (result?.pages ?? 1); node.dataset.focus = 'page:' + (delta < 0 ? 'prev' : 'next'); pagination.append(node);
    if (delta < 0) pagination.append(el('span', '', t('Page {page} / {pages}', { page, pages: result?.pages ?? 1 })));
  }
  content.append(pagination);
}
function renderIndexState() {
  const empty = el('div', 'empty'), error = indexReadError(), status = result?.status;
  content.append(empty);
  if (error) {
    empty.append(el('h2', '', t('Lecture impossible')), el('p', 'error', t(error)));
    mountButton(empty, { label: t('Réessayer'), size: 'sm', onClick: () => void refresh(true) });
  } else if (loadedView !== viewEpoch || status?.running) {
    const title = status?.running && status.total ? t('Lecture en cours… {done} sessions sur {total}', status) : t('Lecture en cours…');
    empty.setAttribute('role', 'status');
    empty.append(el('h2', '', title));
    const progress = document.createElement('progress');
    progress.setAttribute('aria-label', title);
    if (status?.total) { progress.max = status.total; progress.value = status.done; }
    empty.append(progress);
  } else if (query || type !== 'all') {
    empty.append(el('h2', '', t('Aucun artefact ne correspond')), el('p', '', t('Essaie un autre type ou mot-clé.')));
    mountButton(empty, { label: t('Effacer les filtres'), size: 'sm', variant: 'outline', onClick: () => { resetFilters(); changeView(); } });
  } else {
    const label = scope === 'session' ? result?.incomplete ? 'Aucun artefact indexé dans cette session' : 'Aucun artefact dans cette session' : 'Pas encore d’artefact ici';
    const space = scope === 'session' && Boolean(result?.context.spaceCount);
    empty.append(el('h2', '', t(label)));
    if (!space && (!result?.context.total || scope === 'all' && project === 'all')) return;
    empty.append(el('p', '', t('Élargis la portée pour retrouver un autre livrable.')));
    const action = space ? result?.context.space.kind === 'chats' ? 'Voir Chats' : 'Voir le projet' : result?.incomplete ? 'Voir les indexés · {count}' : 'Voir tout · {count}';
    mountButton(empty, { label: t(action, { count: result?.context.total ?? 0 }), size: 'sm', variant: 'outline', onClick: () => setScope(space ? 'space' : 'all') });
  }
}
async function bytes(resource: { key: string; mime: string; size: number }, current: () => boolean) {
  const chunks: Uint8Array[] = []; let offset = 0;
  do {
    if (!current()) throw Error('Aperçu fermé.');
    const result = await request(`/resource?key=${encodeURIComponent(resource.key)}&offset=${offset}`);
    const raw = atob(result.data); chunks.push(Uint8Array.from(raw, c => c.charCodeAt(0)));
    if (result.done) break;
    if (result.next <= offset) throw Error('Lecture du fichier interrompue.'); offset = result.next;
  } while (offset < resource.size);
  return new Blob(chunks, { type: resource.mime });
}
async function dataUrl(blob: Blob): Promise<string> { return new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(Error('Image illisible.')); reader.readAsDataURL(blob); }); }
function iframe(root: HTMLElement, html: string, title: string, expanded: boolean, answer: unknown = null, mini = false) {
  const frame = pageFrame(html, title, answer);
  frame.className = expanded ? 'page-frame' : mini ? 'mini-frame' : 'thumbnail-frame'; if (!expanded) { frame.tabIndex = -1; frame.setAttribute('aria-hidden', 'true'); }
  root.replaceChildren(frame);
  if (expanded) {
    activePreview = frame; frameReady = false; pendingReveal = null;
    annotationHost?.dispose(); annotationHost = null;
    if (dialog.classList.contains('viewer-dialog')) {
      // Every load (open, refresh, ticket 10 swap) repaints the marks of the displayed artifact.
      annotationHost = createPreviewFrameHost({ frame, capturePage: async () => null });
      frame.addEventListener('load', () => {
        if (frame !== activePreview) return;
        frameReady = true;
        void paintAnnotations();
        // A reference opened before the page parsed is revealed once the body exists.
        if (pendingReveal) { postFrame(htmlRenderRevealMessage(pendingReveal)); pendingReveal = null; }
      });
    }
  } else {
    const scale = mini ? Math.min(root.clientWidth / 720, root.clientHeight / 440) : root.clientWidth / 720;
    frame.style.transform = mini ? `translateX(-50%) scale(${scale})` : `scale(${scale})`;
    frameSizes.observe(root);
  }
}
function pageFrame(html: string, title: string, answer: unknown) {
  const frame = document.createElement('iframe'); frame.className = 'page-frame'; frame.title = title;
  frame.setAttribute('sandbox', 'allow-scripts'); frame.referrerPolicy = 'no-referrer';
  frame.srcdoc = previewDocument(html, context, answer);
  return frame;
}
type PagePreview = Extract<Awaited<ReturnType<Library['preview']>>, { kind: 'page' }>;
async function inlineImages(preview: PagePreview, current: () => boolean) {
  let html = preview.html;
  for (const image of preview.images) {
    if (!current()) return html;
    const source = await dataUrl(await bytes(image, current));
    html = html.split(image.source).join(source);
  }
  return html;
}
async function display(root: HTMLElement, item: Item, expanded: boolean, mini = false) {
  const version = expanded ? modalVersion : mini ? miniVersion : generation, epoch = root.dataset.epoch;
  const current = () => root.isConnected && version === (expanded ? modalVersion : mini ? miniVersion : generation) && (expanded || mini || active.has(root) && root.dataset.epoch === epoch);
  const preview = await request('/preview?id=' + item.id); if (!current()) return;
  if (preview.kind === 'page') {
    const html = await inlineImages(preview, current);
    if (!current()) return; iframe(root, html, item.title, expanded, preview.answer, mini);
    if (expanded && preview.missing.length) root.append(el('p', 'source-note', t('{count} image(s) source indisponible(s).', { count: preview.missing.length })));
  } else if (item.kind === 'image') {
    const source = await dataUrl(await bytes(preview.resource, current)); if (!current()) return;
    const img = document.createElement('img'); img.alt = item.title; img.src = source; root.replaceChildren(img);
  } else if (['MD', 'TXT', 'CSV', 'TSV', 'HTML', 'HTM'].includes(item.format)) {
    const text = await (await bytes(preview.resource, current)).text(); if (!current()) return;
    if (['HTML', 'HTM'].includes(item.format)) iframe(root, text, item.title, expanded, null, mini); else root.replaceChildren(el('pre', 'document-text', text));
  } else root.replaceChildren(el('p', 'source-note', t('Fichier {format} disponible. Ouvre sa session pour utiliser le lecteur natif.', { format: item.format })));
}
function closeMessageRender() {
  messageVersion++;
  renderedMessage = null;
  messageRender.remove();
  messageRender.replaceChildren();
  if (mounted) { header.querySelector('button')?.focus(); void refresh(); } else initializeGallery();
}
async function openMessageRender(item: GuestMessageItem) {
  const path = '/message-renders?' + new URLSearchParams({ session: item.sessionId, message: item.messageId });
  if (renderedMessage?.sessionId === item.sessionId && renderedMessage.messageId === item.messageId) return;
  renderedMessage = item;
  if (dialog.open) closeDialog();
  const version = ++messageVersion;
  const current = () => !disposed && version === messageVersion;
  const bar = el('header', 'message-render-bar'), body = el('div', 'message-render-body');
  const back = button(t('Retour à la galerie'), closeMessageRender, 'plain-button');
  bar.append(back); messageRender.replaceChildren(bar, body);
  if (!messageRender.isConnected) app.prepend(messageRender);
  const status = (text: string, error = false) => {
    const note = el('p', error ? 'error' : 'notice', t(text));
    note.setAttribute('role', error ? 'alert' : 'status');
    body.replaceChildren(note);
  };
  const loading = () => status('Chargement de l’aperçu…');
  const error = () => status('Impossible de lire le rendu de ce message.', true);
  back.focus();
  loading();
  try {
    const renders: MessageRender[] = await request(path);
    if (!current()) return;
    if (!renders.length) { status('Aucun rendu dans ce message.'); return; }
    const show = async (render: MessageRender) => {
      choose.hidden = true;
      back.focus();
      loading();
      try {
        const preview: PagePreview = await request(path + '&' + new URLSearchParams({ part: render.id }));
        const html = await inlineImages(preview, current);
        if (!current()) return;
        body.replaceChildren(pageFrame(html, render.title, preview.answer));
        if (preview.missing.length) body.append(el('p', 'source-note', t('{count} image(s) source indisponible(s).', { count: preview.missing.length })));
      } catch (failure) {
        if (current()) {
          if (failure instanceof Error && failure.message === t('Ce rendu n’est plus disponible.')) status('Ce rendu n’est plus disponible.', true);
          else error();
        }
      } finally { if (current()) choose.hidden = renders.length < 2; }
    };
    const menu = () => {
      choose.hidden = true;
      const heading = el('h2', '', t('Choisir un rendu')); heading.tabIndex = -1;
      const options = el('div', 'message-render-choices');
      for (const render of renders) mountButton(options, { label: render.title, variant: 'outline', onClick: () => void show(render) });
      body.replaceChildren(heading, options);
      heading.focus();
    };
    const choose = button(t('Afficher les rendus du message'), menu, 'plain-button'); choose.hidden = true;
    bar.append(choose);
    if (renders.length === 1) await show(renders[0]); else menu();
  } catch { if (current()) error(); }
}
function renderStatusChrome() {
  if (!statusMounted) return;
  document.documentElement.lang = locale;
  statusRoot.setAttribute('aria-label', t('Aperçu épinglé'));
  statusTitle.textContent = statusItem ? statusItem.title : t('Aperçu épinglé');
  statusTitle.title = statusTitle.textContent ?? '';
  statusOpen.setAttribute('aria-label', t('Ouvrir la galerie')); statusOpen.title = t('Ouvrir la galerie');
  statusOpen.querySelector('span')!.textContent = t('Ouvrir');
  statusPreview.hidden = !statusItem;
  statusEmpty.hidden = statusLoading || Boolean(statusItem);
  if (!statusLoading && !statusItem) {
    statusEmpty.textContent = statusPin ? t('Source indisponible. Ouvre la galerie pour choisir une autre ressource.') : t('Épingle un artefact dans la galerie pour le garder ici.');
    statusEmpty.dataset.tone = statusPin ? 'error' : '';
  } else { statusEmpty.textContent = ''; delete statusEmpty.dataset.tone; }
}
function statusFailed(error: unknown) {
  if (!statusMounted) return;
  const message = error instanceof Error ? error.message : 'Source indisponible.';
  statusMeta.dataset.tone = 'error';
  statusMeta.textContent = t('Rafraîchissement indisponible : {message}', { message });
  if (!statusPreview.childElementCount) statusPreview.replaceChildren(viewerUnavailable(message));
}
async function openGallery() {
  try { await host.openSurface('plugin:artifact-gallery'); }
  catch (error) { statusMeta.dataset.tone = 'error'; statusMeta.textContent = t('Ouverture de la galerie impossible : {message}', { message: error instanceof Error ? error.message : 'Connexion indisponible.' }); }
}
async function statusPreviewLoad(item: Item) {
  const version = ++miniVersion;
  try {
    await display(statusPreview, item, false, true);
    if (version !== miniVersion) return;
    delete statusMeta.dataset.tone;
    statusMeta.textContent = t('Dernier rafraîchissement · {time}', { time: new Date().toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) });
  } catch (error) { if (version === miniVersion) statusFailed(error); }
}
async function loadStatus() {
  if (!statusMounted) return;
  const version = ++statusVersion;
  miniVersion++;
  statusLoading = true;
  statusMeta.textContent = t('Chargement de l’aperçu…'); delete statusMeta.dataset.tone;
  renderStatusChrome();
  let storageError: unknown;
  try {
    const saved = await host.storage.get('preferences');
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) settings = { ...settings, language: saved.language === 'en' || saved.language === 'fr' ? saved.language : 'auto' };
  } catch (error) { storageError = error; }
  if (version !== statusVersion) return;
  setLocale(context.locale, settings.language);
  try { pins = await readPins(host.storage); } catch { pins = []; }
  if (version !== statusVersion) return;
  statusPin = pins[0] ?? null; statusItem = null;
  renderStatusChrome();
  if (!statusPin) { statusLoading = false; statusMeta.textContent = ''; renderStatusChrome(); if (storageError) statusFailed(storageError); return; }
  try {
    const item = await request('/item?id=' + statusPin.artifactId);
    if (version !== statusVersion) return;
    statusLoading = false; statusItem = item; renderStatusChrome();
    await statusPreviewLoad(item);
  } catch (error) {
    if (version !== statusVersion) return;
    statusLoading = false; statusItem = null; renderStatusChrome(); statusMeta.textContent = '';
  }
  if (storageError) statusFailed(storageError);
}
function mountStatus() {
  statusMounted = true; app.dataset.surface = 'status';
  statusRoot = el('section', 'status');
  const head = el('header', 'status-head');
  statusTitle = el('h1', 'status-title', t('Aperçu épinglé'));
  statusOpen = button('', () => void openGallery(), 'status-open');
  statusOpen.append(icon('maximize'), el('span', '', t('Ouvrir')));
  head.append(statusTitle, statusOpen);
  statusPreview = el('div', 'status-preview'); statusPreview.hidden = true;
  statusEmpty = el('p', 'status-empty');
  statusMeta = el('p', 'status-meta'); statusMeta.setAttribute('role', 'status'); statusMeta.setAttribute('aria-atomic', 'true');
  statusRoot.append(head, statusPreview, statusEmpty, statusMeta);
  app.replaceChildren(statusRoot);
  renderStatusChrome();
  statusSizes = new ResizeObserver(() => {
    if (!statusMounted) return;
    const height = Math.max(24, Math.min(320, Math.ceil(app.getBoundingClientRect().height)));
    if (height === statusHeight) return;
    statusHeight = height;
    void host.setHeight(height).catch(() => {});
  });
  statusSizes.observe(app);
  void loadStatus();
}
function dialogHeader(title: string) {
  resetAnnotations();
  modalVersion++; activePreview = null; dialog.replaceChildren(); dialog.className = 'preview-dialog';
  const head = el('header', 'dialog-header'), label = el('h2', '', title); label.id = 'preview-title'; head.append(label);
  head.append(iconButton('close', t('Fermer'), closeDialog, 'icon-button dialog-close')); dialog.append(head);
}
function showDialog() {
  if (!dialog.open) { returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null; dialog.showModal(); }
  scheduleThumbnails();
}
function saveViewerState() {
  const snapshot = { latest: viewerState.latest, scope: viewerState.scope, type: viewerState.type };
  viewerSave = viewerSave.catch(() => {}).then(() => host.storage.set('viewer-state', snapshot)).catch(() => report(Error('État du visualiseur non enregistré : il reste actif pour cette ouverture.')));
}
function viewerParams(overrides: { type?: string; q?: string; page?: number } = {}) {
  return new URLSearchParams({
    scope: viewerState.scope, project: 'all', type: overrides.type ?? viewerState.type, q: overrides.q ?? '',
    page: String(overrides.page ?? viewerPage), size: '24',
    ...(context.session ? { session: context.session.id } : {}),
    ...(context.directory ? { directory: context.directory } : {}),
    ...(viewerState.latest ? { latest: '1' } : {}),
  });
}
async function latestVersion(item: Item, epoch: number): Promise<Item | null> {
  if (!viewerState.latest || item.attachment) return item;
  // shortcut: narrows with the first title word or path and reads page 1; upgrade if a scope holds more than 24 newer same-query rows.
  const term = item.kind === 'page' ? item.title.trim().split(/\s+/)[0] : item.path ?? item.title;
  const next: Index = await request('/index?' + viewerParams({ type: 'all', q: term, page: 1 }));
  if (epoch !== viewerEpoch) return null;
  return (next.artifacts ?? []).find(row => resourceKey(row) === resourceKey(item)) ?? null;
}
/** Parent half of the vendored eval bridge: the page answers on the same channel the bootstrap installs. */
function evalInFrame(frame: HTMLIFrameElement, code: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const id = 'gallery-' + crypto.randomUUID();
    const finish = (error: unknown, value?: unknown) => { clearTimeout(timer); window.removeEventListener('message', onMessage); if (error) reject(error); else resolve(value); };
    const onMessage = (event: MessageEvent) => {
      const data = event.data;
      if (event.source !== frame.contentWindow || !data || data.channel !== PREVIEW_BRIDGE_CHANNEL || data.type !== 'result' || data.id !== id) return;
      finish(data.ok ? null : Error(String(data.value)), data.value);
    };
    const timer = setTimeout(() => finish(Error('Bridge unavailable')), 1500);
    window.addEventListener('message', onMessage);
    frame.contentWindow?.postMessage({ channel: PREVIEW_BRIDGE_CHANNEL, type: 'eval', id, code }, '*');
  });
}
/** The frame is opaque-origin: scroll is read and restored through the eval bridge, never by DOM access. */
async function scrollPosition(frame: HTMLIFrameElement) {
  try {
    const [x, y] = JSON.parse(String(await evalInFrame(frame, 'JSON.stringify([scrollX, scrollY])')));
    return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
  } catch { return null; }
}
async function restoreScroll(frame: HTMLIFrameElement, position: { x: number; y: number }) {
  try { await evalInFrame(frame, `scrollTo(${Math.max(0, Math.round(position.x))}, ${Math.max(0, Math.round(position.y))})`); } catch {}
}
function frameLoaded(root: HTMLElement) {
  return new Promise<void>(resolve => { const done = () => { clearTimeout(timer); root.removeEventListener('load', done, true); resolve(); }; const timer = setTimeout(done, 2000); root.addEventListener('load', done, true); });
}
/** Only the newest representation of the pinned resource in the pin's own scope, never a fuzzy match. */
async function resolvePinnedRow(pin: Pin): Promise<Item | null> {
  const key = pin.resourceKey;
  if (!key) return null;
  // shortcut: reads page 1 of 24 candidates; upgrade if a scope holds more matches.
  const params = new URLSearchParams({
    scope: key.scope === 'session' ? 'session' : 'all',
    project: key.scope === 'space' ? key.projectId! : 'all',
    type: key.kind === 'title' ? 'page' : 'all',
    // A path query narrows on the basename so Windows separators still match; resolvePin then checks the full normalized path.
    q: key.kind === 'title' ? key.value : key.value.split('/').pop() || key.value,
    page: '1', size: '24', latest: '1',
    ...(key.scope === 'session' && key.sessionId ? { session: key.sessionId } : {}),
  });
  const next: Index = await request('/index?' + params);
  return resolvePin(pin, next.artifacts ?? []);
}
function schedulePinRefresh() {
  clearTimeout(viewerRefreshTimer);
  if (!dialog.open || !dialog.classList.contains('viewer-dialog') || !viewerSelected || !pinForViewer(viewerSelected)) return;
  // The tick re-arms even while an editor is open: each attempt skips, so refresh resumes when it closes.
  if (!periodicRefreshAllowed({ periodic: pinRefresh.periodic, hidden: document.visibilityState !== 'visible' })) return;
  viewerRefreshTimer = setTimeout(() => void refreshViewer(true), PIN_REFRESH_MS);
}
/**
 * Re-reads the pinned source through the existing display path, so annotation marks repaint on the
 * new frame load. The swap is one srcdoc assignment: the frame is entirely old or entirely new.
 */
async function refreshViewer(periodic: boolean) {
  const item = viewerSelected;
  if (!item || !dialog.open) return;
  const pin = pinForViewer(item);
  if (!pin) return;
  if (dialog.querySelector('[data-annotation-editor="true"]')) {
    if (!periodic) { viewerRefreshStatus.textContent = t('Rafraîchissement suspendu : une annotation est en cours d’édition.'); viewerRefreshStatus.dataset.tone = 'warning'; }
    // A skipped periodic tick re-arms, so refresh resumes once the editor closes.
    else schedulePinRefresh();
    return;
  }
  if (viewerRefreshing) return;
  viewerRefreshing = true;
  const version = modalVersion;
  if (!periodic) { viewerRefreshStatus.textContent = t('Rafraîchissement…'); delete viewerRefreshStatus.dataset.tone; }
  try {
    // A title pin re-resolves its newest exact title; a path pin follows the newest representation of its path.
    const resolved = pin.resourceKey ? await resolvePinnedRow(pin) : item;
    const target = resolved ?? (pin.resourceKey?.kind === 'path' ? item : null);
    if (version !== modalVersion) return;
    if (!target) throw Error('Aucune version ne correspond encore à la ressource épinglée.');
    const loaded = frameLoaded(viewerPreview), scroll = activePreview ? await scrollPosition(activePreview) : null;
    const textScroll = viewerPreview.querySelector('.document-text') ? { top: viewerPreview.scrollTop, left: viewerPreview.scrollLeft } : null;
    await display(viewerPreview, target, true);
    if (version !== modalVersion) return;
    if (target !== item) {
      // A re-resolved page is another artifact: its own annotations replace the previous list.
      viewerSelected = target; updateViewerChrome(target);
      await loadAnnotations(target);
      if (version !== modalVersion) return;
      if (frameReady) void paintAnnotations();
    }
    if (scroll && activePreview) { await loaded; if (version === modalVersion && activePreview) await restoreScroll(activePreview, scroll); }
    else if (textScroll && viewerPreview.querySelector('.document-text')) { viewerPreview.scrollTop = textScroll.top; viewerPreview.scrollLeft = textScroll.left; }
    viewerLastRefresh = Date.now();
    delete viewerRefreshStatus.dataset.tone;
    viewerRefreshStatus.textContent = t('Dernier rafraîchissement · {time}', { time: new Date(viewerLastRefresh).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit' }) });
  } catch (error) {
    if (version !== modalVersion) return;
    // The previous frame stays untouched and is labelled unavailable; stale bytes never stand in for a new read.
    viewerRefreshStatus.dataset.tone = 'error';
    viewerRefreshStatus.textContent = t('Rafraîchissement indisponible : {message}', { message: error instanceof Error ? error.message : 'Source indisponible.' });
  } finally { viewerRefreshing = false; schedulePinRefresh(); }
}
function viewerUnavailable(message: string) {
  const node = el('p', 'viewer-unavailable');
  node.setAttribute('role', 'alert'); node.setAttribute('aria-atomic', 'true');
  node.append(icon('alert'), el('span', '', message));
  return node;
}
// --- Anchored annotations (ticket 09) -------------------------------------------------
// Text anchors come only from the vendored page bridge; every other case is an explicit
// whole-artifact anchor. Marks are repainted after every frame load, never cached in the page.
function annotationMark(annotation: Annotation) {
  return { id: annotation.id, anchor: annotation.anchor!, focused: annotation.id === focusedAnnotation };
}
function postFrame(message: unknown) { const frame = activePreview; if (frame?.contentWindow) frame.contentWindow.postMessage(message, '*'); }
function paintMarks() {
  postFrame(previewThemeMessage(context));
  postFrame(htmlRenderMarksMessage(annotations.filter(annotation => annotation.anchor).map(annotationMark)));
}
function resetAnnotations() {
  annotationHost?.dispose(); annotationHost = null;
  annotations = []; annotationsArtifact = ''; pendingSelection = null; annotationEditor = null;
  focusedAnnotation = ''; pendingDelete = ''; resolvedAnnotations = null; frameReady = false; pendingReveal = null;
}
const highlightCount = "window.CSS&&CSS.highlights?(CSS.highlights.get('oc-chat-quote')?CSS.highlights.get('oc-chat-quote').size:0):null";
/** Which anchors the page painted: the page drops unresolvable ones silently, so ask it back. */
async function verifyAnchors() {
  const host = annotationHost, anchored = annotations.filter(annotation => annotation.anchor);
  if (!host || !anchored.length) { resolvedAnnotations = new Set(); return; }
  try {
    if (!await host.probe(1500)) { resolvedAnnotations = null; return; }
    const painted = async () => { const value = await host.executeJavaScript(highlightCount); return typeof value === 'number' ? value : null; };
    const total = await painted();
    if (total === null) { resolvedAnnotations = null; return; }
    if (total === anchored.length) { resolvedAnnotations = new Set(anchored.map(annotation => annotation.id)); return; }
    const found = new Set<string>();
    for (const annotation of anchored) {
      postFrame(htmlRenderMarksMessage([annotationMark(annotation)]));
      if (await painted() === 1) found.add(annotation.id);
    }
    resolvedAnnotations = found;
    paintMarks();
  } catch { resolvedAnnotations = null; }
}
async function paintAnnotations() {
  if (!viewerAnnotations?.isConnected || !activePreview || annotationsArtifact !== viewerSelected?.id) return;
  paintMarks();
  await verifyAnchors();
  renderAnnotations();
}
function addLabel() {
  if (activePreview && pendingSelection?.text) return anchorFor(pendingSelection).kind === 'text' ? t('Annoter la sélection') : t('Annoter la sélection (artefact entier)');
  return t('Annoter l’artefact entier');
}
function renderAnnotations() {
  if (!viewerAnnotations?.isConnected) return;
  annotationAdd.textContent = addLabel();
  annotationList.replaceChildren();
  if (!annotations.length) annotationList.append(el('li', 'source-note', t('Aucune annotation pour cet artefact.')));
  for (const annotation of annotations) annotationList.append(annotationItem(annotation));
}
function annotationItem(annotation: Annotation) {
  const item = el('li', 'annotation-item'); item.dataset.id = annotation.id;
  item.dataset.focused = String(annotation.id === focusedAnnotation);
  item.append(el('p', 'annotation-comment', annotation.comment));
  item.append(el('p', 'annotation-anchor', annotation.anchor ? t('Ancre : « {text} »', { text: annotation.anchor.text }) : t('Artefact entier')));
  if (annotation.anchor && resolvedAnnotations && !resolvedAnnotations.has(annotation.id)) item.append(el('p', 'annotation-unresolved', t('Ancre introuvable dans cette version.')));
  item.append(el('p', 'annotation-meta', [new Date(annotation.createdAt).toLocaleString(locale), ...(annotation.editedAt ? [t('modifiée')] : [])].join(' · ')));
  const actions = el('div', 'annotation-actions');
  if (annotation.anchor) actions.append(button(t('Aller à l’ancre'), () => revealAnnotation(annotation), 'plain-button'));
  actions.append(button(t('Modifier'), () => openEditor(annotation.kind, annotation.anchor, annotation), 'plain-button'));
  const reference = button(t('Insérer une référence'), () => void insertAnnotationReference(annotation), 'plain-button');
  reference.disabled = !context.session;
  reference.title = context.session ? t('Ajouter au brouillon actif') : t('Ouvre une conversation pour y ajouter cette référence.');
  actions.append(reference);
  actions.append(button(pendingDelete === annotation.id ? t('Confirmer la suppression') : t('Supprimer'), () => void deleteAnnotation(annotation), 'plain-button annotation-delete'));
  item.append(actions);
  return item;
}
function revealAnnotation(annotation: Annotation) {
  focusedAnnotation = annotation.id;
  if (annotation.anchor) {
    if (activePreview && frameReady) postFrame(htmlRenderRevealMessage(annotation.anchor));
    else if (activePreview) pendingReveal = annotation.anchor;
  }
  paintMarks(); renderAnnotations();
  annotationList.querySelector<HTMLElement>(`[data-id="${annotation.id}"]`)?.scrollIntoView({ block: 'nearest' });
}
async function focusAnnotation(id: string) {
  const annotation = annotations.find(row => row.id === id);
  if (!annotation) { annotationStatus.textContent = t('Annotation introuvable : elle a peut-être été supprimée.'); return; }
  revealAnnotation(annotation);
}
function startAnnotation() {
  const selection = pendingSelection;
  if (activePreview && selection?.text) {
    const choice = anchorFor(selection);
    openEditor(choice.kind, choice.kind === 'text' ? choice.anchor : undefined);
  } else openEditor('whole');
}
function openEditor(kind: 'text' | 'whole', anchor?: Anchor, existing?: Annotation) {
  annotationEditor = existing ? { id: existing.id, kind: existing.kind, ...(existing.anchor ? { anchor: existing.anchor } : {}) } : { kind, ...(anchor ? { anchor } : {}) };
  annotationStatus.textContent = ''; annotationError.textContent = ''; renderEditor();
}
function renderEditor() {
  annotationEditorSlot.replaceChildren();
  const state = annotationEditor;
  if (!state) return;
  const existing = state.id ? annotations.find(annotation => annotation.id === state.id) : undefined;
  const box = el('div', 'annotation-editor'); box.dataset.annotationEditor = 'true';
  const anchorLabel = state.anchor ? t('Ancre : « {text} »', { text: state.anchor.text }) : t('Ancrage : artefact entier ({reason})', { reason: t(activePreview ? 'sélection non ancrable' : 'type non ancrable') });
  const field = el('label', 'annotation-field'); field.append(el('span', '', t('Commentaire')));
  const input = document.createElement('textarea'); input.className = 'annotation-input'; input.maxLength = COMMENT_MAX; input.rows = 3; input.value = existing?.comment ?? '';
  field.append(input);
  const actions = el('div', 'annotation-editor-actions');
  actions.append(button(t('Enregistrer'), () => void saveAnnotation(input.value), 'plain-button annotation-save'), button(t('Annuler'), () => { annotationEditor = null; renderEditor(); }, 'plain-button'));
  box.append(el('p', 'annotation-anchor', anchorLabel), field, actions); annotationEditorSlot.append(box); input.focus();
}
async function saveAnnotation(value: string) {
  const state = annotationEditor, item = viewerSelected;
  if (!state || !item) return;
  const comment = value.trim();
  if (!comment) { annotationError.textContent = t('Le commentaire ne peut pas être vide.'); return; }
  const existing = state.id ? annotations.find(annotation => annotation.id === state.id) : undefined;
  if (state.id && !existing) { annotationError.textContent = t('Annotation introuvable : elle a peut-être été supprimée.'); return; }
  if (!existing) {
    try {
      const refusal = annotationRefusal((await host.storage.keys()).filter(key => key.startsWith(ANNOTATION_PREFIX)).length);
      if (refusal) { annotationError.textContent = t(refusal, { count: ANNOTATION_MAX }); return; }
    } catch { annotationError.textContent = t('Annotations indisponibles : stockage local en erreur.'); return; }
  }
  const next = validateAnnotation({ id: existing?.id ?? crypto.randomUUID(), artifactId: item.id, kind: state.kind, ...(state.anchor ? { anchor: state.anchor } : {}), comment, createdAt: existing?.createdAt ?? Date.now(), ...(existing ? { editedAt: Date.now() } : {}) });
  if (!next) { annotationError.textContent = t('Annotation invalide : rien n’a été enregistré.'); return; }
  annotationError.textContent = '';
  try { await host.storage.set(annotationKey(next.id), next); }
  catch { annotationError.textContent = t('Annotation non enregistrée : réessaie.'); return; }
  annotationEditor = null; renderEditor();
  annotationStatus.textContent = t(existing ? 'Annotation modifiée.' : 'Annotation ajoutée.');
  await loadAnnotations(item); void paintAnnotations();
}
async function deleteAnnotation(annotation: Annotation) {
  if (pendingDelete !== annotation.id) { pendingDelete = annotation.id; renderAnnotations(); return; }
  pendingDelete = '';
  try { await host.storage.delete(annotationKey(annotation.id)); }
  catch { annotationError.textContent = t('Suppression impossible : réessaie.'); return; }
  if (annotationEditor?.id === annotation.id) { annotationEditor = null; renderEditor(); }
  if (focusedAnnotation === annotation.id) focusedAnnotation = '';
  annotationStatus.textContent = t('Annotation supprimée.');
  if (viewerSelected) await loadAnnotations(viewerSelected);
  void paintAnnotations();
}
async function loadAnnotations(item: Item) {
  const epoch = modalVersion;
  try {
    const keys = (await host.storage.keys()).filter(key => key.startsWith(ANNOTATION_PREFIX));
    let unreadable = false;
    const rows = await Promise.all(keys.map(key => host.storage.get(key).catch(() => { unreadable = true; return undefined; })));
    if (epoch !== modalVersion || viewerSelected?.id !== item.id) return;
    annotations = rows.map(validateAnnotation).filter((row): row is Annotation => !!row && row.artifactId === item.id).sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
    annotationsArtifact = item.id;
    annotationError.textContent = unreadable ? t('Annotations partiellement illisibles : stockage local en erreur.') : '';
  } catch {
    if (epoch !== modalVersion) return;
    annotations = []; annotationsArtifact = item.id;
    annotationError.textContent = t('Annotations indisponibles : stockage local en erreur.');
  }
  renderAnnotations();
}
async function insertAnnotationReference(annotation: Annotation) {
  const item = viewerSelected;
  if (!context.session || !item) return;
  const url = new URL(sourceUrl(item)); url.searchParams.set('annotation', annotation.id);
  const request = annotationReference(annotation, { artifactId: item.id, sessionId: item.sessionId, messageId: item.messageId, title: spaceName(item), artifactTitle: item.title, url: url.href, text: referenceText(item) });
  if (!request) { annotationError.textContent = t('Référence trop volumineuse pour le brouillon : rien n’a été ajouté.'); return; }
  annotationError.textContent = '';
  try { await host.attach(request); annotationStatus.textContent = t('Référence ajoutée au brouillon.'); }
  catch { annotationError.textContent = t('Ajout impossible : le brouillon a refusé la référence.'); }
}
function renderViewerList() {
  viewerList.replaceChildren(el('h3', '', t('Ressources')));
  for (const row of viewerRows) {
    const node = button('', () => void selectViewer(row), 'viewer-item');
    node.dataset.id = row.id; node.dataset.focus = 'viewer:' + row.id;
    node.setAttribute('aria-pressed', String(row.id === viewerSelected?.id));
    node.title = row.title;
    node.append(el('span', 'viewer-item-title', row.title), el('span', 'viewer-item-meta', [dateLabel(new Date(row.createdAt)), spaceName(row)].join(' · ')));
    viewerList.append(node);
  }
  if (!viewerRows.length) viewerList.append(el('p', 'source-note', t('Aucune ressource pour ces filtres.')));
  const previous = button(t('Page précédente'), () => { viewerPage--; void loadViewer(); }, 'plain-button');
  const next = button(t('Page suivante'), () => { viewerPage++; void loadViewer(); }, 'plain-button');
  previous.disabled = viewerPage <= 1; next.disabled = viewerPage >= viewerPages;
  viewerPager.replaceChildren(previous, el('span', '', t('Page {page} / {pages}', { page: viewerPage, pages: viewerPages })), next);
}
function updateViewerChrome(item: Item) {
  viewerTitle.textContent = item.title; viewerTitle.title = item.title;
  viewerProvenance.textContent = [new Date(item.createdAt).toLocaleString(locale), spaceName(item), item.sessionTitle, originLabel(item.origin), item.format].join(' · ');
  viewerActions.replaceChildren();
  mountButton(viewerActions, { label: t('Ajouter au message'), size: 'sm', disabled: !context.session, onClick: () => void attach(item) });
  viewerActions.append(pinToggle(item));
  artifactActions(viewerActions, item, 'viewer', viewerActionStatus, viewerActionError);
  for (const node of viewerList.querySelectorAll<HTMLElement>('[data-id]')) node.setAttribute('aria-pressed', String(node.dataset.id === item.id));
  const isPinned = Boolean(pinForViewer(item));
  viewerRefreshButton.hidden = !isPinned; viewerRefreshButton.disabled = !isPinned;
  delete viewerRefreshStatus.dataset.tone;
  viewerRefreshStatus.textContent = isPinned && viewerLastRefresh ? t('Dernier rafraîchissement · {time}', { time: refreshTime() }) : '';
  viewerStatus.textContent = t('{count} ressources', { count: viewerTotal });
  renderFocusBar();
}
/** Focused reader and library share one viewer DOM; only the chrome and navigation differ. */
function applyViewerMode() {
  const focus = viewerMode === 'focus';
  dialog.classList.toggle('focus-mode', focus);
  dialog.classList.toggle('library-mode', !focus);
  focusBar.hidden = !focus;
  viewerToolbar.hidden = focus;
  viewerList.hidden = focus;
  viewerPager.hidden = focus;
  viewerProvenance.hidden = focus;
  readerButton.hidden = focus;
  if (!focus) dialog.classList.remove('focus-annotations');
  focusAnnotationsButton.setAttribute('aria-pressed', String(dialog.classList.contains('focus-annotations')));
  renderFocusBar();
}
function switchViewerMode(mode: ViewerMode) {
  if (viewerMode === mode) return;
  viewerMode = mode;
  applyViewerMode();
}
function renderFocusBar() {
  if (!focusBar) return;
  const index = viewerSelected ? viewerRows.findIndex(row => row.id === viewerSelected.id) : -1;
  // A cross-session detail can be read outside the loaded page: show it honestly as 1 / 1.
  const detached = Boolean(viewerSelected) && index < 0;
  const total = detached ? 1 : viewerRows.length, current = detached ? 1 : index >= 0 ? index + 1 : 0;
  focusCounter.textContent = t('{current} / {total}', { current, total });
  focusPrev.disabled = detached || index <= 0;
  focusNext.disabled = detached || index < 0 || index >= total - 1;
  focusRange.max = String(Math.max(1, total));
  focusRange.value = String(Math.max(1, current));
  focusRange.disabled = detached || total <= 1;
  focusRange.title = detached ? t('Cet artefact n’appartient pas à la page chargée.') : '';
  focusRange.setAttribute('aria-valuetext', t('{current} / {total}', { current, total }));
  focusNote.hidden = !detached;
  focusNote.textContent = detached ? t('Hors de la page chargée') : '';
}
function navigateFocus(delta: number) {
  const index = viewerRows.findIndex(row => row.id === viewerSelected?.id);
  const next = viewerRows[index + delta];
  if (next) void selectViewer(next);
}
function toggleFocusAnnotations() {
  if (viewerMode !== 'focus') return;
  const open = dialog.classList.toggle('focus-annotations');
  focusAnnotationsButton.setAttribute('aria-pressed', String(open));
}
const refreshTime = () => new Date(viewerLastRefresh).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
async function selectViewer(item: Item) {
  viewerSelected = item; viewerLastRefresh = 0;
  resetAnnotations();
  const version = ++modalVersion; activePreview = null;
  viewerActionStatus.textContent = ''; viewerActionError.textContent = '';
  updateViewerChrome(item);
  viewerPreview.replaceChildren(el('p', 'source-note', t('Chargement…')));
  try {
    await display(viewerPreview, item, true);
    if (version !== modalVersion) return;
    if (pinForViewer(item)) { viewerLastRefresh = Date.now(); delete viewerRefreshStatus.dataset.tone; viewerRefreshStatus.textContent = t('Dernier rafraîchissement · {time}', { time: refreshTime() }); }
    schedulePinRefresh();
  }
  catch (error) {
    if (version !== modalVersion) return;
    activePreview = null;
    viewerPreview.replaceChildren(viewerUnavailable(t(error instanceof Error ? error.message : 'Source indisponible.')));
  }
  // Annotations stay readable even when the source is gone.
  await loadAnnotations(item);
  void paintAnnotations();
}
async function loadViewer(preferred?: Item, exact = false) {
  const epoch = ++viewerEpoch;
  viewerStatus.textContent = t('Chargement des dernières versions…');
  try {
    const next: Index = await request('/index?' + viewerParams());
    if (epoch !== viewerEpoch) return;
    viewerRows = next.artifacts ?? []; viewerPage = next.page; viewerPages = next.pages; viewerTotal = next.total;
    const allScope = dialog.querySelector<HTMLElement>('[data-viewer-scope="all"]');
    const allScopeLabel = t(next.incomplete ? 'Indexés' : 'Tout');
    if (allScope) { allScope.textContent = allScopeLabel; allScope.setAttribute('aria-label', allScopeLabel); }
    // Reopening an annotation reference must land on the exact artifact the annotation belongs to.
    const resolved = preferred ? exact ? viewerRows.find(row => row.id === preferred.id) ?? preferred : viewerRows.find(row => resourceKey(row) === resourceKey(preferred)) ?? await latestVersion(preferred, epoch) : null;
    if (epoch !== viewerEpoch) return;
    const selected = preferred ? resolved ?? preferred : viewerSelected ? viewerRows.find(row => row.id === viewerSelected!.id) ?? viewerRows.find(row => resourceKey(row) === resourceKey(viewerSelected!)) : undefined;
    renderViewerList();
    const nextSelection = selected ?? viewerRows[0];
    if (nextSelection) await selectViewer(nextSelection);
    else { viewerSelected = null; viewerPreview.replaceChildren(el('p', 'source-note', t('Aucune ressource pour ces filtres.'))); viewerStatus.textContent = t('{count} ressources', { count: 0 }); renderFocusBar(); }
  } catch (error) {
    if (epoch !== viewerEpoch) return;
    viewerRows = []; viewerTotal = 0; renderViewerList();
    viewerPreview.replaceChildren(viewerUnavailable(t(error instanceof Error ? error.message : 'Source indisponible.')));
    viewerStatus.textContent = ''; renderFocusBar();
  }
}
async function openViewer(item: Item, trigger: HTMLElement | null, surface: 'card' | 'detail' | 'viewer', exact = false, mode: ViewerMode = 'focus') {
  if (surface !== 'viewer') viewerReturn = surface === 'detail' ? item : null;
  const wasOpen = dialog.open;
  viewerMode = mode;
  resetAnnotations();
  modalVersion++; activePreview = null; dialog.replaceChildren(); dialog.className = 'preview-dialog viewer-dialog';
  const head = el('header', 'viewer-header'), heading = el('div', 'viewer-heading');
  viewerTitle = el('h2', '', item.title); viewerTitle.id = 'preview-title';
  viewerProvenance = el('p', 'viewer-provenance');
  heading.append(viewerTitle, viewerProvenance);
  readerButton = button('', () => switchViewerMode('focus'), 'plain-button viewer-reader');
  readerButton.append(icon('display'), el('span', '', t('Lecture')));
  readerButton.title = t('Lecture');
  head.append(heading, readerButton, iconButton('close', t('Fermer'), () => void closeViewer(), 'icon-button dialog-close'));

  focusBar = el('div', 'focus-bar');
  focusPrev = button('‹', () => navigateFocus(-1), 'plain-button focus-nav');
  focusPrev.setAttribute('aria-label', t('Artefact précédent')); focusPrev.title = t('Artefact précédent');
  focusNext = button('›', () => navigateFocus(1), 'plain-button focus-nav');
  focusNext.setAttribute('aria-label', t('Artefact suivant')); focusNext.title = t('Artefact suivant');
  focusCounter = el('span', 'focus-counter');
  focusRange = document.createElement('input'); focusRange.type = 'range'; focusRange.className = 'focus-range';
  focusRange.min = '1'; focusRange.max = '1'; focusRange.value = '1'; focusRange.step = '1';
  focusRange.setAttribute('aria-label', t('Naviguer entre les artefacts'));
  focusRange.oninput = () => { const row = viewerRows[Number(focusRange.value) - 1]; if (row && row.id !== viewerSelected?.id) void selectViewer(row); };
  focusNote = el('span', 'focus-note'); focusNote.hidden = true;
  focusAnnotationsButton = button(t('Annotations'), toggleFocusAnnotations, 'plain-button focus-annotations');
  focusAnnotationsButton.setAttribute('aria-pressed', 'false');
  focusLibraryButton = button('', () => switchViewerMode('library'), 'plain-button focus-library');
  focusLibraryButton.append(icon('folder'), el('span', '', t('Parcourir les artefacts')));
  focusLibraryButton.title = t('Parcourir les artefacts');
  focusBar.append(focusPrev, focusCounter, focusNext, focusRange, focusNote, focusAnnotationsButton, focusLibraryButton);

  viewerToolbar = el('div', 'viewer-toolbar');
  const latestWrap = el('div', 'viewer-latest-wrap');
  const latestHelp = el('span', 'visually-hidden', t('Le plus récent par fichier ou titre de page, dans la portée choisie : les fichiers sont regroupés par même chemin, les pages immuables par titre exact.'));
  latestHelp.id = 'viewer-latest-help';
  const latestHint = el('span', 'viewer-latest-hint', t('Le plus récent par fichier ou titre de page'));
  latestHint.hidden = !viewerState.latest;
  const latestButton = button('', () => { viewerState.latest = !viewerState.latest; latestButton.setAttribute('aria-pressed', String(viewerState.latest)); latestHint.hidden = !viewerState.latest; saveViewerState(); viewerPage = 1; void loadViewer(); }, 'plain-button viewer-latest');
  latestButton.append(icon('clock'), el('span', '', t('Plus récent')));
  latestButton.setAttribute('aria-pressed', String(viewerState.latest));
  latestButton.setAttribute('aria-describedby', latestHelp.id);
  latestButton.title = latestHelp.textContent!;
  latestWrap.append(latestButton, latestHint, latestHelp);
  const typeSlot = el('div', 'viewer-type');
  const typeSelect = mountSelect(typeSlot, { value: viewerState.type, options: [{ id: 'all', label: t('Tous les types') }, ...Object.entries(kinds).map(([id, label]) => ({ id, label: t(label) }))], onChange(value) { viewerState.type = value; typeSelect.update({ value }); saveViewerState(); viewerPage = 1; void loadViewer(); } });
  typeSlot.querySelector('button')?.setAttribute('aria-label', t('Filtrer par type'));
  const scopeGroup = el('div', 'scope-tabs viewer-scopes'); scopeGroup.setAttribute('role', 'group'); scopeGroup.setAttribute('aria-label', t('Portée du visualiseur'));
  const middle = result?.context.space?.kind === 'chats' ? 'Chats' : 'Projet';
  for (const [id, label] of [['session', 'Session'], ['space', middle], ['all', allLabel()]] as const) {
    const node = button(t(label), () => { viewerState.scope = id; saveViewerState(); for (const sibling of scopeGroup.querySelectorAll<HTMLElement>('[data-viewer-scope]')) sibling.setAttribute('aria-pressed', String(sibling.dataset.viewerScope === id)); viewerPage = 1; void loadViewer(); }, 'scope-tab');
    node.dataset.viewerScope = id; node.setAttribute('aria-label', t(label)); node.setAttribute('aria-pressed', String(viewerState.scope === id)); scopeGroup.append(node);
  }
  viewerStatus = el('p', 'viewer-status'); viewerStatus.setAttribute('role', 'status'); viewerStatus.setAttribute('aria-atomic', 'true');
  viewerRefreshButton = button(t('Rafraîchir la source'), () => void refreshViewer(false), 'plain-button viewer-refresh');
  viewerRefreshButton.hidden = true;
  viewerRefreshStatus = el('p', 'viewer-refresh-status'); viewerRefreshStatus.setAttribute('role', 'status'); viewerRefreshStatus.setAttribute('aria-atomic', 'true');
  viewerToolbar.append(latestWrap, typeSlot, scopeGroup, viewerRefreshButton, viewerStatus, viewerRefreshStatus);
  viewerList = el('nav', 'viewer-list'); viewerList.setAttribute('aria-label', t('Ressources'));
  viewerPreview = el('div', 'expanded-preview viewer-preview');
  viewerActions = el('div', 'viewer-actions');
  viewerActionStatus = el('p', 'transfer-status success-status'); viewerActionStatus.setAttribute('role', 'status'); viewerActionStatus.setAttribute('aria-atomic', 'true');
  viewerActionError = el('p', 'error'); viewerActionError.setAttribute('role', 'alert'); viewerActionError.setAttribute('aria-atomic', 'true');
  viewerAnnotations = el('section', 'viewer-annotations'); viewerAnnotations.setAttribute('aria-label', t('Annotations'));
  const annotationsHead = el('header', 'annotations-head');
  annotationAdd = button('', startAnnotation, 'plain-button annotation-add'); annotationAdd.dataset.focus = 'viewer:annotate';
  annotationsHead.append(el('h3', '', t('Annotations')), annotationAdd);
  annotationStatus = el('p', 'transfer-status success-status'); annotationStatus.setAttribute('role', 'status'); annotationStatus.setAttribute('aria-live', 'polite'); annotationStatus.setAttribute('aria-atomic', 'true');
  annotationError = el('p', 'error'); annotationError.setAttribute('role', 'alert'); annotationError.setAttribute('aria-atomic', 'true');
  annotationEditorSlot = el('div', 'annotation-editor-slot');
  annotationList = el('ol', 'annotation-list'); annotationList.setAttribute('aria-label', t('Annotations'));
  viewerAnnotations.append(annotationsHead, annotationStatus, annotationError, annotationEditorSlot, annotationList);
  viewerPager = el('div', 'viewer-pager');
  const stage = el('div', 'viewer-stage'); stage.append(viewerPreview, viewerActions, viewerActionStatus, viewerActionError, viewerAnnotations);
  const body = el('div', 'viewer-body'); body.append(viewerList, stage);
  dialog.append(head, focusBar, viewerToolbar, body, viewerPager); applyViewerMode(); showDialog();
  if (!wasOpen) returnFocus = trigger ?? returnFocus;
  await loadViewer(item, exact);
}
async function closeViewer() {
  const restore = viewerReturn; viewerReturn = null; viewerEpoch++; viewerRows = []; viewerSelected = null;
  if (!restore) { closeDialog(); return; }
  await openDetail(restore);
  dialog.querySelector<HTMLElement>('[data-focus="detail:menu"]')?.focus({ preventScroll: true });
}
async function openDetail(item: Item) {
  detail = item; dialogHeader(item.title);
  dialog.classList.add('artifact-detail');
  const head = dialog.querySelector('.dialog-header')!;
  const maximize = button('', () => void openViewer(item, maximize, 'detail'), 'action-button detail-max');
  maximize.title = t('Plein écran');
  maximize.append(icon('maximize'), el('span', '', t('Plein écran')));
  head.insertBefore(maximize, head.lastElementChild);
  const body = el('div', 'dialog-body'), preview = el('div', 'expanded-preview'), details = el('aside', 'details'), list = el('dl');
  const dialogStatus = el('p', 'transfer-status'), dialogError = el('p', 'error');
  dialogStatus.setAttribute('role', 'status'); dialogStatus.setAttribute('aria-atomic', 'true');
  dialogError.setAttribute('role', 'alert'); dialogError.setAttribute('aria-atomic', 'true');
  for (const [label, value] of [['Espace', spaceName(item)], ['Session', item.sessionTitle], ['Création', new Date(item.createdAt).toLocaleString(locale)], ['Type', item.format], ['Origine', originLabel(item.origin)], ['Source', item.path ?? `Message ${item.messageId}`], ['Dossier', item.directory ?? t('Inconnu')]]) list.append(el('dt', '', t(label)), el('dd', '', value));
  const detailActions = el('div', 'detail-actions');
  const add = mountButton(detailActions, { label: t('Ajouter au message'), size: 'sm', disabled: !context.session, onClick: () => void attach(item) });
  detailActions.append(pinToggle(item));
  const { copy, download } = artifactActions(detailActions, item, 'detail', dialogStatus, dialogError);
  const provenance = document.createElement('details'); provenance.className = 'detail-provenance';
  provenance.append(el('summary', '', t('Détails (7 champs)')), list,
    el('p', 'source-note', context.session ? t('Destination : {title}. Seule la référence sera ajoutée.', { title: context.session.title }) : t('Ouvre une conversation pour y ajouter cette référence.')),
    el('p', 'source-note', t('Aperçu depuis la source. Les anciennes demandes de réponse restent désactivées.')));
  const meta = [item.sessionTitle, new Date(item.createdAt).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' }), originLabel(item.origin)].join(' · ');
  details.append(detailActions, dialogStatus, dialogError, el('p', 'detail-summary', meta), provenance);
  body.append(preview, details); dialog.append(body); showDialog();
  const load = async () => {
    copy.disabled = download.disabled = maximize.disabled = true;
    preview.replaceChildren(el('p', 'source-note', t('Chargement…')));
    try {
      await display(preview, item, true);
      if (preview.isConnected) copy.disabled = download.disabled = maximize.disabled = false;
    } catch (error) {
      if (!preview.isConnected) return;
      const deleted = error instanceof GalleryRequestError && error.status === 404 && error.path.startsWith('/preview?');
      add.update({ disabled: deleted || !context.session });
      const state = el('div', 'preview-error');
      const explanation = error instanceof Error ? error.message : t('Source indisponible.');
      const summary = el('p', '', deleted ? t('La source a été supprimée ou déplacée.') : t('Aperçu non chargé.'));
      summary.setAttribute('role', 'alert');
      state.append(summary);
      if (!deleted && explanation !== summary.textContent) state.append(el('p', 'notice', explanation));
      mountButton(state, { label: t(deleted ? 'Retour à la liste' : 'Réessayer l’aperçu'), size: 'sm', onClick: deleted ? closeDialog : () => void load() });
      preview.replaceChildren(state);
    }
  };
  await load();
}
function spaceName(item: Item) { return item.spaceKind === 'unknown' ? t('Projet non identifié') : item.projectName; }
const originLabels: Record<string, string> = { 'render.page': 'Page rendue' };
function originLabel(origin: string) { return t(originLabels[origin] ?? origin); }
function sourceUrl(item: Item) { const url = new URL('/', location.href); url.searchParams.set('session', item.sessionId); url.searchParams.set('message', item.messageId); return url.href; }
function referenceText(item: Item) { return t('Artefact : {title}\nEspace : {space}\nSession : {session} ({id})\nMessage : {message}\nSource : {source}\n{url}\nRéférence uniquement ; lire le fichier ou le message source si son contenu est demandé.', { title: item.title, space: spaceName(item), session: item.sessionTitle, id: item.sessionId, message: item.messageId, source: item.path ?? originLabel(item.origin), url: sourceUrl(item) }); }
async function attach(item: Item) {
  if (!context.session) return;
  const target = context.session.id;
  // The host renders a guest chip as `${id}: ${title}`; both stay human labels, while the stable artifact id travels in `data`.
  // shortcut: the host keys chip removal by `id`, so same-title artifacts share it; upgrade if the host exposes a separate unique id.
  const reference: AttachIssueRequest = { providerId: 'artifact-gallery', id: item.title, title: spaceName(item), url: sourceUrl(item), text: referenceText(item), data: { artifactId: item.id, sessionId: item.sessionId, messageId: item.messageId } };
  try { await host.attach(reference); closeDialog(); if (context.session?.id === target && context.surface === 'page') await host.close(); }
  catch (error) { report(error); }
}
function settingsSection(title: string, name: IconName) {
  const section = el('section', 'settings-section'), head = el('header', 'settings-section-head'), chip = el('span', 'setting-icon');
  chip.append(icon(name, 14)); head.append(chip, el('h3', '', t(title))); section.append(head);
  return section;
}
function openSettings() {
  detail = null; dialogHeader(t('Réglages de la galerie')); dialog.classList.add('settings-dialog'); const body = el('div', 'settings-body');
  body.append(el('p', 'source-note', t('Préférences de cette extension, conservées sur cette instance OpenChamber.')));
  const display = settingsSection('Affichage', 'display'), updates = settingsSection('Mise à jour', 'refresh'), spacesSection = settingsSection('Espaces', 'folder');
  for (const [key, label, options] of [
    ['language', 'Langue', [{ id: 'auto', label: 'Automatique (OpenChamber)' }, { id: 'en', label: 'English' }, { id: 'fr', label: 'Français' }]],
    ['previews', 'Aperçus', [{ id: 'visible', label: 'Quand la vignette est visible' }, { id: 'manual', label: 'À l’ouverture uniquement' }]],
    ['density', 'Densité', [{ id: 'comfortable', label: 'Confortable' }, { id: 'compact', label: 'Compacte' }]],
    ['pageSize', 'Cartes par page', [{ id: '12', label: '12 cartes' }, { id: '24', label: '24 cartes' }]],
  ] as const) {
    const row = el('div', 'setting-row'), slot = el('div'); row.append(el('span', '', t(label)), slot); display.append(row);
    const select = mountSelect(slot, { value: String(settings[key]), options: options.map(option => ({ ...option, label: t(option.label) })), onChange(value) { select.update({ value }); if (key === 'language') { settings.language = value === 'en' || value === 'fr' ? value : 'auto'; saveSettings(); updateLanguage(); return; } if (key === 'pageSize') settings.pageSize = value === '24' ? 24 : 12; else if (key === 'density') settings.density = value === 'compact' ? 'compact' : 'comfortable'; else settings.previews = value === 'manual' ? 'manual' : 'visible'; saveSettings(); page = 1; changeView(); } }); slot.querySelector('button')?.setAttribute('aria-label', t(label));
  }
  const row = el('label', 'setting-row setting-check'), check = document.createElement('input'); check.type = 'checkbox'; check.checked = settings.automatic; check.onchange = () => { settings.automatic = check.checked; saveSettings(); clearTimeout(timer); if (check.checked) void refresh(); };
  const iconRow = el('label', 'setting-row setting-check'), iconCheck = document.createElement('input'); iconCheck.type = 'checkbox'; iconCheck.checked = settings.projectIcons;
  iconCheck.onchange = () => { settings.projectIcons = iconCheck.checked; saveSettings(); rerender(); renderSpaces(projectMenu); };
  iconRow.append(el('span', '', t('Icônes des projets')), iconCheck); spacesSection.append(iconRow);
  const pinRow = el('label', 'setting-row setting-check'), pinCheck = document.createElement('input'); pinCheck.type = 'checkbox'; pinCheck.checked = pinRefresh.periodic;
  pinCheck.onchange = () => { pinRefresh = { periodic: pinCheck.checked }; savePinPreference(); schedulePinRefresh(); };
  pinRow.append(el('span', '', t('Rafraîchissement périodique des épingles')), pinCheck);
  row.append(el('span', '', t('Actualisation automatique')), check); updates.append(row, pinRow);
  body.append(display, updates, spacesSection, el('p', 'source-note', t('2 lectures simultanées · 6 aperçus actifs maximum · pages de 12 ou 24 cartes. Les aperçus hors écran et ceux derrière une fenêtre sont déchargés. Ces limites ne plafonnent pas la RAM totale.')), el('p', 'source-note', t('L’apparence suit les couleurs, polices et arrondis transmis par OpenChamber. Le SDK 2.5.2 ne transmet pas l’échelle ni l’espacement de l’interface ; les polices externes peuvent utiliser une police de repli.')));
  dialog.append(body); showDialog();
}
function saveSettings() {
  const snapshot = { ...settings };
  saveQueue = saveQueue.catch(() => {}).then(async () => {
    // One idempotent retry: a transient storage failure must not silently drop the preference.
    try { await host.storage.set('preferences', snapshot); }
    catch { await host.storage.set('preferences', snapshot); }
  }).catch(() => report(Error('Réglages non enregistrés : ils restent actifs pour cette ouverture.')));
}
function savePinPreference() {
  host.storage.set(PIN_REFRESH_KEY, { ...pinRefresh }).catch(() => report(Error('Préférence de rafraîchissement non enregistrée : elle reste active pour cette ouverture.')));
}
async function openPendingItem() {
  if (!mounted || !pendingItem) return;
  const id = pendingItem, annotationId = pendingAnnotation; pendingItem = null; pendingAnnotation = null; const epoch = viewEpoch;
  try {
    const item = await request('/item?id=' + id);
    if (epoch !== viewEpoch) return;
    // Old chips (artifactId only) keep opening the detail view; annotation chips reopen the viewer on the anchor.
    if (!annotationId) { await openDetail(item); return; }
    await openViewer(item, null, 'viewer', true, 'library');
    await focusAnnotation(annotationId);
  } catch (error) { report(error); }
}
host.onItem(item => {
  if (context?.surface === 'panel' && item?.kind === 'message' && (!context.session || context.session.id === item.sessionId) && item.action === 'open-message-render' && item.role === 'assistant') {
    void openMessageRender(item);
    return;
  }
  const reference = readReference(item && 'data' in item ? item.data : null);
  if (!reference) return;
  if (messageRender.isConnected) closeMessageRender();
  pendingItem = reference.artifactId; pendingAnnotation = reference.annotationId ?? null; void openPendingItem();
});
window.addEventListener('message', event => {
  if (!activePreview || event.source !== activePreview.contentWindow) return;
  const message = readHtmlRenderFrameMessage(event);
  if (!message) return;
  if (message.kind === 'open-link') void host.openUrl(message.url).catch(report);
  else if (message.kind === 'selection') { pendingSelection = message.text ? { text: message.text, ...(message.anchor ? { anchor: message.anchor } : {}) } : null; renderAnnotations(); }
  else if (message.kind === 'selection-escape') { pendingSelection = null; renderAnnotations(); }
  else if (message.kind === 'mark-click' && message.id) void focusAnnotation(message.id);
});
host.onSession(session => { if (!context) return; const changed = context.session?.id !== session?.id; context = { ...context, session }; if (statusMounted) { if (changed) void loadStatus(); return; } if (changed) followContext(); else rerender(); });
host.onDirectory(directory => { if (!context || context.directory === directory) return; context = { ...context, directory }; if (statusMounted) { void loadStatus(); return; } followContext(); });
host.onReady(ready => {
  const changed = context && (context.session?.id !== ready.session?.id || context.directory !== ready.directory), themeChanged = context?.theme.mode !== ready.theme.mode; context = ready; applyHostReady(ready, document.documentElement);
  // The SDK sets the root to .875rem, which shrinks every rem-based size a second time.
  document.documentElement.style.fontSize = '100%';
  // Work Status never mounts the gallery, restores its cache or scans sessions.
  if (ready.surface === 'status') {
    setLocale(ready.locale, settings.language);
    if (!statusMounted) mountStatus();
    else { renderStatusChrome(); if (themeChanged && statusItem) void statusPreviewLoad(statusItem); }
    return;
  }
  updateLanguage();
  for (const frame of app.querySelectorAll('iframe')) frame.contentWindow?.postMessage(previewThemeMessage(ready), '*');
  if (mounted || messageRender.isConnected) {
    if (changed) followContext();
    else if (mounted && themeChanged) { rerender(); renderSpaces(projectMenu); }
    return;
  }
  // The SDK emits the initial item right after ready.
  queueMicrotask(initializeGallery);
});
function initializeGallery() {
  if (initialized || messageRender.isConnected) return;
  initialized = true;
  void (async () => {
    let storageError: unknown;
    try {
      const saved = await host.storage.get('preferences');
      if (saved && typeof saved === 'object' && !Array.isArray(saved)) settings = { previews: saved.previews === 'manual' ? 'manual' : 'visible', density: saved.density === 'compact' ? 'compact' : 'comfortable', pageSize: saved.pageSize === 24 ? 24 : 12, automatic: saved.automatic !== false, projectIcons: saved.projectIcons !== false, language: saved.language === 'en' || saved.language === 'fr' ? saved.language : 'auto' };
    } catch (error) { storageError = error; }
    try {
      const viewer = await host.storage.get('viewer-state');
      viewerState = viewer && typeof viewer === 'object' && !Array.isArray(viewer)
        ? { latest: viewer.latest !== false, scope: ['session', 'space', 'all'].includes(viewer.scope) ? viewer.scope : context.session ? 'session' : 'all', type: viewer.type === 'all' || viewer.type in kinds ? viewer.type : 'all' }
        : { latest: true, scope: context.session ? 'session' : 'all', type: 'all' };
    } catch { viewerState = { latest: true, scope: context.session ? 'session' : 'all', type: 'all' }; }
    try { pins = await readPins(host.storage); } catch { pins = []; }
    try { pinRefresh = pinPreference(await host.storage.get(PIN_REFRESH_KEY)); } catch { pinRefresh = { periodic: true }; }
    if (messageRender.isConnected) { initialized = false; return; }
    updateLanguage(); scope = context.session ? 'session' : 'all'; mount(); renderPinned();
    if (!['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname)) { errorLine.textContent = t('Cette version de la galerie fonctionne sur l’instance locale OpenChamber.'); return; }
    try {
      await withCacheStorage(async (storage, owner, renew) => {
        const saved = await readCache(storage);
        if (saved) {
          const chunks = chunksFor(saved);
          for (let index = 0; index < chunks.length; index++) {
            await renew();
            await request('/cache', { owner, index, count: chunks.length, data: chunks[index] });
          }
        }
      });
      cacheRestored = true;
    }
    catch { cacheFailed(); }
    cacheReady = true;
    await refresh(true); void persistWhenSettled(); await openPendingItem(); if (storageError) report(Error('Préférences indisponibles ; réglages par défaut utilisés.'));
  })();
}

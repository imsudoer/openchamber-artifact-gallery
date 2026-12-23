import { test, expect } from 'bun:test';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { extractArtifacts, imageSources, pageContent } from './artifacts';
import { Library, scanSession, readChatRoots } from './library';
import { CLIPBOARD_OVERSIZE } from './transfer';
import { parseManifestJson } from '@openchamber/sdk/schemas';
import { clampStatusSectionHeight, resolveStatusSectionEntry } from '@openchamber/sdk';

const tool = (name: string, input: any, extra: any = {}) => ({ type: 'tool', id: 'call-1', name, state: { status: 'completed', input, metadata: { openchamber: { ok: true } }, ...extra } });
const message = (content: any[], id = 'msg_1') => ({ id, type: 'assistant', time: { created: 1 }, content });
const render = (html = '<h1>Carte</h1>') => tool('openchamber_render', { action: 'render.page', parameters: { html } });

test('the extension declares only sessions and its local service, and ships a valid page', async () => {
  const parsed = parseManifestJson(await readFile(join(import.meta.dir, '../package.json'), 'utf8'));
  expect(parsed.ok).toBe(true);
  if (!parsed.ok) return;
  expect(parsed.manifest.contributes.capabilities).toEqual(['sessions']);
  expect(parsed.manifest.contributes.page).toBe(true);
  expect(parsed.manifest.contributes.actions).toEqual([{
    id: 'open-message-render', label: 'Open render beside chat', icon: 'layout-right',
    where: 'message', roles: ['assistant'],
  }]);
});

test('the extension registers a compact Work Status section that reuses the panel page', async () => {
  const parsed = parseManifestJson(await readFile(join(import.meta.dir, '../package.json'), 'utf8'));
  expect(parsed.ok).toBe(true);
  if (!parsed.ok) return;
  expect(parsed.manifest.contributes.statusSection).toEqual({ entry: 'panel/index.html', title: 'Artifact Gallery', height: 260, defaultExpanded: true });
  expect(resolveStatusSectionEntry(parsed.manifest.contributes)).toBe('panel/index.html');
  expect(clampStatusSectionHeight(260)).toBe(260);
});

test('only accepted render calls and explicit deliverables enter the gallery', () => {
  const parts = [render(), tool('openchamber_render', { html: '<h1>Rejected</h1>' }, { metadata: {} }), tool('shell', { html: '<h1>Not a page</h1>' }),
    { type: 'text', text: '[Budget](reports/budget.csv) [Code](src/index.ts)\n```md\n[Example](fake.pdf)\n```' }];
  const results = extractArtifacts(message(parts), 'ses_1', '/project');
  expect(results.map(a => [a.kind, a.title, a.path])).toEqual([['page', 'Carte', undefined], ['table', 'Budget', '/project/reports/budget.csv']]);
  expect(JSON.stringify(results)).not.toContain('<h1>');
  expect(pageContent(tool('openchamber_render', { html: '<h1>Ignored</h1>', parameters: { title: 'No HTML' } }))).toBeNull();
});

test('saved answers stay attached, interrupted questions remain viewable', () => {
  const part = render(); part.state.metadata.openchamber.answer = { answered: true, data: { choice: 'a' } };
  expect(pageContent(part)?.answer).toEqual({ choice: 'a' });
  expect(pageContent(tool('openchamber_render', { html: '<p>Question</p>', awaitAnswer: true }, { status: 'error' }))?.html).toContain('Question');
});

test('message renders read only the source and only hydrate the selected HTML part', async () => {
  const first = { ...render('<h1>First</h1>'), id: 'part_1' };
  const second = { ...tool('openchamber_render', { action: JSON.stringify({ parameters: { html: '<p>Second body</p>', title: 'Second', awaitAnswer: true } }) }), id: 'part_2' };
  second.state.metadata.openchamber.answer = { answered: true, data: { choice: 'yes' } };
  const waiting = { ...tool('openchamber_render', { html: '<h1>Question</h1>', awaitAnswer: true }, { status: 'running' }), id: 'part_waiting' };
  const block = tool('openchamber_render', { ui: 'root = Stack([])', html: '<h1>Ignored</h1>' });
  let source = message([first, block, second, waiting]);
  const calls: string[] = [];
  const library = new Library(async () => async path => { calls.push(path); return { data: source }; });
  const query = new URLSearchParams({ session: 'ses_1', message: 'msg_1' });
  expect(await library.messageRenders(query)).toEqual([{ id: 'part_1', title: 'First' }, { id: 'part_2', title: 'Second' }, { id: 'part_waiting', title: 'Question' }]);
  query.set('part', 'part_2');
  expect(await library.messageRenders(query)).toEqual({ kind: 'page', html: '<p>Second body</p>', answer: { choice: 'yes' }, images: [], missing: [] });
  source = message([]);
  await expect(library.messageRenders(query)).rejects.toThrow('n’est plus disponible');
  query.delete('part');
  expect(await library.messageRenders(query)).toEqual([]);
  expect(calls).toEqual(Array(4).fill('/api/session/ses_1/message/msg_1'));
  expect(library.list()).toEqual([]);
});

test('index discloses bounded coverage after eviction and after restoring the cache', async () => {
  const toolPart = render(`<h1>${'Long title '.repeat(20)}</h1>`);
  const latest = { id: 'ses_recent', title: 'Recent', location: { directory: '/project' }, time: { updated: 2 } };
  const older = { ...latest, id: 'ses_older', time: { updated: 1 } };
  const api = async (path: string) => {
    if (path === '/api/project') return [];
    if (path.includes('/message?')) return { data: path.includes(older.id)
      ? Array.from({ length: 1400 }, (_, i) => message([toolPart], `msg_${i}`))
      : [message([toolPart])], cursor: {} };
    return { data: [latest, older], cursor: {} };
  };
  const library = new Library(async () => api);
  await library.sync([]); await library.settled();
  expect(library.index(new URLSearchParams()).incomplete).toBe(true);
  expect(library.index(new URLSearchParams()).total).toBe(1);
  const reopened = new Library();
  reopened.restore(library.snapshot());
  expect(reopened.index(new URLSearchParams()).incomplete).toBe(true);
  expect(reopened.index(new URLSearchParams()).total).toBe(1);
});

test('attachments retain a source reference, never their encoded content', () => {
  const rows = extractArtifacts({ id: 'msg_upload', type: 'user', files: [{ data: 'aGVsbG8=', mime: 'image/png', source: {}, name: 'Capture.png' }] }, 'ses_1', '/project');
  expect(rows[0].attachment).toBe(true);
  expect(rows[0].kind).toBe('image');
  expect(JSON.stringify(rows)).not.toContain('aGVsbG8=');
});

test('pagination includes old pages and resolves each side of a moved session', async () => {
  const recent = message([{ type: 'text', text: '[New](report.md)' }], 'msg_new');
  const old = message([{ type: 'text', text: '[Old](report.md)' }], 'msg_old');
  const result = await scanSession({ id: 'ses_1', title: 'Moved', time: { updated: 2 }, location: { directory: '/new' } }, async path => path.includes('cursor=next')
    ? { data: [old], cursor: {} }
    : { data: [recent, { type: 'location-switched', previous: { location: { directory: '/old' } } }], cursor: { next: 'next' } });
  expect(result.artifacts.map(a => a.path)).toEqual(['/new/report.md', '/old/report.md']);
});

test('repeated pagination fails rather than looping or declaring an incomplete index ready', async () => {
  await expect(scanSession({ id: 'ses_1' }, async () => ({ data: [], cursor: { next: 'same' } }))).rejects.toThrow('Pagination');
});

test('images match native quoted paths and CSS references without scanning unrelated paths', () => {
  expect(imageSources(`<img src="/shots/a b.png"><style>x{background:url(/shots/c.webp)}</style><script>let a='/shots/a b.png';let other='/secret.txt'</script>`)).toEqual(['/shots/a b.png', '/shots/c.webp']);
});

test('index is metadata-only, refresh preserves failures, preview reads the current source', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'gallery-test-'));
  try {
    const document = join(dir, 'report.md');
    await writeFile(document, 'First version');
    let source: any = message([render('<h1>Private HTML body</h1>'), { type: 'text', text: `[Report](${document})` }]);
    let failed = false, updated = 1, scans = 0;
    const api = async (path: string) => {
      if (path === '/api/project') return [];
      if (path.startsWith('/api/session?')) return { data: [{ id: 'ses_1', title: 'Session', location: { directory: dir }, time: { updated } }], cursor: {} };
      if (path.includes('/message?')) { scans++; if (failed) throw Error('Offline'); return { data: [source], cursor: {} }; }
      if (path.includes('/message/')) { if (!source) throw Error('Deleted'); return { data: source }; }
      return { data: { id: 'ses_1' } };
    };
    const library = new Library(async () => api);
    await library.sync([]); await library.settled();
    expect(library.list()).toHaveLength(2);
    const persisted = JSON.stringify(library.snapshot());
    expect(persisted).not.toContain('<h1>'); expect(persisted).not.toContain('First version');
    await library.sync([]); await library.settled(); expect(scans).toBe(1);
    expect(JSON.stringify(library.snapshot())).toBe(persisted);
    const restored = new Library(async () => api); restored.restore(JSON.parse(persisted));
    await restored.sync([]); await restored.settled(); expect(scans).toBe(1);
    restored.restore({ version: 1, sessions: [] }); expect(restored.list()).toHaveLength(2);
    failed = true; updated = 2; await library.sync([]); await library.settled();
    expect(library.status.failed).toBe(1); expect(library.list()).toHaveLength(2);
    const file = library.list().find(a => a.path)!;
    await writeFile(document, 'Updated version');
    const preview = await library.preview(file.id);
    const resource = (preview as any).resource;
    expect(Buffer.from(library.resource(resource.key, 0).data, 'base64').toString()).toBe('Updated version');
    expect(() => library.resource(resource.key, 0)).toThrow('expiré');
    await rm(document); await expect(library.preview(file.id)).rejects.toThrow('introuvable');
    source = message([]); await expect(library.preview(file.id)).rejects.toThrow('message source');
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('copy reads the current source, refuses missing files and leaks no index metadata', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'gallery-copy-'));
  try {
    const document = join(dir, 'report.md'), image = join(dir, 'shot.png');
    await writeFile(document, 'First version');
    await writeFile(image, Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    let source: any = message([render('<h1>Private HTML body</h1>'), { type: 'text', text: `[Report](${document}) [Shot](${image})` }]);
    const api = async (path: string) => {
      if (path === '/api/project') return [];
      if (path.startsWith('/api/session?')) return { data: [{ id: 'ses_copy', title: 'Copy session', location: { directory: dir }, time: { updated: 1 } }], cursor: {} };
      if (path.includes('/message?')) return { data: [source], cursor: {} };
      if (path.includes('/message/')) { if (!source) throw Error('Deleted'); return { data: source }; }
      return { data: { id: 'ses_copy' } };
    };
    const library = new Library(async () => api);
    await library.sync([]); await library.settled();
    const page = library.list().find(a => a.kind === 'page')!, file = library.list().find(a => a.path === document)!, shot = library.list().find(a => a.path === image)!;
    expect(await library.copy(page.id)).toEqual({ mode: 'content', text: '<h1>Private HTML body</h1>' });
    expect(await library.copy(file.id)).toEqual({ mode: 'content', text: 'First version' });
    expect(await library.copy(shot.id)).toEqual({ mode: 'path', text: image });
    await writeFile(document, 'Updated version');
    expect(await library.copy(file.id)).toEqual({ mode: 'content', text: 'Updated version' });
    const copied = JSON.stringify([await library.copy(page.id), await library.copy(file.id), await library.copy(shot.id)]);
    for (const secret of ['ses_copy', 'msg_1', 'Copy session', 'createdAt', 'http://']) expect(copied).not.toContain(secret);
    await rm(document); await expect(library.copy(file.id)).rejects.toThrow('introuvable');
    await rm(image); await expect(library.copy(shot.id)).rejects.toThrow('introuvable');
    source = message([]); await expect(library.copy(page.id)).rejects.toThrow('message source');
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('copy of an attachment without a path returns only its name', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'gallery-copy-attachment-'));
  try {
    const upload = { id: 'msg_upload', type: 'user', time: { created: 1 }, files: [{ data: 'aGVsbG8=', mime: 'image/png', name: 'Capture.png' }] };
    const api = async (path: string) => {
      if (path === '/api/project') return [];
      if (path.startsWith('/api/session?')) return { data: [{ id: 'ses_upload', title: 'Upload', location: { directory: dir }, time: { updated: 1 } }], cursor: {} };
      if (path.includes('/message?')) return { data: [upload], cursor: {} };
      if (path.includes('/message/')) return { data: upload };
      return { data: { id: 'ses_upload' } };
    };
    const library = new Library(async () => api);
    await library.sync([]); await library.settled();
    const item = library.list()[0];
    expect(await library.copy(item.id)).toEqual({ mode: 'reference', text: 'Capture.png' });
    expect(JSON.stringify(await library.copy(item.id))).not.toContain('aGVsbG8=');
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('copy refuses text above the host clipboard limit instead of truncating', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'gallery-copy-limit-'));
  try {
    const document = join(dir, 'large.txt');
    await writeFile(document, 'x'.repeat(32_001));
    const api = async (path: string) => {
      if (path === '/api/project') return [];
      if (path.startsWith('/api/session?')) return { data: [{ id: 'ses_large', title: 'Large', location: { directory: dir }, time: { updated: 1 } }], cursor: {} };
      if (path.includes('/message?')) return { data: [message([{ type: 'text', text: `[Large](${document})` }])], cursor: {} };
      if (path.includes('/message/')) return { data: message([{ type: 'text', text: `[Large](${document})` }]) };
      return { data: { id: 'ses_large' } };
    };
    const library = new Library(async () => api);
    await library.sync([]); await library.settled();
    // The service keeps the locale key intact; the panel interpolates the count and translates it.
    await expect(library.copy(library.list()[0].id)).rejects.toThrow(CLIPBOARD_OVERSIZE);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('copy refuses text that is not UTF-8 instead of replacing bytes', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'gallery-copy-utf8-'));
  try {
    const document = join(dir, 'binary.txt');
    await writeFile(document, Buffer.from([0xff, 0xfe, 0x00]));
    const api = async (path: string) => {
      if (path === '/api/project') return [];
      if (path.startsWith('/api/session?')) return { data: [{ id: 'ses_binary', title: 'Binary', location: { directory: dir }, time: { updated: 1 } }], cursor: {} };
      if (path.includes('/message?')) return { data: [message([{ type: 'text', text: `[Binary](${document})` }])], cursor: {} };
      if (path.includes('/message/')) return { data: message([{ type: 'text', text: `[Binary](${document})` }]) };
      return { data: { id: 'ses_binary' } };
    };
    const library = new Library(async () => api);
    await library.sync([]); await library.settled();
    await expect(library.copy(library.list()[0].id)).rejects.toThrow('UTF-8');
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('scoped index separates managed Chats from unknown sources and replaces pages', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'gallery-scopes-'));
  try {
    const infos = [
      { id: 'ses_project', title: 'Project', location: { directory: '/work/one' }, time: { updated: 1 } },
      { id: 'ses_chat', title: 'Chat', location: { directory: '/canonical/chats/day/thread' }, time: { updated: 1 } },
      { id: 'ses_unknown', title: 'Unknown', location: { directory: null }, time: { updated: 1 } },
      { id: 'ses_neighbor', title: 'Neighbor', location: { directory: '/canonical/chats-other/thread' }, time: { updated: 1 } },
    ];
    const api = async (path: string) => path === '/api/project' ? [] : path.startsWith('/api/session?') ? { data: infos, cursor: {} }
      : path.includes('/message?') ? { data: [message(Array.from({ length: path.includes('ses_project') ? 30 : 1 }, (_, i) => ({ ...render(`<h1>Artifact ${i}</h1>`), id: `call-${i}` })))], cursor: {} } : {};
    const library = new Library(async () => api, async () => ['/configured/chats', '/canonical/chats']);
    await library.sync([{ id: 'p1', name: 'One', directory: '/work/one' }], undefined, 'http://127.0.0.1:1234'); await library.settled();
    const params = new URLSearchParams({ scope: 'all', project: 'chats', session: 'ses_project', size: '12' });
    const chats = library.index(params);
    expect(chats.total).toBe(1); expect(chats.artifacts?.[0].sessionId).toBe('ses_chat');
    expect(chats.context.space.id).toBe('p1');
    params.set('project', 'projects');
    const first = library.index(params);
    expect(first.total).toBe(30); expect(first.artifacts).toHaveLength(12);
    params.set('page', '2'); const second = library.index(params);
    expect(second.artifacts).toHaveLength(12);
    expect(second.artifacts?.some(row => first.artifacts?.some(previous => previous.id === row.id))).toBe(false);
    params.set('version', second.version);
    expect(library.index(params).artifacts).toBeUndefined();
    params.set('scope', 'session'); params.set('session', 'ses_empty');
    expect(library.index(params).total).toBe(0);
    params.set('scope', 'all'); params.set('project', 'all');
    expect(library.index(params).total).toBe(33);
    params.set('scope', 'space'); params.set('session', 'ses_unknown');
    expect(library.index(params).total).toBe(0);
    params.set('size', '100000'); expect(() => library.index(params)).toThrow('Filtres');
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('latest index resolves one row per file path and exact page title within the chosen scope', () => {
  const library = new Library(async () => async () => ({}));
  library.projects = [{ id: 'p1', name: 'One', directory: '/one' }, { id: 'p2', name: 'Two', directory: '/two' }];
  const artifact = (id: string, sessionId: string, directory: string, data: any) => ({ id, sessionId, messageId: 'msg', partId: 'part', position: 0, format: 'MD', directory, ...data });
  const add = (sessionId: string, directory: string, artifacts: any[]) => library.sessions.set(sessionId, { id: sessionId, title: sessionId, directory, projectId: null, updated: 1, artifacts });
  add('ses_a', '/one', [
    artifact('file-a', 'ses_a', '/one', { title: 'Report', kind: 'document', origin: 'Lien du message', path: '/one/report.md', createdAt: 1 }),
    artifact('page-a', 'ses_a', '/one', { title: 'Shared', kind: 'page', origin: 'render.page', createdAt: 2 }),
    artifact('shot-a', 'ses_a', '/one', { title: 'Shot', kind: 'image', origin: 'Pièce jointe', attachment: true, createdAt: 3 }),
  ]);
  add('ses_b', '/one', [
    artifact('file-b', 'ses_b', '/one', { title: 'Report', kind: 'document', origin: 'Lien du message', path: '/one/report.md', createdAt: 10 }),
    artifact('page-b', 'ses_b', '/one', { title: 'Shared  ', kind: 'page', origin: 'render.page', createdAt: 25 }),
    artifact('shot-b', 'ses_b', '/one', { title: 'Shot', kind: 'image', origin: 'Pièce jointe', attachment: true, createdAt: 12 }),
  ]);
  add('ses_c', '/two', [
    artifact('file-c', 'ses_c', '/two', { title: 'Report', kind: 'document', origin: 'Lien du message', path: '/one/report.md', createdAt: 20 }),
    artifact('page-c', 'ses_c', '/two', { title: 'Shared', kind: 'page', origin: 'render.page', createdAt: 21 }),
    artifact('shot-c', 'ses_c', '/two', { title: 'Shot', kind: 'image', origin: 'Pièce jointe', attachment: true, createdAt: 22 }),
  ]);
  const index = (params: Record<string, string>) => library.index(new URLSearchParams({ scope: 'all', project: 'all', type: 'all', q: '', page: '1', size: '12', latest: '1', ...params }));
  expect(index({ scope: 'session', session: 'ses_a' }).artifacts?.map(row => row.id)).toEqual(['shot-a', 'page-a', 'file-a']);
  expect(index({ scope: 'space', session: 'ses_a' }).artifacts?.map(row => row.id)).toEqual(['page-b', 'shot-b', 'file-b', 'shot-a']);
  expect(index({}).artifacts?.map(row => row.id)).toEqual(['page-b', 'shot-c', 'file-c', 'shot-b', 'shot-a']);
  expect(index({ type: 'page' }).artifacts?.map(row => row.id)).toEqual(['page-b']);
  expect(index({ q: 'Shared' }).artifacts?.map(row => row.id)).toEqual(['page-b']);
  expect(index({ latest: '0' }).total).toBe(9);
  expect(() => index({ latest: '2' })).toThrow('Filtres');
});

test('Chats roots come from the local host, including canonical aliases, without remote redirects', async () => {
  const server = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch(req) {
    expect(new URL(req.url).pathname).toBe('/api/fs/home');
    return Response.json({ home: '/home/user', chatsRoot: '/custom/chats/', canonicalChatsRoot: '/disk/chats', canonicalLegacyChatsRoot: '/disk/legacy' });
  } });
  try {
    expect(await readChatRoots(server.url.origin)).toEqual(['/custom/chats', '/home/user/.config/openchamber/chats', '/disk/chats', '/disk/legacy']);
    await expect(readChatRoots('https://example.org')).rejects.toThrow('locale');
    await expect(readChatRoots(server.url.origin + '/another-route')).rejects.toThrow('locale');
  } finally { server.stop(true); }
});

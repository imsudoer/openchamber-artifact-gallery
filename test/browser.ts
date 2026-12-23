// Run after build with PLAYWRIGHT_PATH and CHROMIUM_PATH pointing to existing installations.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { guestFramePolicy } from '@openchamber/sdk';
import { Library } from '../src/library';
import { ICON_BYTES } from '../src/project-icon';
import { cachePrefix, manifestKey, validateSnapshot } from '../src/cache';

const { chromium } = await import(process.env.PLAYWRIGHT_PATH!);
const contrastRatio = (a: string, b: string) => {
  const lum = (rgb: string) => { const [r, g, bl] = (rgb.match(/\d+/g) ?? []).map(Number).map(value => { const c = value / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05);
};
const root = join(import.meta.dir, '..');
const output = process.env.GALLERY_TEST_OUTPUT!;
assert(output, 'GALLERY_TEST_OUTPUT required'); await mkdir(output, { recursive: true });
const downloads = join(output, 'downloads'); await mkdir(downloads, { recursive: true });
const items = [
  { id: 'a'.repeat(64), title: 'Carte des services', kind: 'page', format: 'HTML', projectId: 'p1', projectName: 'Atelier', sessionTitle: 'Dessiner le réseau', sessionId: 'ses_demo', messageId: 'msg_page', directory: '/fixture', createdAt: 1, origin: 'render.page' },
  { id: 'b'.repeat(64), title: 'Budget.csv', kind: 'table', format: 'CSV', projectId: 'p2', projectName: 'Maison', sessionTitle: 'Préparer le budget prévisionnel des services de la maison', sessionId: 'ses_demo2', messageId: 'msg_budget', directory: '/fixture2', path: '/fixture2/budget.csv', createdAt: 2, origin: 'Lien du message' },
  { id: 'c'.repeat(64), title: 'Capture absente', kind: 'image', format: 'PNG', projectId: 'p1', projectName: 'Atelier', sessionTitle: 'Dessiner le réseau', sessionId: 'ses_demo', messageId: 'msg_missing', directory: '/fixture', path: '/fixture/missing.png', createdAt: 3, origin: 'Capture navigateur' },
  { id: 'd'.repeat(64), title: 'Plan du voyage', kind: 'page', format: 'HTML', projectId: 'chats', projectName: 'Chats', sessionTitle: 'Voyage', sessionId: 'ses_chat', messageId: 'msg_chat', directory: '/chats/day/thread', createdAt: 4, origin: 'render.page' },
  { id: 'e'.repeat(64), title: 'Autre carte', kind: 'page', format: 'HTML', projectId: 'p1', projectName: 'Atelier', sessionTitle: 'Autre session', sessionId: 'ses_other', messageId: 'msg_other', directory: '/fixture', createdAt: 5, origin: 'render.page' },
  { id: 'f'.repeat(64), title: 'Rapport_' + 'x'.repeat(120), kind: 'document', format: 'MD', projectId: 'p1', projectName: 'Atelier', sessionTitle: 'Dessiner le réseau', sessionId: 'ses_demo', messageId: 'msg_long', directory: '/fixture', path: '/fixture/long.md', createdAt: 6, origin: 'Lien du message' },
];
const projects = [{ id: 'p1', name: 'Atelier', directory: '/fixture' }, { id: 'p2', name: 'Maison', directory: '/fixture2' }];
const paddingPage = { id: 'p'.repeat(64), title: 'Full width', kind: 'page', format: 'HTML', projectId: 'p1', projectName: 'Studio', sessionTitle: 'Padding', sessionId: 'ses_pad', messageId: 'msg_pad', directory: '/pad', createdAt: 1, origin: 'render.page' };
const paddingImage = { id: 'i'.repeat(64), title: 'Wide image', kind: 'image', format: 'PNG', projectId: 'p1', projectName: 'Studio', sessionTitle: 'Padding', sessionId: 'ses_pad', messageId: 'msg_img', directory: '/pad', createdAt: 2, origin: 'Capture navigateur', path: '/pad/wide.png' };
const paddingItems = [paddingPage, paddingImage];
const paddingHtml = '<style>html,body{margin:0}main{width:100%;background:#eee}.wide{width:100%;height:40px;background:#333}.tall{height:1200px;background:linear-gradient(#fff,#ccc)}</style><main><div class="wide"></div><div class="tall">Scrollable content</div></main>';
const paddingImageBytes = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="#7d8fa8"/></svg>');
const paddingIndex = { version: 'pad-v1', unchanged: false, page: 1, pages: 1, total: 2, context: { space: { id: 'p1', name: 'Studio', kind: 'project' }, sessionCount: 2, spaceCount: 2, total: 2, projectsCount: 2 }, status: { running: false, done: 0, total: 0, failed: 0, refreshedAt: 1 }, warning: null, artifacts: paddingItems, spaces: [{ id: 'p1', name: 'Studio', kind: 'project', count: 2 }] };
const viewerItems: any[] = [
  ...items,
  { id: 'g'.repeat(64), title: 'Carte des services', kind: 'page', format: 'HTML', projectId: 'p1', projectName: 'Atelier', sessionTitle: 'Nouvelle carte', sessionId: 'ses_new', messageId: 'msg_new_page', directory: '/fixture', createdAt: 10, origin: 'render.page' },
  { id: 'h'.repeat(64), title: 'Budget.csv', kind: 'table', format: 'CSV', projectId: 'p2', projectName: 'Maison', sessionTitle: 'Budget suivant', sessionId: 'ses_budget2', messageId: 'msg_budget2', directory: '/fixture2', path: '/fixture2/budget.csv', createdAt: 11, origin: 'Lien du message' },
  { id: '1'.repeat(64), title: 'Capture absente', kind: 'image', format: 'PNG', projectId: 'p1', projectName: 'Atelier', sessionTitle: 'Dessiner le réseau', sessionId: 'ses_demo', messageId: 'msg_missing2', directory: '/fixture', path: '/fixture/missing.png', createdAt: 12, origin: 'Capture navigateur' },
  { id: 'j'.repeat(64), title: 'Carte  des services', kind: 'page', format: 'HTML', projectId: 'p1', projectName: 'Atelier', sessionTitle: 'Carte affinée', sessionId: 'ses_refined', messageId: 'msg_refined', directory: '/fixture', createdAt: 13, origin: 'render.page' },
  { id: 'k'.repeat(64), title: 'Capture absente', kind: 'image', format: 'PNG', projectId: 'p1', projectName: 'Atelier', sessionTitle: 'Dessiner le réseau', sessionId: 'ses_demo', messageId: 'msg_upload', directory: '/fixture', createdAt: 14, origin: 'Pièce jointe', attachment: true },
];
const makeLibrary = (rows: any[]) => {
  const result = new Library(async () => async path => path === '/api/project' ? [] : { data: [], cursor: {} }, async () => ['/chats']);
  for (const item of rows) {
    const session = result.sessions.get(item.sessionId) ?? { id: item.sessionId, title: item.sessionTitle, directory: item.directory, projectId: null, updated: 1, artifacts: [] };
    session.artifacts.push({ ...item, position: 0, partId: 'fixture' } as any); result.sessions.set(item.sessionId, session);
  }
  return result;
};
const library = makeLibrary(items);
await library.sync(projects, undefined, 'http://127.0.0.1:1234'); await library.settled();
const viewerLibrary = makeLibrary(viewerItems);
await viewerLibrary.sync(projects, undefined, 'http://127.0.0.1:1234'); await viewerLibrary.settled();
const pageHtml = (version = 1) => `<h1>Réseau local</h1><div class="oc-box"><p>Accès → Services → ${version >= 3 ? 'Archivage' : 'Stockage'}</p><div class="oc-bar" style="--value:65%"></div></div><input id="note" value="Brouillon local"><button id="stale">Ancienne réponse</button><span id="version">v${version}</span>${'<div class="filler">Ligne de lecture pour le défilement.</div>'.repeat(60)}<script>document.body.dataset.answer=String(openchamber.answer.choice);document.getElementById('stale').onclick=async()=>{try{await openchamber.submit({choice:'b'},'b')}catch{document.getElementById('stale').textContent='Demande fermée'}};try{parent.document.body.dataset.leak='yes'}catch{document.body.dataset.isolated='yes'}</script>`;
const html = pageHtml(1);
const shell = `<!doctype html><style>html,body{margin:0;height:100%;background:#171717}iframe{display:block;width:100%;height:100%;border:0}</style><iframe id="guest" src="/panel/index.html" sandbox="allow-scripts"></iframe><script>
const frame=document.getElementById('guest');window.calls=[];window.payloads=[];window.storage={};const qs=new URLSearchParams(location.search);window.surface=qs.get('surface')||window.surface||'page';if(qs.get('pin'))window.storage['pin:'+qs.get('pin')]={pinId:qs.get('pin'),artifactId:qs.get('artifact'),createdAt:Number(qs.get('created')||Date.now())};window.copyOversize=false;window.clipboardFault=false;window.sourceVersion=1;window.previewMissing=false;window.hiddenId=null;window.previewDelay=0;Object.defineProperty(window,'preferences',{get(){return window.storage.preferences??null},set(v){window.storage.preferences=v}});window.activeSession={id:'ses_demo',title:'Fixture',busy:false};window.activeDirectory='/fixture';
window.switchSession=function(id,directory){window.activeSession=id?{id,title:id,busy:false}:null;window.activeDirectory=directory;frame.contentWindow.postMessage({channel:'openchamber.sdk',v:1,type:'directory',payload:{directory}},'*');frame.contentWindow.postMessage({channel:'openchamber.sdk',v:1,type:'session',payload:{session:window.activeSession}},'*')};
window.theme=function(light=false){const bg=light?'#fafafa':'#171717',fg=light?'#222222':'#dedede';return {mode:light?'light':'dark',tokens:{background:bg,elevated:light?'#eeeeee':'#242424',foreground:fg,elevatedForeground:fg,muted:light?'#666666':'#aaaaaa',mutedSurface:bg,subtle:bg,border:light?'#dddddd':'#444444',hover:light?'#dddddd':'#333333',active:'#555555',selection:light?'#e2e4ee':'#333345',selectionForeground:fg,focus:'#91a1ff',primary:'#91a1ff',primaryForeground:bg,primaryText:'#91a1ff',success:'#70d58b',warning:'#edca72',error:'#dd7777',info:'#91a1ff',successText:'#70d58b',warningText:'#edca72',errorText:'#dd7777',infoText:'#91a1ff',font:'"Geist Sans", sans-serif',mono:'monospace',radius:'9px'}}};
window.locale='fr';window.ready=function(light=false,overrides={}){frame.contentWindow.postMessage({channel:'openchamber.sdk',v:1,type:'ready',payload:{theme:{...theme(light),tokens:{...theme(light).tokens,...overrides}},locale:window.locale,directory:window.activeDirectory,session:window.activeSession,surface:window.surface??'page',connection:{connected:false,account:null},settings:{},item:null}},'*')};
window.addEventListener('message',e=>{const m=e.data;if(e.source!==frame.contentWindow||m.channel!=='openchamber.sdk'||m.type!=='storage')return;const fail=window.storageFault==='preferences'?m.payload.key==='preferences':window.storageFault==='cache'&&m.payload.key!=='preferences';if(!fail)return;e.stopImmediatePropagation();window.payloads.push({type:m.type,payload:m.payload,failed:true});frame.contentWindow.postMessage({channel:'openchamber.sdk',v:1,type:'result',id:m.id,ok:false,error:'Fixture storage failure'},'*')},true);
window.addEventListener('message',async e=>{if(e.source!==frame.contentWindow)return;const m=e.data;if(m.channel!=='openchamber.sdk')return;if(m.type==='hello'){ready();return}window.calls.push(m.type);window.payloads.push({type:m.type,payload:m.payload,target:window.activeSession?.id});let payload={};if(m.type==='workspace-read')payload={kind:'projects',state:'ready',projects:${JSON.stringify(projects)}};else if(m.type==='storage'){const {op,key,value}=m.payload;if(op==='set')window.storage[key]=value;if(op==='delete')delete window.storage[key];payload=op==='get'?{storage:true,op,found:key in window.storage,...(key in window.storage?{value:window.storage[key]}:{})}:op==='keys'?{storage:true,op,keys:Object.keys(window.storage)}:{storage:true,op}}else if(m.type==='service-request'){const r=await fetch(qs.get('padding')?'/padding-service':'/fixture-service',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...m.payload,flags:{copyOversize:window.copyOversize,viewer:window.viewerMode,sourceVersion:window.sourceVersion,previewMissing:window.previewMissing,hiddenId:window.hiddenId,previewDelay:window.previewDelay}})});payload=await r.json()}if(m.type==='clipboard-write'&&window.clipboardFault){frame.contentWindow.postMessage({channel:'openchamber.sdk',v:1,type:'result',id:m.id,ok:false,error:'Clipboard denied'},'*');return}frame.contentWindow.postMessage({channel:'openchamber.sdk',v:1,type:'result',id:m.id,ok:true,payload},'*')});</script>`;
const iconModule = await Bun.build({ entrypoints: [join(root, 'src/project-icons.ts')], target: 'browser' });
assert(iconModule.success);
const server = Bun.serve({ hostname: '127.0.0.1', port: 0, async fetch(req) {
  const url = new URL(req.url);
  if (url.pathname === '/') return new Response(shell, { headers: { 'content-type': 'text/html' } });
  if (url.pathname === '/fixture-project-icons.js') return new Response(iconModule.outputs[0], { headers: { 'content-type': 'text/javascript', 'access-control-allow-origin': 'null' } });
  if (url.pathname === '/padding-service') {
    const request = await req.json(), path = new URL(request.path, url.origin);
    let status = 200, body: any;
    if (path.pathname === '/index') body = paddingIndex;
    else if (path.pathname === '/item') body = paddingItems.find(item => item.id === path.searchParams.get('id'));
    else if (path.pathname === '/preview') body = path.searchParams.get('id') === paddingPage.id
      ? { kind: 'page', html: paddingHtml, answer: null, images: [], missing: [] }
      : { kind: 'image', format: 'PNG', resource: { key: 'pad-image', mime: 'image/svg+xml', size: paddingImageBytes.length }, missing: [] };
    else if (path.pathname === '/resource') body = { data: paddingImageBytes.toString('base64'), next: paddingImageBytes.length, done: true };
    else if (path.pathname === '/sync') body = { ok: true };
    else if (path.pathname === '/cache-lock') body = { acquired: true };
    else if (path.pathname === '/cache') body = request.method === 'POST' ? { ok: true } : { running: false, snapshot: { version: 1, sessions: [] } };
    else if (path.pathname === '/project-icon') body = null;
    else { status = 404; body = { error: 'Requête inconnue.' }; }
    return Response.json({ status, body: JSON.stringify(body) });
  }
  if (url.pathname === '/fixture-service') {
    const request = await req.json(), path = new URL(request.path, url.origin); let status = 200, body: any;
    const target = request.flags?.viewer ? viewerLibrary : library;
    const hidden = request.flags?.hiddenId;
    if (request.flags?.previewDelay) await Bun.sleep(request.flags.previewDelay);
    if (path.pathname === '/index') {
      body = target.index(path.searchParams);
      if (hidden) body = { ...body, ...(body.artifacts ? { artifacts: body.artifacts.filter((row: any) => row.id !== hidden) } : {}) };
    }
    else if (path.pathname === '/item') { if (hidden && path.searchParams.get('id') === hidden) { status = 404; body = { error: 'Référence introuvable.' }; } else body = target.item(path.searchParams.get('id')!); }
    else if (path.pathname === '/sync') body = { ok: true };
    else if (path.pathname === '/project-icon') body = path.searchParams.get('id') === 'p1' ? { mime: 'image/svg+xml', data: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="teal"/></svg>').toString('base64') } : null;
    else if (path.pathname === '/cache-lock') body = { acquired: true };
    else if (path.pathname === '/cache') body = request.method === 'POST' ? { ok: true } : { running: false, snapshot: target.snapshot() };
    else if (path.pathname === '/resource') { const text = 'Service,Mensuel\nCalcul,18\n' + 'Ligne de lecture pour le défilement.\n'.repeat(200); body = { data: Buffer.from(text).toString('base64'), next: text.length, done: true }; }
    else if (path.pathname === '/copy') {
      const id = path.searchParams.get('id');
      if (request.flags?.copyOversize) body = { mode: 'content', text: 'x'.repeat(32_001) };
      else if (request.flags?.viewer) {
        let item: any = null; try { item = viewerLibrary.item(id!); } catch {}
        if (item?.kind === 'page') body = { mode: 'content', text: html };
        else if (item?.kind === 'table') body = { mode: 'content', text: 'Service,Mensuel\nCalcul,18' };
        else if (item?.attachment) body = { mode: 'reference', text: item.title };
        else { status = 404; body = { error: 'Fichier source introuvable.' }; }
      }
      else if ([items[0].id, items[3].id, items[4].id].includes(id!)) body = { mode: 'content', text: html };
      else if (id === items[1].id) body = { mode: 'content', text: 'Service,Mensuel\nCalcul,18' };
      else { status = 404; body = { error: 'Fichier source introuvable.' }; }
    }
    else if (path.pathname === '/download') {
      const id = path.searchParams.get('id'), item = items.find(row => row.id === id);
      if (item && [items[0].id, items[3].id, items[4].id].includes(item.id)) {
        const name = `${item.title}.html`; await writeFile(join(downloads, name), html); body = { name };
      } else if (item && item.id === items[1].id) { await writeFile(join(downloads, 'budget.csv'), 'Service,Mensuel\nCalcul,18'); body = { name: 'budget.csv' }; }
      else { status = 404; body = { error: 'Fichier source introuvable.' }; }
    }
    else if (request.flags?.viewer) {
      let item: any = null; try { item = viewerLibrary.item(path.searchParams.get('id')!); } catch {}
      if (request.flags?.previewMissing) { status = 404; body = { error: 'Fichier source introuvable.' }; }
      else if (item?.kind === 'page') body = { kind: 'page', html: pageHtml(request.flags?.sourceVersion ?? 1), answer: { choice: 'a' }, images: [], missing: [] };
      else if (item?.kind === 'table' || item?.kind === 'document') body = { kind: item.kind, resource: { key: 'fixture', size: 25, mime: 'text/plain' }, missing: [] };
      else { status = 404; body = { error: 'Fichier source introuvable.' }; }
    }
    else if ([items[0].id, items[3].id, items[4].id].includes(path.searchParams.get('id')!)) body = { kind: 'page', html, answer: { choice: 'a' }, images: [], missing: [] };
    else if (path.searchParams.get('id') === items[1].id) body = { kind: 'table', resource: { key: 'fixture', size: 25, mime: 'text/plain' }, missing: [] };
    else { status = 404; body = { error: 'Fichier source introuvable.' }; }
    return Response.json({ status, body: JSON.stringify(body) });
  }
  if (!/^\/(panel\/(index\.html|main\.js|styles\.css)|assets\/geist-(400|500|600)\.woff2)$/.test(url.pathname)) return new Response('Not found', { status: 404 });
  return new Response(Bun.file(join(root, url.pathname)), { headers: { 'content-security-policy': guestFramePolicy(url.origin + '/panel/'), 'access-control-allow-origin': 'null' } });
} });
// After setViewportSize resizes the headless window, clicks in the bottom ~80 px of an out-of-process
// sandboxed iframe reach the host <iframe> element instead; keeping the panel in-process avoids that.
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, headless: true, args: ['--disable-features=MacAppCodeSignClone,IsolateSandboxedIframes'] });
try {
  const page = await browser.newPage({ viewport: { width: 1180, height: 800 } }); const errors: string[] = [];
  await page.addInitScript(() => {
    const revoke = URL.revokeObjectURL;
    (window as any).iconRevocations = [];
    URL.revokeObjectURL = url => {
      (window as any).iconRevocations.push({ url, connected: [...document.querySelectorAll('img')].filter(image => image.isConnected && image.src === url).length });
      revoke.call(URL, url);
    };
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  page.on('pageerror', (error: Error) => errors.push(error.message));
  await page.goto(server.url.href);
  const guest = page.frameLocator('#guest');
  await guest.getByRole('button', { name: 'Ouvrir Carte des services', exact: true }).waitFor();
  const frame = page.frames().find((frame: any) => frame.url().includes('/panel/'))!;
  const cards = async (count: number) => { await frame.waitForFunction((n: number) => document.querySelectorAll('.artifact').length === n, count); };
  await cards(3);
  // The compact pinned preview is a panel-only surface; the full page never grows that section.
  assert.equal(await guest.locator('.mini').count(), 0);
  await guest.locator('.explorer .space-icon img').waitFor();
  assert.equal(await guest.getByRole('button', { name: 'Explorer Maison', exact: true }).locator('.space-icon').innerText(), 'M');
  const iconCalls = () => page.evaluate(() => (window as any).payloads.filter((p: any) => p.type === 'service-request' && p.payload.path.startsWith('/project-icon?')).map((p: any) => p.payload.path));
  assert.equal((await iconCalls()).length, 2);
  assert.equal(await guest.locator('.project-menu .space-icon img').count(), 0);
  assert.equal(await guest.locator('.space-icon img').first().getAttribute('alt'), '');
  assert((await guest.locator('.space-icon img').first().getAttribute('src'))!.startsWith('blob:'));
  await page.screenshot({ path: join(output, 'gallery-project-icons-dark.png') });
  const typography = await guest.locator('.artifact-title').first().evaluate(async node => {
    await document.fonts.ready;
    return { root: getComputedStyle(document.documentElement).fontSize, title: getComputedStyle(node).fontSize, loaded: [...document.fonts].some(font => font.family.replace(/['"]/g, '') === 'Geist Sans' && font.status === 'loaded') };
  });
  assert.deepEqual(typography, { root: '16px', title: '13.5px', loaded: true });
  await page.evaluate(() => (window as any).ready(false, { radius: '2px', font: 'Georgia, serif' }));
  await frame.waitForFunction(() => getComputedStyle(document.querySelector('.thumbnail')!).borderRadius === '2px');
  assert.equal(await guest.locator('.artifact-title').first().evaluate(node => getComputedStyle(node).fontFamily), 'Georgia, serif');
  await page.evaluate(() => (window as any).ready());
  await guest.getByRole('button', { name: 'Tout', exact: true }).click(); await cards(6);
  await page.setViewportSize({ width: 800, height: 800 });
  await guest.getByRole('button', { name: 'Explorer', exact: true }).click();
  await guest.locator('.project-menu .space-icon img').waitFor();
  assert.equal(await guest.locator('.explorer .space-icon img, .project-menu .space-icon img').count(), 2);
  assert.equal(await guest.locator('.project-menu .space-icon img').getAttribute('src'), await guest.locator('.explorer .space-icon img').getAttribute('src'));
  assert.equal((await iconCalls()).length, 2);
  await page.keyboard.press('Escape');
  await frame.waitForFunction(() => !document.querySelector('.project-menu')!.matches(':popover-open') && !document.querySelector('.project-menu .space-icon img'));
  assert.equal(await guest.locator('.project-menu .space-icon img').count(), 0);
  assert.equal((await iconCalls()).length, 2);
  assert.deepEqual(await frame.evaluate(() => (window as any).iconRevocations), []);
  await guest.getByRole('button', { name: 'Explorer', exact: true }).click();
  await guest.locator('.project-menu .space-icon img').waitFor();
  assert.equal((await iconCalls()).length, 2);
  await guest.getByRole('button', { name: 'Explorer Tout', exact: true }).click();
  await frame.waitForFunction(() => !document.querySelector('.project-menu .space-icon img'));
  await page.setViewportSize({ width: 1180, height: 800 });
  await guest.getByRole('button', { name: 'Projet', exact: true }).click(); await cards(4);
  await page.evaluate(() => (window as any).switchSession('ses_demo2', '/fixture2')); await cards(1);
  assert.equal(await guest.getByRole('button', { name: 'Projet', exact: true }).getAttribute('aria-pressed'), 'true');
  await page.evaluate(() => (window as any).switchSession('ses_chat', '/chats/day/thread')); await cards(1);
  assert.equal(await guest.getByRole('group', { name: 'Portée de la galerie' }).getByRole('button', { name: 'Chats', exact: true }).getAttribute('aria-pressed'), 'true');
  await guest.getByRole('button', { name: 'Tout', exact: true }).click(); await cards(6);
  await guest.getByRole('button', { name: 'Explorer Tous les projets', exact: true }).click(); await cards(5);
  await guest.getByRole('button', { name: 'Explorer Chats', exact: true }).click(); await cards(1);
  await page.evaluate(() => (window as any).switchSession('ses_demo', '/fixture'));
  await guest.getByText('Ajout au brouillon · ses_demo', { exact: true }).waitFor();
  await guest.getByRole('button', { name: 'Ajouter Plan du voyage au message', exact: true }).click();
  await page.waitForFunction(() => (window as any).calls.includes('attach'));
  const attached = await page.evaluate(() => (window as any).payloads.find((p: any) => p.type === 'attach'));
  assert.equal(attached.target, 'ses_demo'); assert.equal(attached.payload.data.sessionId, 'ses_chat'); assert(!attached.payload.text.includes('<h1>'));
  assert.equal(attached.payload.id, 'Plan du voyage'); assert.equal(attached.payload.title, 'Chats');
  assert(!/^A-/.test(attached.payload.id)); assert.equal(attached.payload.data.artifactId, items[3].id);
  await guest.getByRole('button', { name: 'Session', exact: true }).click(); await cards(3);
  await page.evaluate(() => (window as any).switchSession('ses_empty', '/chats/day/empty')); await cards(0);
  await guest.getByRole('heading', { name: 'Aucun artefact dans cette session', exact: true }).waitFor();
  await page.evaluate(() => (window as any).switchSession('ses_demo', '/fixture')); await cards(3);
  await guest.getByRole('button', { name: 'Ouvrir Carte des services', exact: true }).click();
  const inner = guest.frameLocator('.page-frame');
  await inner.getByRole('heading', { name: 'Réseau local' }).waitFor();
  assert.equal(await inner.locator('body').getAttribute('data-answer'), 'a');
  assert.equal(await inner.locator('body').getAttribute('data-isolated'), 'yes');
  await inner.getByRole('button', { name: 'Ancienne réponse' }).click();
  await inner.getByRole('button', { name: 'Demande fermée' }).waitFor();
  assert.equal(await guest.locator('.explorer .space-icon img, .project-menu .space-icon img').count(), 1);
  await page.evaluate(() => (window as any).ready(true));
  await frame.waitForFunction(() => document.querySelector('.explorer .space-icon img') !== null);
  await page.waitForFunction(() => (window as any).payloads.filter((p: any) => p.type === 'service-request' && p.payload.path.startsWith('/project-icon?') && p.payload.path.includes('theme=light')).length === 2);
  assert.deepEqual(await frame.evaluate(() => (window as any).iconRevocations.map((event: any) => event.connected)), [0]);
  assert.equal(await inner.locator('html').evaluate(node => getComputedStyle(node).color), 'rgb(34, 34, 34)');
  await guest.getByRole('button', { name: 'Fermer', exact: true }).click();
  await guest.getByRole('button', { name: 'Tout', exact: true }).click(); await cards(6);
  await guest.getByRole('searchbox').fill(items[1].sessionTitle);
  await guest.getByRole('button', { name: 'Filtrer par type' }).click(); await guest.getByRole('option', { name: 'Tableaux', exact: true }).click();
  await cards(1);
  await guest.getByRole('button', { name: 'Ouvrir Budget.csv', exact: true }).click(); await guest.locator('pre').filter({ hasText: 'Calcul,18' }).waitFor();
  await guest.getByRole('button', { name: 'Fermer', exact: true }).click();
  await guest.getByRole('button', { name: 'Filtrer par type' }).click(); await guest.getByRole('option', { name: 'Tous les types', exact: true }).click();
  await guest.getByRole('searchbox').fill('');
  await guest.getByRole('button', { name: 'Explorer Atelier', exact: true }).click(); await cards(4);
  await guest.getByRole('searchbox').fill('zzzz'); await guest.getByRole('heading', { name: 'Aucun artefact ne correspond' }).waitFor();
  await guest.getByRole('button', { name: 'Effacer les filtres' }).click();
  await guest.getByRole('button', { name: 'Ouvrir Capture absente', exact: true }).click(); await guest.getByText('La source a été supprimée ou déplacée.', { exact: true }).waitFor();
  await guest.getByRole('button', { name: 'Fermer', exact: true }).click();
  await guest.getByRole('button', { name: 'Réglages de la galerie' }).click();
  await guest.getByRole('button', { name: 'Aperçus', exact: true }).click(); await guest.getByRole('option', { name: 'À l’ouverture uniquement', exact: true }).click();
  await guest.getByRole('button', { name: 'Cartes par page', exact: true }).click(); await guest.getByRole('option', { name: '24 cartes', exact: true }).click();
  await guest.getByRole('checkbox', { name: 'Actualisation automatique' }).uncheck();
  assert.equal(await guest.locator('.explorer .space-icon img, .project-menu .space-icon img').count(), 1);
  await guest.getByRole('checkbox', { name: 'Icônes des projets' }).uncheck();
  assert.equal(await guest.locator('.space-icon img').count(), 0);
  assert.deepEqual(await frame.evaluate(() => (window as any).iconRevocations.map((event: any) => event.connected)), [0, 0]);
  const disabledIconCalls = (await iconCalls()).length;
  await page.evaluate(() => (window as any).ready(false));
  assert.equal((await iconCalls()).length, disabledIconCalls);
  await guest.getByRole('button', { name: 'Fermer', exact: true }).click();
  await page.waitForFunction(() => (window as any).preferences?.pageSize === 24 && (window as any).preferences?.automatic === false);
  await page.setViewportSize({ width: 800, height: 800 });
  await guest.getByRole('button', { name: 'Explorer', exact: true }).click();
  await frame.waitForFunction(() => document.querySelector('.project-menu')!.matches(':popover-open'));
  assert.equal(await guest.locator('.project-menu .space-icon img').count(), 0);
  assert.equal(await guest.locator('.project-menu .space-icon').filter({ hasText: 'A' }).first().innerText(), 'A');
  assert.equal((await iconCalls()).length, disabledIconCalls);
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 1180, height: 800 });
  assert.equal(await guest.locator('.thumbnail-frame').count(), 0);
  await page.locator('#guest').evaluate((node: HTMLIFrameElement) => { node.src = node.src; });
  await guest.getByRole('button', { name: 'Ouvrir Carte des services', exact: true }).waitFor();
  await guest.getByRole('button', { name: 'Réglages de la galerie' }).click();
  assert.equal(await guest.getByRole('button', { name: 'Aperçus', exact: true }).innerText(), 'À l’ouverture uniquement');
  assert.equal(await guest.getByRole('checkbox', { name: 'Actualisation automatique' }).isChecked(), false);
  assert.equal(await guest.getByRole('checkbox', { name: 'Icônes des projets' }).isChecked(), false);
  assert.equal((await iconCalls()).length, disabledIconCalls);
  await guest.getByRole('button', { name: 'Fermer', exact: true }).click();
  await guest.getByRole('button', { name: 'Tout', exact: true }).click();
  await guest.getByRole('button', { name: 'Ouvrir Budget.csv', exact: true }).waitFor();
  await page.evaluate((id: string) => { const f = document.querySelector<HTMLIFrameElement>('#guest')!; f.contentWindow!.postMessage({ channel: 'openchamber.sdk', v: 1, type: 'item', payload: { item: { providerId: 'artifact-gallery', id: 'A-test', title: 'Budget.csv', url: 'http://127.0.0.1/', data: { artifactId: id } } } }, '*'); }, items[1].id);
  await guest.locator('pre').filter({ hasText: 'Calcul,18' }).waitFor();
  await guest.getByRole('button', { name: 'Fermer', exact: true }).click();
  await page.evaluate(() => (window as any).ready(false));
  await guest.locator('body').evaluate(() => new Promise<void>(resolve => {
    const check = () => getComputedStyle(document.body).backgroundColor === 'rgb(23, 23, 23)' ? resolve() : requestAnimationFrame(check); check();
  }));
  await page.screenshot({ path: join(output, 'gallery-extension-desktop.png') });
  await page.setViewportSize({ width: 360, height: 800 });
  assert.equal(await guest.locator('html').evaluate(node => node.scrollWidth <= node.clientWidth), true);
  await page.screenshot({ path: join(output, 'gallery-extension-mobile.png') });
  await page.evaluate(() => { (window as any).locale = 'en-GB'; (window as any).ready(); });
  await guest.getByRole('heading', { name: 'Gallery', exact: true }).waitFor();
  await guest.getByRole('button', { name: 'Gallery settings' }).click();
  await guest.getByRole('button', { name: 'Language', exact: true }).click(); await guest.getByRole('option', { name: 'Français', exact: true }).click();
  await guest.getByRole('heading', { name: 'Réglages de la galerie', exact: true }).waitFor();
  await page.waitForFunction(() => (window as any).preferences?.language === 'fr');
  await guest.getByRole('button', { name: 'Fermer', exact: true }).click();
  await page.locator('#guest').evaluate((node: HTMLIFrameElement) => { node.src = node.src; });
  await guest.getByRole('button', { name: 'Réglages de la galerie' }).waitFor();
  await page.evaluate(() => { (window as any).locale = 'en-US'; (window as any).ready(); });
  await guest.getByRole('button', { name: 'Réglages de la galerie' }).click();
  await guest.getByRole('button', { name: 'Langue', exact: true }).click(); await guest.getByRole('option', { name: 'Automatique (OpenChamber)', exact: true }).click();
  await guest.getByRole('heading', { name: 'Gallery settings', exact: true }).waitFor();
  assert.equal(await guest.locator('html').getAttribute('lang'), 'en');
  await guest.getByRole('button', { name: 'Close', exact: true }).click();
  await guest.getByRole('button', { name: 'All', exact: true }).click();
  await guest.getByRole('button', { name: 'Open Capture absente', exact: true }).click();
  await guest.getByText('The source was deleted or moved.', { exact: true }).waitFor();
  await guest.getByRole('button', { name: 'Close', exact: true }).click();
  assert.equal(await guest.locator('html').evaluate(node => node.scrollWidth <= node.clientWidth), true);
  await page.evaluate(() => { (window as any).locale = 'fr'; (window as any).ready(); });
  await guest.getByRole('button', { name: 'Ouvrir Budget.csv', exact: true }).click();
  await guest.locator('.preview-dialog .document-text').waitFor();
  await frame.waitForFunction(() => document.querySelectorAll('.thumbnail-frame').length === 0);
  await guest.locator('.preview-dialog').getByRole('button', { name: 'Plus d’actions pour Budget.csv', exact: true }).click();
  await guest.getByRole('menuitem', { name: 'Voir la session', exact: true }).dispatchEvent('click');
  await page.waitForFunction(() => (window as any).calls.includes('open-session'));
  assert((await page.evaluate(() => (window as any).calls)).includes('open-session'));
  assert.deepEqual(errors, []);
  await frame.evaluate(async ({ moduleURL, bytes }) => {
    const { ProjectIcons } = await import(moduleURL);
    const cache = new ProjectIcons(async () => ({ mime: 'image/svg+xml', data: btoa('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>' + ' '.repeat(bytes - 100)) }));
    const nav = document.querySelector('.explorer')!, explorer = document.querySelector('.project-menu')!;
    const nodes = [nav, explorer, nav, nav, explorer].map(root => { const node = document.createElement('span'); node.dataset.initial = 'P'; root.append(node); return node; });
    const loaded = (node: HTMLElement) => new Promise<void>((resolve, reject) => {
      const deadline = Date.now() + 5000;
      const check = () => node.querySelector('img') ? resolve() : Date.now() > deadline ? reject(Error('Connected icon did not load')) : setTimeout(check, 10); check();
    });
    const events = (window as any).iconRevocations;
    const before = events.length;
    try {
      cache.configure(true, location.origin, 'dark');
      cache.attach(nodes[0], 'shared'); cache.attach(nodes[1], 'shared');
      await Promise.all(nodes.slice(0, 2).map(loaded));
      if (nodes[0].querySelector('img')!.src !== nodes[1].querySelector('img')!.src) throw Error('Nav and Explorer must share the cached URL');
      for (let i = 2; i < nodes.length; i++) { cache.attach(nodes[i], String(i)); await loaded(nodes[i]); }
      if (events.length !== before + 1 || nodes[0].querySelector('img') || nodes[1].querySelector('img')) throw Error('Byte eviction must remove both connected consumers');
    } finally { cache.clear(); nodes.forEach(node => node.remove()); }
    if (events.slice(before).some((event: any) => event.connected !== 0)) throw Error('Revoked URL still used by a connected image');
  }, { moduleURL: server.url.origin + '/fixture-project-icons.js', bytes: ICON_BYTES });
  const transfer = await browser.newPage({ viewport: { width: 1180, height: 800 } });
  const transferErrors: string[] = [];
  try {
    transfer.on('pageerror', (error: Error) => transferErrors.push(error.message));
    await transfer.goto(server.url.href);
    const transferGuest = transfer.frameLocator('#guest');
    await transferGuest.getByRole('button', { name: 'Ouvrir Carte des services', exact: true }).waitFor();
    const transferFrame = transfer.frames().find((frame: any) => frame.url().includes('/panel/'))!;
    const clipboardTexts = () => transfer.evaluate(() => (window as any).payloads.filter((p: any) => p.type === 'clipboard-write').map((p: any) => p.payload.text));
    const readDownload = (name: string) => readFile(join(downloads, name), 'utf8');
    const cardButton = (title: string, name: string) => transferGuest.locator('.artifact').filter({ hasText: title }).getByRole('button', { name, exact: true });

    await transferFrame.waitForFunction(() => document.querySelectorAll('.artifact').length === 3);
    await cardButton('Carte des services', 'Copier le contenu').click();
    await transfer.waitForFunction(() => (window as any).payloads.some((p: any) => p.type === 'clipboard-write'));
    const pageCopy = (await clipboardTexts())[0];
    assert.equal(pageCopy, html);
    for (const secret of ['ses_demo', 'msg_page', 'Atelier', '/fixture', 'http://', 'createdAt']) assert(!pageCopy.includes(secret));
    await transferGuest.getByText('Contenu copié.', { exact: true }).waitFor();

    await cardButton('Carte des services', 'Télécharger').click();
    await transferGuest.getByText('Enregistré dans Téléchargements : Carte des services.html.', { exact: true }).waitFor();
    assert.equal(await readDownload('Carte des services.html'), html);

    await transferGuest.getByRole('button', { name: 'Ouvrir Carte des services', exact: true }).click();
    const transferDialog = transferGuest.locator('.preview-dialog');
    await transferDialog.getByRole('heading', { name: 'Carte des services', exact: true }).waitFor();
    await transferDialog.getByRole('button', { name: 'Copier le contenu', exact: true }).click();
    await transfer.waitForFunction(() => (window as any).payloads.filter((p: any) => p.type === 'clipboard-write').length === 2);
    assert.equal((await clipboardTexts())[1], html);
    await transferDialog.getByRole('button', { name: 'Télécharger', exact: true }).click();
    await transferDialog.getByText('Enregistré dans Téléchargements : Carte des services.html.', { exact: true }).waitFor();
    assert.equal(await readDownload('Carte des services.html'), html);
    await transferDialog.getByRole('button', { name: 'Fermer', exact: true }).click();

    const beforeMissingCopy = (await clipboardTexts()).length;
    await cardButton('Capture absente', 'Copier le chemin').click();
    await transferGuest.getByText('Fichier source introuvable.', { exact: true }).waitFor();
    assert.equal((await clipboardTexts()).length, beforeMissingCopy);
    const beforeMissingDownload = (await readdir(downloads)).length;
    await cardButton('Capture absente', 'Télécharger').click();
    await transferGuest.getByText('Fichier source introuvable.', { exact: true }).waitFor();
    assert.equal((await readdir(downloads)).length, beforeMissingDownload);
    assert(!(await readdir(downloads)).some(name => name.includes('Capture absente')));

    await transferGuest.getByRole('button', { name: 'Tout', exact: true }).click();
    await transferFrame.waitForFunction(() => document.querySelectorAll('.artifact').length === 6);
    await cardButton('Budget.csv', 'Copier le contenu').click();
    await transfer.waitForFunction(() => (window as any).payloads.filter((p: any) => p.type === 'clipboard-write').length === 3);
    assert.equal((await clipboardTexts())[2], 'Service,Mensuel\nCalcul,18');
    await cardButton('Budget.csv', 'Télécharger').click();
    await transferGuest.getByText('Enregistré dans Téléchargements : budget.csv.', { exact: true }).waitFor();
    assert.equal(await readDownload('budget.csv'), 'Service,Mensuel\nCalcul,18');

    await transfer.evaluate(() => { (window as any).copyOversize = true; });
    const beforeOversize = (await clipboardTexts()).length;
    await cardButton('Carte des services', 'Copier le contenu').click();
    await transferGuest.getByText('Contenu trop volumineux pour le presse-papiers (32000 caractères maximum).', { exact: true }).waitFor();
    assert.equal((await clipboardTexts()).length, beforeOversize);
    await transfer.evaluate(() => { (window as any).copyOversize = false; });

    await transfer.evaluate(() => { (window as any).clipboardFault = true; });
    await cardButton('Budget.csv', 'Copier le contenu').click();
    await transferGuest.getByText('Copie impossible : le presse-papiers a refusé le contenu.', { exact: true }).waitFor();
    await transfer.evaluate(() => { (window as any).clipboardFault = false; });

    await transfer.evaluate(() => { (window as any).locale = 'en-US'; (window as any).ready(); });
    await transferGuest.getByRole('button', { name: 'Copy content', exact: true }).first().waitFor();
    await cardButton('Carte des services', 'Copy content').click();
    await transferGuest.getByText('Content copied.', { exact: true }).waitFor();
    await transfer.evaluate(() => { (window as any).locale = 'fr'; (window as any).ready(); });
    assert.equal(await transferGuest.getByRole('button', { name: 'Plus d’actions pour Carte des services', exact: true }).count(), 0);
    assert.deepEqual(transferErrors, []);
  } finally { await transfer.close(); }
  for (const fault of ['preferences', 'cache']) {
    const isolated = await browser.newPage();
    try {
      await isolated.addInitScript(fault => { (window as any).storageFault = fault; }, fault);
      await isolated.goto(server.url.href);
      const panel = isolated.frameLocator('#guest');
      await panel.locator('.explorer .space-icon img').waitFor();
      await panel.getByRole('button', { name: 'Réglages de la galerie' }).click();
      await panel.getByRole('checkbox', { name: 'Icônes des projets' }).uncheck();
      await isolated.waitForFunction(() => (window as any).payloads.some((p: any) => p.type === 'storage' && p.payload.key === 'preferences' && p.payload.op === 'set'));
      assert.equal(await panel.locator('.space-icon img').count(), 0);
      if (fault === 'cache') {
        await isolated.waitForFunction(() => (window as any).preferences?.projectIcons === false);
        await isolated.locator('#guest').evaluate((node: HTMLIFrameElement) => { node.src = node.src; });
        await panel.getByRole('button', { name: 'Réglages de la galerie' }).click();
        assert.equal(await panel.getByRole('checkbox', { name: 'Icônes des projets' }).isChecked(), false);
        assert.equal(await panel.locator('.space-icon img').count(), 0);
      }
      await panel.getByRole('checkbox', { name: 'Icônes des projets' }).check();
      await panel.locator('.explorer .space-icon img').waitFor();
      assert.equal(await panel.locator('.project-menu .space-icon img').count(), 0);
      if (fault === 'preferences') {
        await isolated.waitForFunction(key => (window as any).storage[key] !== undefined, manifestKey);
        const stored = await isolated.evaluate(() => (window as any).storage);
        const manifest = stored[manifestKey];
        assert.deepEqual(JSON.parse(Array.from({ length: manifest.count }, (_, i) => stored[`${cachePrefix}${manifest.generation}:${i}`]).join('')), validateSnapshot(library.snapshot()));
        const failures = await isolated.evaluate(() => (window as any).payloads.filter((p: any) => p.failed).map((p: any) => p.payload.op));
        assert(failures.includes('get')); assert(failures.includes('set'));
        assert.equal(await isolated.evaluate(() => (window as any).preferences), null);
      } else {
        await isolated.waitForFunction(() => (window as any).preferences?.projectIcons === true);
        assert(await isolated.evaluate(() => (window as any).payloads.some((p: any) => p.failed && p.payload.key !== 'preferences')));
      }
    } finally { await isolated.close(); }
  }
  const ux = await browser.newPage({ viewport: { width: 1180, height: 800 } });
  const uxErrors: string[] = [];
  try {
    ux.on('pageerror', (error: Error) => uxErrors.push(error.message));
    await ux.emulateMedia({ reducedMotion: 'no-preference' });
    await ux.goto(server.url.href);
    const uxGuest = ux.frameLocator('#guest');
    await uxGuest.getByRole('button', { name: 'Ouvrir Carte des services', exact: true }).waitFor();
    const uxFrame = ux.frames().find((frame: any) => frame.url().includes('/panel/'))!;
    const uxCards = (count: number) => uxFrame.waitForFunction((n: number) => document.querySelectorAll('.artifact').length === n, count);
    const active = () => uxFrame.evaluate(() => ({ label: document.activeElement?.getAttribute('aria-label'), text: document.activeElement?.textContent?.trim() ?? '', pressed: document.activeElement?.getAttribute('aria-pressed') }));
    const longTitle = 'Rapport_' + 'x'.repeat(120);
    const contrast = (a: string, b: string) => {
      const lum = (rgb: string) => { const [r, g, bl] = (rgb.match(/\d+/g) ?? []).map(Number).map(value => { const c = value / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
      const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05);
    };
    await uxCards(3);

    // Copy, download and full screen stay directly visible; the card keeps no overflow.
    const card = uxGuest.locator('.artifact').filter({ hasText: 'Carte des services' });
    const cardActions = card.locator('.artifact-actions');
    assert.equal(await cardActions.getByRole('button').count(), 4);
    assert.equal(await cardActions.getByRole('button', { name: 'Épingler Carte des services', exact: true }).getAttribute('aria-pressed'), 'false');
    assert.equal(await cardActions.getByRole('button', { name: 'Ajouter Carte des services au message', exact: true }).count(), 1);
    assert.equal(await cardActions.getByRole('button', { name: 'Copier le contenu', exact: true }).isVisible(), true);
    assert.equal(await cardActions.getByRole('button', { name: 'Télécharger', exact: true }).isVisible(), true);
    assert.equal(await card.getByRole('button', { name: 'Plein écran', exact: true }).isVisible(), true);
    assert.equal(await cardActions.getByRole('button', { name: 'Plus d’actions pour Carte des services', exact: true }).count(), 0);
    assert.equal(await cardActions.locator('img').count(), 0);

    // A compact type badge sits in the metadata row, never over the rendered title.
    const badge = card.locator('.artifact-meta .type-badge');
    assert.equal(await badge.count(), 1);
    assert.equal(await card.locator('.artifact-overlay .type-badge').count(), 0);
    assert.equal(await badge.innerText(), 'Page');
    assert.equal(await badge.getAttribute('data-type'), 'page');
    const badgeStyle = await badge.evaluate(node => ({ bg: getComputedStyle(node).backgroundColor, color: getComputedStyle(node).color }));
    assert.notEqual(badgeStyle.bg, 'rgba(0, 0, 0, 0)');
    assert.notEqual(badgeStyle.color, badgeStyle.bg);
    assert(contrast(badgeStyle.color, badgeStyle.bg) >= 4.5);
    const badgeBox = await badge.boundingBox(), badgeThumbBox = await card.locator('.thumbnail').boundingBox();
    assert(badgeBox && badgeThumbBox && badgeBox.y >= badgeThumbBox.y + badgeThumbBox.height - 1);
    assert.equal(await uxGuest.locator('.artifact .type-badge').count(), 3);

    // Inline SVG icons inherit the host theme and stay decorative.
    const icons = await cardActions.getByRole('button').evaluateAll(nodes => nodes.map(node => ({ stroke: getComputedStyle(node.querySelector('svg')!).stroke, color: getComputedStyle(node).color, fill: node.querySelector('svg')!.getAttribute('fill'), hidden: node.querySelector('svg')!.getAttribute('aria-hidden'), width: node.querySelector('svg')!.getAttribute('width') })));
    assert.equal(icons.length, 4);
    for (const icon of icons) { assert.equal(icon.hidden, 'true'); assert.equal(icon.fill, 'none'); assert.equal(icon.stroke, icon.color); assert.equal(icon.color, 'rgb(170, 170, 170)'); assert.equal(icon.width, '16'); }

    // Toolbar Settings and Refresh keep the host's icon + text language and their names.
    const toolbarIcon = async (control: any) => ({ count: await control.locator('svg').count(), hidden: await control.locator('svg').getAttribute('aria-hidden'), fill: await control.locator('svg').getAttribute('fill'), width: await control.locator('svg').getAttribute('width'), stroke: await control.locator('svg').evaluate((node: SVGElement) => getComputedStyle(node).stroke) });
    const settingsControl = uxGuest.getByRole('button', { name: 'Réglages de la galerie' });
    const refreshControl = uxGuest.getByRole('button', { name: 'Actualiser', exact: true });
    assert.equal(await settingsControl.innerText(), 'Réglages');
    assert.equal(await settingsControl.getAttribute('title'), 'Réglages de la galerie');
    assert.equal(await refreshControl.innerText(), 'Actualiser');
    assert.equal(await refreshControl.getAttribute('title'), 'Actualiser');
    for (const control of [settingsControl, refreshControl]) {
      const shape = await toolbarIcon(control);
      assert.deepEqual(shape, { count: 1, hidden: 'true', fill: 'none', width: '16', stroke: 'rgb(170, 170, 170)' });
    }

    // The empty Chats chip keeps its muted tone but stays legible next to filled initials.
    const chats = uxGuest.getByRole('button', { name: 'Explorer Chats', exact: true });
    const chatsIcon = chats.locator('.space-icon svg');
    const chatsStyle = () => chatsIcon.evaluate(node => ({ width: node.getAttribute('width'), strokeWidth: getComputedStyle(node).strokeWidth, stroke: getComputedStyle(node).stroke, background: getComputedStyle(node.parentElement!).backgroundColor }));
    assert.equal(await chatsIcon.count(), 1);
    const darkChats = await chatsStyle();
    assert.equal(darkChats.width, '16'); assert.equal(darkChats.strokeWidth, '2px');
    assert(contrast(darkChats.stroke, darkChats.background) >= 4.5);

    // Keyboard: a direct action fires from the card, and focus stays on it.
    const copyButton = cardActions.getByRole('button', { name: 'Copier le contenu', exact: true });
    await copyButton.focus();
    await ux.keyboard.press('Enter');
    await ux.waitForFunction(() => (window as any).payloads.some((p: any) => p.type === 'clipboard-write'));
    await uxGuest.getByText('Contenu copié.', { exact: true }).waitFor();
    assert.equal((await active()).label, 'Copier le contenu');
    assert.equal((await active()).text, '');

    // Results are announced through live regions.
    const status = uxGuest.locator('.gallery-work > .transfer-status');
    assert.equal(await status.getAttribute('role'), 'status');
    assert.equal(await status.getAttribute('aria-live'), 'polite');
    assert.equal(await status.getAttribute('aria-atomic'), 'true');
    const errorLine = uxGuest.locator('.gallery-work > .error');
    assert.equal(await errorLine.getAttribute('role'), 'alert');
    assert.equal(await errorLine.getAttribute('aria-atomic'), 'true');

    // Subtle transitions by default, none when motion is reduced.
    const duration = () => uxFrame.evaluate(() => getComputedStyle(document.querySelector('.icon-button')!).transitionDuration);
    const properties = () => uxFrame.evaluate(() => getComputedStyle(document.querySelector('.icon-button')!).transitionProperty);
    assert.notEqual(await duration(), '0s');
    assert.match(await properties(), /transform/);
    await ux.emulateMedia({ reducedMotion: 'reduce' });
    assert.equal(await duration(), '0s');
    await ux.emulateMedia({ reducedMotion: 'no-preference' });

    // Icons follow the light theme too.
    await ux.evaluate(() => (window as any).ready(true));
    await uxFrame.waitForFunction(() => getComputedStyle(document.querySelector('.artifact-actions .icon-button svg')!).stroke === 'rgb(102, 102, 102)');
    const lightChats = await chatsStyle();
    assert.equal(lightChats.width, '16'); assert.equal(lightChats.strokeWidth, '2px');
    assert(contrast(lightChats.stroke, lightChats.background) >= 4.5);
    const lightBadge = await card.locator('.type-badge').evaluate(node => ({ bg: getComputedStyle(node).backgroundColor, color: getComputedStyle(node).color }));
    assert(contrast(lightBadge.color, lightBadge.bg) >= 4.5);
    await ux.evaluate(() => (window as any).ready(false));

    // Rerendering a scope or a space keeps keyboard focus on the control that caused it.
    const allTab = uxGuest.getByRole('button', { name: 'Tout', exact: true });
    await allTab.focus();
    await ux.keyboard.press('Enter');
    await uxCards(6);
    assert.equal((await active()).pressed, 'true');
    assert((await active()).text.startsWith('Tout'));
    const allBadges = await uxGuest.locator('.artifact .type-badge').allTextContents();
    assert(allBadges.includes('Tableau') && allBadges.includes('Document') && allBadges.includes('Image'));
    const space = uxGuest.getByRole('button', { name: 'Explorer Atelier', exact: true });
    await space.focus();
    await ux.keyboard.press('Enter');
    await uxCards(4);
    assert.equal((await active()).label, 'Explorer Atelier');

    // The dialog restores focus to the card that opened it.
    const open = uxGuest.getByRole('button', { name: 'Ouvrir Carte des services', exact: true });
    await open.focus();
    await ux.keyboard.press('Enter');
    const dialog = uxGuest.locator('.preview-dialog');
    await dialog.getByRole('heading', { name: 'Carte des services', exact: true }).waitFor();
    await ux.keyboard.press('Escape');
    await uxFrame.waitForFunction(() => !document.querySelector('dialog')?.open);
    assert.equal((await active()).label, 'Ouvrir Carte des services');

    // The detail view shows copy, download and full screen directly; only the session stays in overflow.
    await open.click();
    await dialog.getByRole('heading', { name: 'Carte des services', exact: true }).waitFor();
    assert.equal(await dialog.getByRole('button', { name: 'Ajouter au message', exact: true }).count(), 1);
    assert.equal(await dialog.getByRole('button', { name: 'Copier le contenu', exact: true }).isVisible(), true);
    assert.equal(await dialog.getByRole('button', { name: 'Télécharger', exact: true }).isVisible(), true);
    assert.equal(await dialog.getByRole('button', { name: 'Plein écran', exact: true }).isVisible(), true);
    assert.equal(await dialog.getByRole('button', { name: 'Parcourir les artefacts', exact: true }).isVisible(), true);
    const detailTrigger = dialog.getByRole('button', { name: 'Plus d’actions pour Carte des services', exact: true });
    await detailTrigger.click();
    assert.equal(await dialog.getByRole('menuitem').count(), 1);
    assert.equal(await dialog.getByRole('menuitem', { name: 'Voir la session', exact: true }).count(), 1);
    await ux.keyboard.press('Escape');
    await uxFrame.waitForFunction(() => !document.querySelector('.oc-sdk-popup'));
    assert.equal((await active()).text, 'Plus d’actions pour Carte des services');
    await detailTrigger.focus();
    await ux.keyboard.press('Enter');
    await uxGuest.getByRole('menu').waitFor();
    assert.equal(await detailTrigger.getAttribute('aria-expanded'), 'true');
    await ux.keyboard.press('ArrowDown');
    await ux.keyboard.press('Enter');
    await ux.waitForFunction(() => (window as any).calls.includes('open-session'));
    await uxFrame.waitForFunction(() => !document.querySelector('dialog')?.open);

    // Settings keep the same preferences, grouped under labelled sections with accent-tinted icon chips.
    await uxGuest.getByRole('button', { name: 'Réglages de la galerie' }).click();
    const sections = uxGuest.locator('.settings-section');
    assert.equal(await sections.count(), 3);
    assert.deepEqual(await sections.locator('h3').allTextContents(), ['Affichage', 'Mise à jour', 'Espaces']);
    assert.equal(await sections.locator('.setting-icon svg').count(), 3);
    const chipStyle = await sections.first().locator('.setting-icon').evaluate(node => ({ bg: getComputedStyle(node).backgroundColor, color: getComputedStyle(node).color }));
    assert.notEqual(chipStyle.bg, 'rgba(0, 0, 0, 0)');
    assert.notEqual(chipStyle.bg, chipStyle.color);
    for (const name of ['Langue', 'Aperçus', 'Densité', 'Cartes par page', 'Actualisation automatique', 'Rafraîchissement périodique des épingles', 'Icônes des projets'])
      assert.equal(await uxGuest.getByText(name, { exact: true }).count(), 1);
    await ux.setViewportSize({ width: 360, height: 800 });
    assert.equal(await uxFrame.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
    assert.equal(await uxGuest.locator('.settings-body').evaluate(node => node.scrollWidth <= node.clientWidth), true);
    assert.equal(await sections.count(), 3);
    await ux.setViewportSize({ width: 1180, height: 800 });
    await uxGuest.getByRole('button', { name: 'Fermer', exact: true }).click();

    // French labels carry a compact freshness line; English keeps parity.
    assert.match(await uxGuest.locator('.last-read').innerText(), /^Dernière lecture · \d{2}:\d{2}$/);
    await ux.evaluate(() => { (window as any).locale = 'en-US'; (window as any).ready(); });
    await uxGuest.getByRole('button', { name: 'Copy content', exact: true }).first().waitFor();
    assert.match(await uxGuest.locator('.last-read').innerText(), /^Last read · \d{1,2}:\d{2}\s?(AM|PM)$/);
    assert.equal(await uxGuest.getByRole('button', { name: 'Download', exact: true }).first().isVisible(), true);
    assert.equal(await uxGuest.getByRole('button', { name: 'Full screen', exact: true }).first().isVisible(), true);
    assert.equal(await card.locator('.type-badge').innerText(), 'Page');
    await ux.evaluate(() => { (window as any).locale = 'fr'; (window as any).ready(); });
    await uxGuest.getByRole('button', { name: 'Copier le contenu', exact: true }).first().waitFor();

    // Long unbroken titles and a narrow window keep the actions reachable and inside the viewport.
    const longCard = uxGuest.locator('.artifact').filter({ has: uxGuest.getByRole('button', { name: 'Ouvrir ' + longTitle, exact: true }) });
    assert.equal(await longCard.getByRole('button', { name: 'Ouvrir ' + longTitle, exact: true }).getAttribute('title'), longTitle);
    assert.equal(await longCard.locator('.artifact-title').innerText(), longTitle);
    await ux.setViewportSize({ width: 360, height: 800 });
    assert.equal(await uxFrame.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
    const longActions = longCard.locator('.artifact-actions');
    assert.equal(await longActions.evaluate(node => node.scrollWidth <= node.clientWidth), true);
    const hit = (node: HTMLElement) => { const rect = node.getBoundingClientRect(); const target = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2); return node === target || node.contains(target); };
    for (const name of ['Copier le contenu', 'Télécharger']) {
      const control = longActions.getByRole('button', { name, exact: true });
      await control.scrollIntoViewIfNeeded();
      assert.equal(await control.evaluate(hit), true);
    }
    const maximize = longCard.getByRole('button', { name: 'Plein écran', exact: true });
    await maximize.scrollIntoViewIfNeeded();
    assert.equal(await maximize.evaluate(hit), true);
    const cardBox = await longCard.boundingBox(), overlayBox = await longCard.locator('.artifact-overlay').boundingBox(), thumbBox = await longCard.locator('.thumbnail').boundingBox();
    assert(cardBox && overlayBox && overlayBox.x >= cardBox.x - 1 && overlayBox.x + overlayBox.width <= cardBox.x + cardBox.width + 1);
    assert(thumbBox && overlayBox.y + overlayBox.height <= thumbBox.y + thumbBox.height);

    // At 360px the full-screen button never covers the unavailable placeholder text, in both themes.
    const missingCard = uxGuest.locator('.artifact').filter({ has: uxGuest.getByRole('button', { name: 'Ouvrir Capture absente', exact: true }) });
    const placeholderClear = () => missingCard.evaluate(node => {
      const button = node.querySelector('.artifact-overlay .icon-button')!.getBoundingClientRect();
      const range = document.createRange(); range.selectNodeContents(node.querySelector('.thumbnail .unavailable')!);
      return [...range.getClientRects()].every(rect => rect.right <= button.left || rect.left >= button.right || rect.bottom <= button.top || rect.top >= button.bottom);
    });
    await missingCard.locator('.thumbnail .unavailable').waitFor();
    assert.equal(await placeholderClear(), true);
    await ux.evaluate(() => (window as any).ready(true));
    await uxFrame.waitForFunction(() => getComputedStyle(document.body).backgroundColor === 'rgb(250, 250, 250)');
    await missingCard.locator('.thumbnail .unavailable').waitFor();
    assert.equal(await placeholderClear(), true);
    await ux.evaluate(() => (window as any).ready(false));
    await uxFrame.waitForFunction(() => getComputedStyle(document.body).backgroundColor === 'rgb(23, 23, 23)');
    await missingCard.locator('.thumbnail .unavailable').waitFor();
    assert.equal(await placeholderClear(), true);

    // The detail view keeps its direct actions tappable in the same narrow window.
    await open.click();
    await dialog.getByRole('heading', { name: 'Carte des services', exact: true }).waitFor();
    assert.equal(await dialog.locator('.detail-actions').evaluate(node => node.scrollWidth <= node.clientWidth), true);
    for (const name of ['Copier le contenu', 'Télécharger', 'Plein écran', 'Parcourir les artefacts']) {
      const control = dialog.getByRole('button', { name, exact: true });
      await control.scrollIntoViewIfNeeded();
      assert.equal(await control.evaluate(hit), true);
    }
    await ux.keyboard.press('Escape');
    await uxFrame.waitForFunction(() => !document.querySelector('dialog')?.open);

    // The Explore popover exposes its expanded state and controls target.
    await ux.setViewportSize({ width: 800, height: 800 });
    const explore = uxGuest.getByRole('button', { name: 'Explorer', exact: true });
    assert.equal(await explore.getAttribute('aria-controls'), 'project-menu');
    assert.equal(await explore.getAttribute('aria-expanded'), 'false');
    await explore.click();
    await uxFrame.waitForFunction(() => document.querySelector('.project-menu')!.matches(':popover-open') && document.querySelector('.explore-button')!.getAttribute('aria-expanded') === 'true');
    await ux.keyboard.press('Escape');
    await uxFrame.waitForFunction(() => !document.querySelector('.project-menu')!.matches(':popover-open') && document.querySelector('.explore-button')!.getAttribute('aria-expanded') === 'false');
    await explore.click();
    await uxFrame.waitForFunction(() => document.querySelector('.project-menu')!.matches(':popover-open'));
    await uxGuest.getByRole('button', { name: 'Explorer Maison', exact: true }).click();
    await uxCards(1);
    assert.equal((await active()).text, 'Explorer');

    // Without an active conversation the primary action stays visible, disabled and explained.
    await ux.setViewportSize({ width: 1180, height: 800 });
    await ux.evaluate(() => (window as any).switchSession(null, '/fixture'));
    await uxGuest.getByRole('button', { name: 'Tout', exact: true }).click();
    await uxCards(6);
    const disabledAdd = uxGuest.getByRole('button', { name: 'Ajouter Carte des services au message', exact: true });
    assert.equal(await disabledAdd.isDisabled(), true);
    assert((await disabledAdd.getAttribute('title'))!.length > 0);
    assert.equal(await disabledAdd.evaluate(node => getComputedStyle(node).opacity), '0.55');
    assert.deepEqual(uxErrors, []);
  } finally { await ux.close(); }

  const viewer = await browser.newPage({ viewport: { width: 1180, height: 800 } });
  const viewerErrors: string[] = [];
  try {
    viewer.on('pageerror', (error: Error) => viewerErrors.push(error.message));
    await viewer.emulateMedia({ reducedMotion: 'no-preference' });
    await viewer.addInitScript(() => { (window as any).viewerMode = true; });
    await viewer.goto(server.url.href);
    const viewerGuest = viewer.frameLocator('#guest');
    await viewerGuest.getByRole('button', { name: 'Ouvrir Carte des services', exact: true }).waitFor();
    let viewerFrame = viewer.frames().find((frame: any) => frame.url().includes('/panel/'))!;
    await viewerFrame.waitForFunction(() => document.querySelectorAll('.artifact').length === 5);
    await viewerFrame.waitForFunction(() => document.querySelectorAll('.thumbnail-frame').length > 0);
    const viewerDialog = viewerGuest.locator('.viewer-dialog');
    const openCardViewer = async () => {
      await viewerGuest.locator('.artifact').filter({ has: viewerGuest.getByRole('button', { name: 'Ouvrir Carte des services', exact: true }) }).getByRole('button', { name: 'Plein écran', exact: true }).click();
      await viewerDialog.waitFor();
      // Full screen is the focused reader; the resource manager is the explicit Library mode.
      await viewerDialog.getByRole('button', { name: 'Parcourir les artefacts', exact: true }).click();
      await viewerDialog.locator('.viewer-list').waitFor();
    };
    const scopeButton = (name: string) => viewerDialog.getByRole('group', { name: 'Portée du visualiseur' }).getByRole('button', { name, exact: true });
    const contrast = (a: string, b: string) => {
      const lum = (rgb: string) => { const [r, g, bl] = (rgb.match(/\d+/g) ?? []).map(Number).map(value => { const c = value / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
      const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05);
    };
    const pager = viewerDialog.locator('.viewer-pager');
    const pagerFits = () => pager.evaluate(node => node.scrollWidth <= node.clientWidth);
    const pagerLine = () => pager.locator('span').evaluate(node => node.getClientRects().length);
    const latestButton = viewerDialog.getByRole('button', { name: 'Plus récent', exact: true });
    const latestHint = viewerDialog.locator('.viewer-latest-hint');
    const latestStyle = () => latestButton.evaluate(node => { const s = getComputedStyle(node); return { pressed: node.getAttribute('aria-pressed'), bg: s.backgroundColor, color: s.color, shadow: s.boxShadow }; });

    // Full-panel viewer from a card: latest version resolved, date and provenance visible.
    await openCardViewer();
    await viewerFrame.waitForFunction(() => document.querySelectorAll('.thumbnail-frame').length === 0);
    await viewerFrame.waitForFunction(() => document.querySelector('.viewer-provenance')?.textContent?.includes('Dessiner le réseau'));
    const box = await viewerDialog.boundingBox();
    assert(box && box.width >= 1170 && box.height >= 790);
    assert.equal(await viewerDialog.locator('#preview-title').innerText(), 'Carte des services');
    const provenance = await viewerDialog.locator('.viewer-provenance').innerText();
    assert(provenance.includes('Atelier') && provenance.includes('Dessiner le réseau'));
    assert.equal(await viewerDialog.locator('.viewer-item').count(), 4);
    assert.equal(await viewerDialog.locator('.viewer-item').filter({ hasText: 'Capture absente' }).count(), 2);
    assert.equal(await pagerFits(), true);
    assert.equal(await pagerLine(), 1);

    // The pressed latest toggle matches the selected scope tone and keeps an accent outline.
    const pressed = await latestStyle();
    const selectedScope = await viewerDialog.getByRole('group', { name: 'Portée du visualiseur' }).locator('[aria-pressed="true"]').evaluate(node => getComputedStyle(node).backgroundColor);
    assert.equal(pressed.pressed, 'true');
    assert.equal(pressed.bg, selectedScope);
    assert.notEqual(pressed.shadow, 'none');
    assert(contrast(pressed.color, pressed.bg) >= 4.5);

    // The clearer label carries an icon, a short visible helper and a full explanation.
    const latestExplanation = 'Le plus récent par fichier ou titre de page, dans la portée choisie : les fichiers sont regroupés par même chemin, les pages immuables par titre exact.';
    assert.equal(await latestButton.innerText(), 'Plus récent');
    assert.equal(await latestButton.locator('svg').count(), 1);
    assert.equal(await latestButton.getAttribute('title'), latestExplanation);
    assert.equal(await latestButton.getAttribute('aria-describedby'), 'viewer-latest-help');
    assert.equal(await viewerDialog.locator('#viewer-latest-help').innerText(), latestExplanation);
    assert.equal(await latestHint.innerText(), 'Le plus récent par fichier ou titre de page');
    assert.equal(await latestHint.isVisible(), true);
    const hintStyle = await latestHint.evaluate(node => ({ whiteSpace: getComputedStyle(node).whiteSpace, ellipsis: getComputedStyle(node).textOverflow }));
    assert.deepEqual(hintStyle, { whiteSpace: 'nowrap', ellipsis: 'ellipsis' });

    // Scope changes re-resolve the latest version: the project has a newer page with the same normalized title.
    await scopeButton('Projet').click();
    await viewerFrame.waitForFunction(() => document.querySelector('#preview-title')?.textContent === 'Carte  des services');
    assert((await viewerDialog.locator('.viewer-provenance').innerText()).includes('Carte affinée'));
    assert.equal(await viewerDialog.locator('.viewer-item').count(), 5);
    await scopeButton('Tout').click();
    await viewerFrame.waitForFunction(() => document.querySelectorAll('.viewer-item').length === 7);
    assert.equal(await viewerDialog.locator('.viewer-item').filter({ hasText: 'Budget.csv' }).count(), 1);

    // Type and latest filters combine with the scope; attachments stay ungrouped.
    await viewerDialog.getByRole('button', { name: 'Filtrer par type' }).click();
    await viewerDialog.getByRole('option', { name: 'Images', exact: true }).click();
    await viewerFrame.waitForFunction(() => document.querySelectorAll('.viewer-item').length === 2);
    await latestButton.click();
    await viewerFrame.waitForFunction(() => document.querySelectorAll('.viewer-item').length === 3);
    await viewer.mouse.move(0, 0);
    const resting = await latestStyle();
    assert.equal(resting.pressed, 'false');
    assert.notEqual(resting.bg, pressed.bg);
    assert.equal(await latestHint.isVisible(), false);

    // Closing restores focus, and the viewer filters survive a panel reload.
    await viewer.keyboard.press('Escape');
    await viewerFrame.waitForFunction(() => !document.querySelector('dialog')?.open);
    assert.equal(await viewerFrame.evaluate(() => document.activeElement?.getAttribute('title')), 'Plein écran');
    await viewerFrame.waitForFunction(() => document.querySelectorAll('.thumbnail-frame').length > 0);
    await viewer.locator('#guest').evaluate((node: HTMLIFrameElement) => { node.src = node.src; });
    await viewerGuest.getByRole('button', { name: 'Ouvrir Carte des services', exact: true }).waitFor();
    viewerFrame = viewer.frames().find((frame: any) => frame.url().includes('/panel/'))!;
    await viewerFrame.waitForFunction(() => document.querySelectorAll('.artifact').length === 5);
    await openCardViewer();
    assert.equal(await viewerDialog.getByRole('button', { name: 'Plus récent', exact: true }).getAttribute('aria-pressed'), 'false');
    assert.equal(await viewerDialog.getByRole('button', { name: 'Filtrer par type' }).innerText(), 'Images');
    assert.equal(await scopeButton('Tout').getAttribute('aria-pressed'), 'true');

    // An unavailable source is explicit and replaces the previous frame instead of showing stale bytes.
    await viewerDialog.getByRole('button', { name: 'Plus récent', exact: true }).click();
    await viewerDialog.getByRole('button', { name: 'Filtrer par type' }).click();
    await viewerDialog.getByRole('option', { name: 'Tous les types', exact: true }).click();
    await viewerFrame.waitForFunction(() => document.querySelectorAll('.viewer-item').length === 7);
    await viewerDialog.locator(`.viewer-item[data-id="${'1'.repeat(64)}"]`).click();
    const unavailable = viewerDialog.locator('.viewer-unavailable');
    await unavailable.waitFor();
    assert.equal(await unavailable.getAttribute('role'), 'alert');
    assert.equal(await unavailable.locator('svg').count(), 1);
    const errorStyle = await unavailable.evaluate(node => { const s = getComputedStyle(node); return { color: s.color, bg: s.backgroundColor, border: s.borderTopColor }; });
    assert.equal(errorStyle.color, 'rgb(221, 119, 119)');
    assert.notEqual(errorStyle.bg, 'rgba(0, 0, 0, 0)');
    assert.equal(errorStyle.border, 'rgb(221, 119, 119)');
    assert.equal(await viewerDialog.locator('.viewer-preview .page-frame').count(), 0);

    // Opened from the detail view, Escape restores that detail view and its focus.
    await viewer.keyboard.press('Escape');
    await viewerFrame.waitForFunction(() => !document.querySelector('dialog')?.open);
    await viewerGuest.getByRole('button', { name: 'Ouvrir Carte des services', exact: true }).click();
    const detail = viewerGuest.locator('.preview-dialog');
    await detail.getByRole('heading', { name: 'Carte des services', exact: true }).waitFor();
    await detail.getByRole('button', { name: 'Plein écran', exact: true }).click();
    await viewerDialog.waitFor();
    await viewer.keyboard.press('Escape');
    await viewerDialog.waitFor({ state: 'detached' });
    await detail.getByRole('heading', { name: 'Carte des services', exact: true }).waitFor();
    await viewerFrame.waitForFunction(() => document.activeElement?.getAttribute('data-focus') === 'detail:menu');
    await viewer.keyboard.press('Escape');
    await viewerFrame.waitForFunction(() => !document.querySelector('dialog')?.open);
    await viewerFrame.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Ouvrir Carte des services');

    // Reduced motion neutralizes the viewer transition.
    await openCardViewer();
    const animation = () => viewerDialog.evaluate(node => getComputedStyle(node).animationDuration);
    assert.notEqual(await animation(), '0s');
    await viewer.emulateMedia({ reducedMotion: 'reduce' });
    assert.equal(await animation(), '0s');
    await viewer.emulateMedia({ reducedMotion: 'no-preference' });

    // A narrow panel keeps the viewer and its footer inside the viewport with a single stacked column.
    await viewer.setViewportSize({ width: 760, height: 800 });
    assert.equal(await pagerFits(), true);
    assert.equal(await pagerLine(), 1);
    await viewer.setViewportSize({ width: 360, height: 800 });
    assert.equal(await viewerFrame.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
    const narrow = await viewerDialog.boundingBox();
    assert(narrow && narrow.width <= 360 && narrow.height <= 800);
    assert.equal(await viewerDialog.getByRole('button', { name: 'Fermer', exact: true }).isVisible(), true);
    assert.equal(await viewerDialog.locator('.viewer-body').evaluate(node => getComputedStyle(node).gridTemplateColumns.split(' ').length), 1);
    assert.equal(await pager.isVisible(), true);
    assert.equal(await pagerFits(), true);
    assert.equal(await pagerLine(), 1);
    assert.equal(await latestHint.isVisible(), true);
    assert.equal(await latestHint.evaluate(node => node.getClientRects().length), 1);
    assert.equal(await viewerDialog.locator('.viewer-toolbar').evaluate(node => node.scrollWidth <= node.clientWidth), true);
    await viewer.setViewportSize({ width: 1180, height: 800 });

    // Light theme keeps the same footer fit and a visible pressed toggle.
    await viewer.evaluate(() => (window as any).ready(true));
    await viewerFrame.waitForFunction(() => getComputedStyle(document.body).backgroundColor === 'rgb(250, 250, 250)');
    assert.equal(await pagerFits(), true);
    const lightPressed = await latestStyle();
    assert.equal(lightPressed.pressed, 'true');
    assert.equal(lightPressed.pressed, 'true');
    assert(contrast(lightPressed.color, lightPressed.bg) >= 4.5);
    await viewer.evaluate(() => (window as any).ready(false));
    await viewerFrame.waitForFunction(() => getComputedStyle(document.body).backgroundColor === 'rgb(23, 23, 23)');

    // Ticket 02 actions are reused inside the viewer, directly visible.
    assert.equal(await viewerDialog.getByRole('button', { name: 'Copier le contenu', exact: true }).isVisible(), true);
    assert.equal(await viewerDialog.getByRole('button', { name: 'Télécharger', exact: true }).isVisible(), true);
    assert.equal(await viewerDialog.getByRole('button', { name: 'Plus d’actions pour Carte des services', exact: true }).count(), 1);
    await viewerDialog.getByRole('button', { name: 'Copier le contenu', exact: true }).click();
    await viewer.waitForFunction(() => (window as any).payloads.some((p: any) => p.type === 'clipboard-write'));
    const copied = await viewer.evaluate(() => (window as any).payloads.filter((p: any) => p.type === 'clipboard-write').map((p: any) => p.payload.text).at(-1));
    assert.equal(copied, html);
    await viewerDialog.getByText('Contenu copié.', { exact: true }).waitFor();

    // An attachment without a path copies an explicit bounded provenance reference, never its content.
    await viewerDialog.locator(`.viewer-item[data-id="${'k'.repeat(64)}"]`).click();
    await viewerDialog.getByRole('button', { name: 'Copier la référence', exact: true }).click();
    await viewer.waitForFunction(() => (window as any).payloads.filter((p: any) => p.type === 'clipboard-write').length === 2);
    const reference = await viewer.evaluate(() => (window as any).payloads.filter((p: any) => p.type === 'clipboard-write').map((p: any) => p.payload.text).at(-1));
    assert.match(reference, /Artefact : Capture absente/);
    assert.match(reference, /Espace : Atelier/);
    assert.match(reference, /Session : Dessiner le réseau/);
    assert.match(reference, /ses_demo/);
    assert.match(reference, /msg_upload/);
    assert(!reference.includes('data:image') && !reference.includes('aGVsbG8='));
    await viewerDialog.getByText('Référence copiée.', { exact: true }).waitFor();

    // Viewer labels keep French/English parity.
    await viewer.evaluate(() => { (window as any).locale = 'en-US'; (window as any).ready(); });
    await viewerDialog.getByRole('button', { name: 'Newest', exact: true }).waitFor();
    assert.equal(await latestHint.innerText(), 'Newest per file or page title');
    assert.equal(await viewerDialog.getByRole('group', { name: 'Viewer scope' }).count(), 1);
    assert.equal(await viewerDialog.getByRole('heading', { name: 'Resources', exact: true }).count(), 1);
    await viewer.evaluate(() => { (window as any).locale = 'fr'; (window as any).ready(); });
    await viewerDialog.getByRole('button', { name: 'Plus récent', exact: true }).waitFor();
    await viewer.keyboard.press('Escape');
    await viewerFrame.waitForFunction(() => !document.querySelector('dialog')?.open);
    assert.deepEqual(viewerErrors, []);
  } finally { await viewer.close(); }

  // Focused reader: artifact only, slider navigation, annotation drawer, explicit Library switch.
  const focus = await browser.newPage({ viewport: { width: 1180, height: 800 } });
  const focusErrors: string[] = [];
  try {
    focus.on('pageerror', (error: Error) => focusErrors.push(error.message));
    await focus.addInitScript(() => { (window as any).viewerMode = true; });
    await focus.goto(server.url.href);
    const focusGuest = focus.frameLocator('#guest');
    await focusGuest.getByRole('button', { name: 'Ouvrir Carte des services', exact: true }).waitFor();
    const focusFrame = focus.frames().find((frame: any) => frame.url().includes('/panel/'))!;
    await focusFrame.waitForFunction(() => document.querySelectorAll('.artifact').length === 5);
    const focusDialog = focusGuest.locator('.viewer-dialog');
    const focusInner = focusGuest.frameLocator('.viewer-preview .page-frame');
    const focusCounter = () => focusDialog.locator('.focus-counter').innerText();
    const focusTitle = () => focusDialog.locator('#preview-title').innerText();
    const openFocus = async () => {
      await focusGuest.locator('.artifact').filter({ has: focusGuest.getByRole('button', { name: 'Ouvrir Carte des services', exact: true }) }).getByRole('button', { name: 'Plein écran', exact: true }).click();
      await focusDialog.waitFor();
      await focusInner.locator('#version').waitFor();
    };
    await openFocus();

    // Only the artifact render: no manager chrome, one frame, no preloaded siblings.
    assert.equal(await focusDialog.locator('.focus-bar').isVisible(), true);
    assert.equal(await focusDialog.locator('.viewer-toolbar').isVisible(), false);
    assert.equal(await focusDialog.locator('.viewer-list').isVisible(), false);
    assert.equal(await focusDialog.locator('.viewer-pager').isVisible(), false);
    assert.equal(await focusDialog.locator('.viewer-provenance').isVisible(), false);
    assert.equal(await focusDialog.locator('iframe').count(), 1);
    assert.equal(await focusDialog.locator('.thumbnail-frame, .mini-frame').count(), 0);
    assert.equal(await focusTitle(), 'Carte des services');
    assert.equal(await focusCounter(), '4 / 4');
    assert.equal(await focusDialog.getByRole('button', { name: 'Fermer', exact: true }).isVisible(), true);
    assert.equal(await focusDialog.getByRole('button', { name: 'Ajouter au message', exact: true }).isVisible(), true);
    assert.equal(await focusDialog.getByRole('button', { name: 'Copier le contenu', exact: true }).isVisible(), true);
    assert.equal(await focusDialog.getByRole('button', { name: 'Télécharger', exact: true }).isVisible(), true);

    // Previous/next, counter, range and keyboard Left/Right navigate the already loaded page.
    await focusDialog.getByRole('button', { name: 'Artefact précédent', exact: true }).click();
    await focusFrame.waitForFunction(() => document.querySelector('#preview-title')?.textContent?.startsWith('Rapport_'));
    assert.equal(await focusCounter(), '3 / 4');
    await focusDialog.getByRole('button', { name: 'Artefact suivant', exact: true }).click();
    await focusFrame.waitForFunction(() => document.querySelector('#preview-title')?.textContent === 'Carte des services');
    assert.equal(await focusCounter(), '4 / 4');
    await focusDialog.getByRole('button', { name: 'Fermer', exact: true }).focus();
    await focus.keyboard.press('ArrowLeft');
    await focusFrame.waitForFunction(() => document.querySelector('#preview-title')?.textContent?.startsWith('Rapport_'));
    await focus.keyboard.press('ArrowRight');
    await focusFrame.waitForFunction(() => document.querySelector('#preview-title')?.textContent === 'Carte des services');
    const slider = focusDialog.getByRole('slider', { name: 'Naviguer entre les artefacts' });
    const setSlider = (value: string) => slider.evaluate((node, next) => { (node as HTMLInputElement).value = next; node.dispatchEvent(new Event('input', { bubbles: true })); }, value);
    await setSlider('3');
    await focusFrame.waitForFunction(() => document.querySelector('#preview-title')?.textContent?.startsWith('Rapport_'));
    assert.equal(await focusCounter(), '3 / 4');
    await setSlider('4');
    await focusFrame.waitForFunction(() => document.querySelector('#preview-title')?.textContent === 'Carte des services');

    // Annotations stay reachable as a compact drawer without leaving the focused reader.
    const annotationsToggle = focusDialog.getByRole('button', { name: 'Annotations', exact: true });
    await annotationsToggle.click();
    assert.equal(await focusDialog.locator('.viewer-annotations').isVisible(), true);
    assert.equal(await focusDialog.locator('.viewer-annotations').getByRole('button', { name: 'Annoter l’artefact entier', exact: true }).isVisible(), true);
    assert.equal(await annotationsToggle.getAttribute('aria-pressed'), 'true');
    await annotationsToggle.click();
    assert.equal(await focusDialog.locator('.viewer-annotations').isVisible(), false);

    // Library is an explicit mode switch on the same artifact; Reader returns without reloading.
    await focusDialog.getByRole('button', { name: 'Parcourir les artefacts', exact: true }).click();
    assert.equal(await focusDialog.locator('.viewer-list').isVisible(), true);
    assert.equal(await focusDialog.locator('.viewer-toolbar').isVisible(), true);
    assert.equal(await focusDialog.locator('.viewer-pager').isVisible(), true);
    assert.equal(await focusDialog.locator('.focus-bar').isVisible(), false);
    assert.equal(await focusDialog.locator('.viewer-annotations').isVisible(), true);
    await focusDialog.getByRole('button', { name: 'Lecture', exact: true }).click();
    assert.equal(await focusDialog.locator('.focus-bar').isVisible(), true);
    assert.equal(await focusDialog.locator('.viewer-list').isVisible(), false);
    assert.equal(await focusTitle(), 'Carte des services');

    // 360px and both themes keep the reader chrome and preview inside the viewport.
    await focus.setViewportSize({ width: 360, height: 800 });
    assert.equal(await focusFrame.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
    assert.equal(await focusDialog.locator('.focus-bar').evaluate(node => node.scrollWidth <= node.clientWidth), true);
    const focusBox = await focusDialog.boundingBox();
    assert(focusBox && focusBox.width <= 360 && focusBox.height <= 800);
    assert.equal(await focusInner.locator('html').evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
    assert.equal(await focusDialog.getByRole('button', { name: 'Fermer', exact: true }).isVisible(), true);
    await annotationsToggle.click();
    assert.equal(await focusDialog.locator('.viewer-annotations').isVisible(), true);
    assert.equal(await focusDialog.locator('.viewer-annotations').evaluate(node => node.scrollWidth <= node.clientWidth), true);
    await annotationsToggle.click();
    await focus.evaluate(() => (window as any).ready(true));
    await focusFrame.waitForFunction(() => getComputedStyle(document.body).backgroundColor === 'rgb(250, 250, 250)');
    assert.equal(await focusDialog.locator('.focus-bar').evaluate(node => node.scrollWidth <= node.clientWidth), true);
    assert.equal(await focusInner.locator('html').evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
    await focus.evaluate(() => (window as any).ready(false));
    await focusFrame.waitForFunction(() => getComputedStyle(document.body).backgroundColor === 'rgb(23, 23, 23)');
    await focus.setViewportSize({ width: 1180, height: 800 });

    // Detail offers both modes explicitly: Full screen is the reader, Library is the manager.
    await focus.keyboard.press('Escape');
    await focusFrame.waitForFunction(() => !document.querySelector('dialog')?.open);
    await focusGuest.getByRole('button', { name: 'Ouvrir Carte des services', exact: true }).click();
    const focusDetail = focusGuest.locator('.preview-dialog');
    await focusDetail.getByRole('heading', { name: 'Carte des services', exact: true }).waitFor();
    assert.equal(await focusDetail.getByRole('button', { name: 'Plein écran', exact: true }).isVisible(), true);
    assert.equal(await focusDetail.getByRole('button', { name: 'Parcourir les artefacts', exact: true }).isVisible(), true);
    await focusDetail.getByRole('button', { name: 'Parcourir les artefacts', exact: true }).click();
    await focusDialog.waitFor();
    assert.equal(await focusDialog.locator('.viewer-list').isVisible(), true);
    await focus.keyboard.press('Escape');
    await focusDetail.getByRole('heading', { name: 'Carte des services', exact: true }).waitFor();
    await focus.keyboard.press('Escape');
    await focusFrame.waitForFunction(() => !document.querySelector('dialog')?.open);

    // A cross-session detail is outside the loaded page: 1 / 1, disabled navigation and a clear reason.
    await focusGuest.getByRole('button', { name: 'Tout', exact: true }).click();
    await focusGuest.getByRole('button', { name: 'Ouvrir Autre carte', exact: true }).waitFor();
    await focusGuest.getByRole('button', { name: 'Ouvrir Autre carte', exact: true }).click();
    const crossDetail = focusGuest.locator('.preview-dialog');
    await crossDetail.getByRole('heading', { name: 'Autre carte', exact: true }).waitFor();
    await crossDetail.getByRole('button', { name: 'Plein écran', exact: true }).click();
    await focusDialog.waitFor();
    await focusFrame.waitForFunction(() => document.querySelector('#preview-title')?.textContent === 'Autre carte');
    await focusFrame.waitForFunction(() => document.querySelector('.focus-counter')?.textContent === '1 / 1');
    assert.equal(await focusCounter(), '1 / 1');
    assert.equal(await focusDialog.locator('.focus-note').isVisible(), true);
    assert.equal(await focusDialog.locator('.focus-note').innerText(), 'Hors de la page chargée');
    assert.equal(await focusDialog.getByRole('button', { name: 'Artefact précédent', exact: true }).isDisabled(), true);
    assert.equal(await focusDialog.getByRole('button', { name: 'Artefact suivant', exact: true }).isDisabled(), true);
    assert.equal(await focusDialog.getByRole('slider', { name: 'Naviguer entre les artefacts' }).isDisabled(), true);
    await focus.keyboard.press('Escape');
    await crossDetail.getByRole('heading', { name: 'Autre carte', exact: true }).waitFor();
    await focus.keyboard.press('Escape');
    await focusFrame.waitForFunction(() => !document.querySelector('dialog')?.open);

    const focusCalls = await focus.evaluate(() => (window as any).calls);
    for (const forbidden of ['prompt', 'send', 'compose', 'attach']) assert.equal(focusCalls.includes(forbidden), false);
    assert.deepEqual(focusErrors, []);
  } finally { await focus.close(); }

  // Anchored annotations: real selection, marks, edit, reference, reopen, persistence, refusal to send.
  const notes = await browser.newPage({ viewport: { width: 1180, height: 800 } });
  const notesErrors: string[] = [];
  try {
    notes.on('pageerror', (error: Error) => notesErrors.push(error.message));
    await notes.addInitScript(() => { (window as any).viewerMode = true; });
    await notes.goto(server.url.href);
    const notesGuest = notes.frameLocator('#guest');
    await notesGuest.getByRole('button', { name: 'Ouvrir Carte des services', exact: true }).waitFor();
    let notesFrame = notes.frames().find((frame: any) => frame.url().includes('/panel/'))!;
    await notesFrame.waitForFunction(() => document.querySelectorAll('.artifact').length === 5);
    const notesDialog = notesGuest.locator('.viewer-dialog');
    const notesPanel = notesDialog.locator('.viewer-annotations');
    const notesEditor = notesPanel.locator('[data-annotation-editor="true"]');
    const notesInner = notesGuest.frameLocator('.page-frame');
    const stored = () => notes.evaluate(() => (window as any).storage);
    const annotationKeys = async () => Object.keys(await stored()).filter(key => key.startsWith('annotation:'));
    const save = async (text: string) => {
      await notesEditor.locator('textarea').fill(text);
      await notesEditor.getByRole('button', { name: 'Enregistrer', exact: true }).click();
      await notesEditor.waitFor({ state: 'detached' });
    };
    const openViewerFromCard = async () => {
      await notesGuest.locator('.artifact').filter({ has: notesGuest.getByRole('button', { name: 'Ouvrir Carte des services', exact: true }) }).getByRole('button', { name: 'Plein écran', exact: true }).click();
      await notesDialog.waitFor();
      // The annotation suite exercises the full manager; the focused drawer has its own coverage.
      await notesDialog.getByRole('button', { name: 'Parcourir les artefacts', exact: true }).click();
      await notesInner.getByRole('heading', { name: 'Réseau local' }).waitFor();
    };

    await openViewerFromCard();
    await notesPanel.getByRole('button', { name: 'Annoter l’artefact entier', exact: true }).waitFor();
    assert.equal(await notesPanel.locator('.annotation-item').count(), 0);
    assert.equal(await notesPanel.locator('[role=status]').count(), 1);

    // A real page selection reaches the panel through the vendored bridge and becomes a text anchor.
    await notesInner.locator('p').selectText();
    await notesPanel.getByRole('button', { name: 'Annoter la sélection', exact: true }).waitFor();
    await notesPanel.getByRole('button', { name: 'Annoter la sélection', exact: true }).click();
    await notesEditor.waitFor();
    assert((await notesEditor.locator('.annotation-anchor').innerText()).includes('Accès → Services → Stockage'));
    assert.equal(await notesEditor.locator('textarea').evaluate(node => node === document.activeElement), true);
    await save('Vérifier ce point.');
    await notesPanel.getByText('Annotation ajoutée.', { exact: true }).waitFor();
    assert.equal(await notesPanel.locator('.annotation-item').count(), 1);
    assert.equal(await notesPanel.locator('.annotation-anchor').innerText(), 'Ancre : « Accès → Services → Stockage »');
    assert.equal(await notesInner.locator('html').evaluate(() => (window as any).CSS?.highlights?.get('oc-chat-quote')?.size ?? 0), 1);

    // The painted mark stays visible on both page surfaces: a tinted fill and a readable underline token.
    const markColors = () => notesInner.locator('html').evaluate(() => {
      const resolve = (value: string) => { const probe = document.createElement('span'); probe.style.color = value; document.body.append(probe); const color = getComputedStyle(probe).color; probe.remove(); return color; };
      const root = getComputedStyle(document.documentElement);
      return { mark: resolve(root.getPropertyValue('--oc-quote-mark').trim()), strong: resolve(root.getPropertyValue('--oc-quote-mark-strong').trim()), rawStrong: root.getPropertyValue('--oc-quote-mark-strong').trim() };
    });
    const surface = () => notesFrame.evaluate(() => getComputedStyle(document.querySelector('.viewer-preview')!).backgroundColor);
    const darkMark = await markColors();
    assert(darkMark.rawStrong.length > 0);
    assert(contrastRatio(darkMark.mark, await surface()) >= 1.5);
    assert(contrastRatio(darkMark.strong, await surface()) >= 3);
    await notes.evaluate(() => (window as any).ready(true));
    await notesFrame.waitForFunction(() => getComputedStyle(document.body).backgroundColor === 'rgb(250, 250, 250)');
    const lightMark = await markColors();
    assert(lightMark.rawStrong.length > 0);
    assert(contrastRatio(lightMark.mark, await surface()) >= 1.5);
    assert(contrastRatio(lightMark.strong, await surface()) >= 3);
    await notes.evaluate(() => (window as any).ready(false));
    await notesFrame.waitForFunction(() => getComputedStyle(document.body).backgroundColor === 'rgb(23, 23, 23)');

    // One validated instance key per annotation, keyed by the artifact id, never by a pin.
    const [annotationKey] = await annotationKeys();
    const annotationId = annotationKey.slice('annotation:'.length);
    assert.match(annotationKey, /^annotation:[a-f0-9-]{36}$/);
    const first = (await stored())[annotationKey];
    assert.equal(first.artifactId, 'a'.repeat(64));
    assert.equal(first.kind, 'text');
    assert.equal(first.comment, 'Vérifier ce point.');
    assert.equal(first.anchor.text, 'Accès → Services → Stockage');
    assert.equal(first.anchor.start, 12);
    assert(first.anchor.prefix.endsWith('Réseau local'));
    assert(first.anchor.suffix.startsWith('Ancienne réponse'));

    // Editing keeps the anchor and records the edit.
    await notesPanel.getByRole('button', { name: 'Modifier', exact: true }).click();
    await save('Vérifier ce point, corrigé.');
    await notesPanel.getByText('Annotation modifiée.', { exact: true }).waitFor();
    assert.equal(await notesPanel.locator('.annotation-comment').innerText(), 'Vérifier ce point, corrigé.');
    assert((await stored())[annotationKey].editedAt > 0);
    assert.equal(await annotationKeys().then(keys => keys.length), 1);

    // The reference reaches the draft as a bounded chip: ids and anchor, no content, no send.
    await notesPanel.getByRole('button', { name: 'Insérer une référence', exact: true }).click();
    await notesPanel.getByText('Référence ajoutée au brouillon.', { exact: true }).waitFor();
    await notes.waitForFunction(() => (window as any).calls.includes('attach'));
    const chip = await notes.evaluate(() => (window as any).payloads.filter((p: any) => p.type === 'attach').at(-1));
    assert.equal(chip.target, 'ses_demo');
    assert.equal(chip.payload.data.artifactId, 'a'.repeat(64));
    assert.equal(chip.payload.data.annotationId, annotationId);
    assert.equal(chip.payload.data.anchor.text, 'Accès → Services → Stockage');
    assert(chip.payload.url.endsWith('annotation=' + annotationId));
    assert(!chip.payload.text.includes('<h1>') && !chip.payload.text.includes('Réseau local'));
    assert.equal(await notesDialog.count(), 1);
    const calls = await notes.evaluate(() => (window as any).calls);
    assert(!calls.some((call: string) => ['prompt', 'send', 'compose'].includes(call)));

    // Reopening an annotation reference lands on the exact artifact and reveals the anchor.
    await notes.keyboard.press('Escape');
    await notesFrame.waitForFunction(() => !document.querySelector('dialog')?.open);
    await notes.evaluate(({ id, annotationId }) => {
      const frame = document.querySelector<HTMLIFrameElement>('#guest')!;
      frame.contentWindow!.postMessage({ channel: 'openchamber.sdk', v: 1, type: 'item', payload: { item: { providerId: 'artifact-gallery', id: annotationId, title: 'Atelier', url: 'http://127.0.0.1/', data: { artifactId: id, annotationId } } } }, '*');
    }, { id: 'a'.repeat(64), annotationId });
    await notesDialog.waitFor();
    await notesPanel.locator(`.annotation-item[data-id="${annotationId}"]`).waitFor();
    assert.equal(await notesDialog.locator('#preview-title').innerText(), 'Carte des services');
    assert.equal(await notesPanel.locator('.annotation-item[data-focused="true"]').count(), 1);
    await notesInner.locator('html').evaluate(() => new Promise<void>((resolve, reject) => {
      const deadline = Date.now() + 2_000;
      const check = () => (window as any).CSS?.highlights?.has('oc-chat-quote-flash') ? resolve() : Date.now() > deadline ? reject(Error('No reveal flash')) : setTimeout(check, 20);
      check();
    }));

    // An old chip that names only the artifact keeps opening the detail view.
    await notes.keyboard.press('Escape');
    await notesFrame.waitForFunction(() => !document.querySelector('dialog')?.open);
    await notes.evaluate((id) => {
      const frame = document.querySelector<HTMLIFrameElement>('#guest')!;
      frame.contentWindow!.postMessage({ channel: 'openchamber.sdk', v: 1, type: 'item', payload: { item: { providerId: 'artifact-gallery', id: 'A-test', title: 'Carte des services', url: 'http://127.0.0.1/', data: { artifactId: id } } } }, '*');
    }, 'a'.repeat(64));
    await notesGuest.locator('.preview-dialog').getByRole('heading', { name: 'Carte des services', exact: true }).waitFor();
    assert.equal(await notesDialog.count(), 0);
    await notes.keyboard.press('Escape');
    await notesFrame.waitForFunction(() => !document.querySelector('dialog')?.open);

    // Annotations survive a panel reload: storage is instance-local and re-read on open.
    await notes.locator('#guest').evaluate((node: HTMLIFrameElement) => { node.src = node.src; });
    await notesGuest.getByRole('button', { name: 'Ouvrir Carte des services', exact: true }).waitFor();
    notesFrame = notes.frames().find((frame: any) => frame.url().includes('/panel/'))!;
    await notesFrame.waitForFunction(() => document.querySelectorAll('.artifact').length === 5);
    await openViewerFromCard();
    await notesPanel.getByText('Vérifier ce point, corrigé.', { exact: true }).waitFor();
    assert.equal(await notesPanel.locator('.annotation-item').count(), 1);

    // A lost anchor stays stored and is labelled explicitly after the page changes.
    await notesInner.locator('p').evaluate(node => { node.textContent = 'Services seulement'; });
    await notesPanel.getByRole('button', { name: 'Modifier', exact: true }).click();
    await save('Vérifier ce point, corrigé.');
    await notesPanel.getByText('Ancre introuvable dans cette version.', { exact: true }).waitFor();
    assert.equal((await annotationKeys()).length, 1);

    // Deleting takes a second, explicit click and removes only that key.
    await notesPanel.getByRole('button', { name: 'Supprimer', exact: true }).click();
    await notesPanel.getByRole('button', { name: 'Confirmer la suppression', exact: true }).click();
    await notesPanel.getByText('Annotation supprimée.', { exact: true }).waitFor();
    assert.equal((await annotationKeys()).length, 0);
    assert.equal(await notesPanel.locator('.annotation-item').count(), 0);

    // A type without text anchoring gets an explicit whole-artifact annotation, keyed to its own artifact.
    await notesDialog.locator('.viewer-item').filter({ hasText: 'Rapport_' }).click();
    await notesFrame.waitForFunction(() => document.querySelector('.viewer-preview pre') !== null);
    await notesPanel.getByRole('button', { name: 'Annoter l’artefact entier', exact: true }).click();
    assert.equal(await notesEditor.locator('.annotation-anchor').innerText(), 'Ancrage : artefact entier (type non ancrable)');
    await save('Document à relire.');
    await notesPanel.getByText('Annotation ajoutée.', { exact: true }).waitFor();
    assert.equal(await notesPanel.locator('.annotation-anchor').innerText(), 'Artefact entier');
    const [documentKey] = await annotationKeys();
    assert.equal((await stored())[documentKey].artifactId, 'f'.repeat(64));

    // An annotation stays readable when its source is unavailable, distinct from a valid artifact.
    await notesDialog.locator(`.viewer-item[data-id="${'1'.repeat(64)}"]`).click();
    await notesDialog.getByText('Fichier source introuvable.', { exact: true }).waitFor();
    await notesPanel.getByRole('button', { name: 'Annoter l’artefact entier', exact: true }).click();
    await save('Capture à retrouver.');
    await notesPanel.getByText('Annotation ajoutée.', { exact: true }).waitFor();
    assert.equal(await notesPanel.locator('.annotation-item').count(), 1);
    assert.equal(await notesDialog.getByText('Fichier source introuvable.', { exact: true }).count(), 1);

    await notesDialog.locator('.viewer-item').filter({ hasText: 'Carte des services' }).click();
    await notesInner.getByRole('heading', { name: 'Réseau local' }).waitFor();
    assert.equal(await notesPanel.locator('.annotation-item').count(), 0);

    // A selection the page cannot anchor falls back to the whole artifact with its own explicit label.
    await notesInner.locator('html').evaluate(() => {
      const range = document.createRange();
      range.setStart(document.querySelector('p')!.firstChild!, 0);
      range.setEnd(document.documentElement, document.documentElement.childNodes.length);
      const selection = getSelection()!;
      selection.removeAllRanges(); selection.addRange(range);
    });
    await notesPanel.getByRole('button', { name: 'Annoter la sélection (artefact entier)', exact: true }).waitFor();
    await notesPanel.getByRole('button', { name: 'Annoter la sélection (artefact entier)', exact: true }).click();
    assert.equal(await notesEditor.locator('.annotation-anchor').innerText(), 'Ancrage : artefact entier (sélection non ancrable)');
    await save('Sélection hors texte.');
    await notesPanel.getByText('Annotation ajoutée.', { exact: true }).waitFor();
    assert.equal(await notesPanel.locator('.annotation-anchor').innerText(), 'Artefact entier');
    assert.equal(await notesPanel.locator('.annotation-unresolved').count(), 0);

    // Creation is keyboard reachable, and the editor is marked for the refresh suspension in ticket 10.
    await notesInner.locator('html').evaluate(() => getSelection()!.removeAllRanges());
    await notesPanel.getByRole('button', { name: 'Annoter l’artefact entier', exact: true }).waitFor();
    await notesPanel.getByRole('button', { name: 'Annoter l’artefact entier', exact: true }).focus();
    await notes.keyboard.press('Enter');
    await notesEditor.waitFor();
    assert.equal(await notesEditor.locator('textarea').evaluate(node => node === document.activeElement), true);
    await notesEditor.getByRole('button', { name: 'Annuler', exact: true }).click();
    assert.equal(await notesPanel.locator('[data-annotation-editor="true"]').count(), 0);

    // French and English labels stay complete.
    await notes.evaluate(() => { (window as any).locale = 'en-US'; (window as any).ready(); });
    await notesPanel.getByRole('button', { name: 'Annotate the whole artifact', exact: true }).waitFor();
    assert.equal(await notesPanel.getByRole('heading', { name: 'Annotations', exact: true }).count(), 1);
    assert.equal(await notesPanel.getByRole('button', { name: 'Delete', exact: true }).count(), 1);
    await notes.evaluate(() => { (window as any).locale = 'fr'; (window as any).ready(); });
    await notesPanel.getByRole('button', { name: 'Annoter l’artefact entier', exact: true }).waitFor();

    // At 360px the annotations section stays full-height and tappable above the pager.
    await notes.setViewportSize({ width: 360, height: 800 });
    const narrowPanel = await notesPanel.boundingBox();
    assert(narrowPanel && narrowPanel.height > 100);
    const viewerBody = notesDialog.locator('.viewer-body');
    assert.equal(await viewerBody.evaluate(node => getComputedStyle(node).overflowY), 'auto');
    assert(await viewerBody.evaluate(node => node.scrollHeight > node.clientHeight));
    const narrowAdd = notesPanel.getByRole('button', { name: 'Annoter l’artefact entier', exact: true });
    await narrowAdd.scrollIntoViewIfNeeded();
    const hit = await narrowAdd.evaluate(node => { const rect = node.getBoundingClientRect(); const target = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2); return node === target || node.contains(target); });
    assert.equal(hit, true);
    await narrowAdd.click();
    await notesEditor.waitFor();
    await notesEditor.locator('textarea').fill('Annotation étroite.');
    await notesEditor.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await notesPanel.getByText('Annotation ajoutée.', { exact: true }).waitFor();
    assert((await notesPanel.locator('.annotation-item').count()) >= 2);
    const headBefore = await notesPanel.locator('.annotations-head').boundingBox();
    assert(headBefore);
    await notesPanel.locator('.annotation-list').evaluate(node => { node.scrollTop = node.scrollHeight; });
    const headAfter = await notesPanel.locator('.annotations-head').boundingBox();
    assert.deepEqual(headAfter, headBefore);
    await notes.setViewportSize({ width: 1180, height: 800 });

    const finalCalls = await notes.evaluate(() => (window as any).calls);
    assert(!finalCalls.some((call: string) => ['prompt', 'send', 'compose'].includes(call)));
    assert.deepEqual(notesErrors, []);
  } finally { await notes.close(); }
  // Ticket 10: pinned resources, bounded refresh, preserved view, explicit unavailability.
  const pins = await browser.newPage({ viewport: { width: 1180, height: 800 } });
  const pinErrors: string[] = [];
  try {
    pinErrors.push(...[]);
    pins.on('pageerror', (error: Error) => pinErrors.push(error.message));
    await pins.addInitScript(() => { (window as any).viewerMode = true; });
    await pins.clock.install();
    await pins.goto(server.url.href);
    const pinGuest = pins.frameLocator('#guest');
    await pinGuest.getByRole('button', { name: 'Ouvrir Carte des services', exact: true }).waitFor();
    let pinFrame = pins.frames().find((frame: any) => frame.url().includes('/panel/'))!;
    const pinCards = (count: number) => pinFrame.waitForFunction((n: number) => document.querySelectorAll('.artifact').length === n, count);
    const pinKeys = () => pins.evaluate(() => Object.keys((window as any).storage).filter(key => key.startsWith('pin:')));
    const storedPins = () => pins.evaluate(() => Object.entries((window as any).storage).filter(([key]) => key.startsWith('pin:')).map(([, value]) => value as any));
    const previewCalls = () => pins.evaluate(() => (window as any).payloads.filter((p: any) => p.type === 'service-request' && p.payload.path.startsWith('/preview?')).length);
    const cardPinButton = (title: string) => pinGuest.locator('.artifact').filter({ has: pinGuest.getByRole('button', { name: 'Ouvrir ' + title, exact: true }) }).first().locator('.pin-toggle');
    const reloadPanel = async (count = 5) => {
      await pins.locator('#guest').evaluate((node: HTMLIFrameElement) => { node.src = node.src; });
      await pinGuest.getByRole('button', { name: 'Ouvrir Carte des services', exact: true }).waitFor();
      pinFrame = pins.frames().find((frame: any) => frame.url().includes('/panel/'))!;
      await pinCards(count);
    };
    await pinCards(5);

    // Pin from a gallery card: a random local identity references the artifact, never its content.
    await cardPinButton('Carte des services').click();
    await pinFrame.waitForFunction(() => document.querySelectorAll('.pinned-item').length === 1);
    assert.equal(await cardPinButton('Carte des services').getAttribute('aria-pressed'), 'true');
    assert.equal(await pinGuest.locator('.pinned-title').innerText(), 'Carte des services');
    assert.equal((await pinKeys()).length, 1);
    const [cardPin] = await storedPins();
    assert.equal(cardPin.artifactId, items[0].id);
    assert.match(cardPin.pinId, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    assert.deepEqual(cardPin.resourceKey, { kind: 'title', value: 'Carte des services', scope: 'session', sessionId: 'ses_demo' });
    assert.equal((await pinKeys())[0], 'pin:' + cardPin.pinId);

    // The identity survives a panel reload unchanged.
    const firstKey = (await pinKeys())[0];
    await reloadPanel();
    await pinFrame.waitForFunction(() => document.querySelectorAll('.pinned-item').length === 1);
    assert.deepEqual(await pinKeys(), [firstKey]);
    assert.equal(await cardPinButton('Carte des services').getAttribute('aria-pressed'), 'true');

    // Unpin from the pinned strip removes only the pin, never the artifact or other local data.
    await pins.evaluate(() => { (window as any).storage['annotation:keep'] = { id: 'keep', artifactId: 'a'.repeat(64) }; });
    await pinGuest.locator('.pinned-item .pin-toggle').click();
    await pinFrame.waitForFunction(() => document.querySelectorAll('.pinned-item').length === 0);
    assert.deepEqual(await pinKeys(), []);
    assert(await pins.evaluate(() => Boolean((window as any).storage['annotation:keep'])));

    // Pin from the viewer, then refresh the pinned source on demand.
    const pinDialog = pinGuest.locator('.viewer-dialog');
    const openPinLibrary = async (trigger: any) => {
      await trigger.click();
      await pinDialog.waitFor();
      await pinDialog.getByRole('button', { name: 'Parcourir les artefacts', exact: true }).click();
      await pinFrame.waitForFunction(() => !document.querySelector('.viewer-list')!.hasAttribute('hidden'));
    };
    await openPinLibrary(pinGuest.locator('.artifact').filter({ has: pinGuest.getByRole('button', { name: 'Ouvrir Carte des services', exact: true }) }).getByRole('button', { name: 'Plein écran', exact: true }));
    await pinFrame.waitForFunction(() => document.querySelector('#preview-title')?.textContent === 'Carte des services');
    const inner = pinGuest.frameLocator('.viewer-preview .page-frame');
    await inner.locator('#version').waitFor();
    assert.equal(await inner.locator('#version').innerText(), 'v1');
    await pinDialog.locator('.viewer-actions .pin-toggle').click();
    await pinFrame.waitForFunction(() => !document.querySelector('.viewer-refresh')!.hasAttribute('hidden'));
    const [viewerPin] = await storedPins();
    assert.equal(viewerPin.artifactId, items[0].id);
    assert.deepEqual(viewerPin.resourceKey, { kind: 'title', value: 'Carte des services', scope: 'session', sessionId: 'ses_demo' });
    assert.match(await pinDialog.locator('.viewer-refresh-status').innerText(), /^Dernier rafraîchissement · \d{2}:\d{2}:\d{2}$/);

    // A frame-load hook (ticket 09's mark repaint seam) runs on every refresh through the display path.
    await pinFrame.evaluate(() => {
      (window as any).frameLoads = 0;
      const root = document.querySelector('.viewer-preview')!;
      const attach = () => root.querySelectorAll('iframe').forEach(frame => {
        if ((frame as any).dataset.counted) return;
        (frame as any).dataset.counted = '1';
        frame.addEventListener('load', () => { (window as any).frameLoads += 1; });
      });
      new MutationObserver(attach).observe(root, { childList: true, subtree: true }); attach();
    });
    const frameLoads = () => pinFrame.evaluate(() => (window as any).frameLoads);
    const beforeLoads = await frameLoads();

    // Scroll is read and restored through the eval bridge; zoom stays parent-owned.
    await inner.locator('body').evaluate(() => scrollTo(0, 300));
    await pinFrame.evaluate(() => { document.querySelector<HTMLElement>('.viewer-preview')!.style.transform = 'scale(.9)'; });
    await pins.evaluate(() => { (window as any).sourceVersion = 2; });
    await pinDialog.getByRole('button', { name: 'Rafraîchir la source', exact: true }).click();
    await inner.locator('#version').filter({ hasText: 'v2' }).waitFor();
    assert.equal(await frameLoads(), beforeLoads + 1);
    assert((await inner.locator('body').evaluate(() => scrollY)) >= 250);
    assert.equal(await pinFrame.evaluate(() => document.querySelector<HTMLElement>('.viewer-preview')!.style.transform), 'scale(0.9)');
    assert.match(await pinDialog.locator('.viewer-refresh-status').innerText(), /^Dernier rafraîchissement · \d{2}:\d{2}:\d{2}$/);
    assert.equal(await pinDialog.locator('.viewer-refresh-status').getAttribute('data-tone'), null);

    // A document text preview without an iframe keeps its container scroll across a pinned refresh.
    await pinDialog.locator('.viewer-item').filter({ hasText: 'Rapport_' }).click();
    await pinFrame.waitForFunction(() => document.querySelector('.viewer-preview .document-text') !== null);
    await pinDialog.locator('.viewer-actions .pin-toggle').click();
    await pinFrame.waitForFunction(() => !document.querySelector('.viewer-refresh')!.hasAttribute('hidden'));
    await pinFrame.evaluate(() => { document.querySelector<HTMLElement>('.viewer-preview')!.scrollTop = 300; });
    assert((await pinFrame.evaluate(() => document.querySelector<HTMLElement>('.viewer-preview')!.scrollTop)) >= 250);
    const beforeTextRefresh = await previewCalls();
    await pinDialog.getByRole('button', { name: 'Rafraîchir la source', exact: true }).click();
    await pins.waitForFunction(count => (window as any).payloads.filter((p: any) => p.type === 'service-request' && p.payload.path.startsWith('/preview?')).length > count, beforeTextRefresh);
    await pinFrame.waitForFunction(() => (document.querySelector('.viewer-preview') as HTMLElement)?.scrollTop >= 250);
    await pinDialog.locator('.viewer-actions .pin-toggle').click();
    await pinFrame.waitForFunction(() => document.querySelectorAll('.pinned-item').length === 1);
    await pinDialog.locator('.viewer-item').filter({ hasText: 'Carte des services' }).first().click();
    await inner.locator('#version').waitFor();

    // Atomic replacement: while the new read is in flight the frame is still entirely the old version.
    await pins.evaluate(() => { (window as any).previewDelay = 400; (window as any).sourceVersion = 3; });
    await pinDialog.getByRole('button', { name: 'Rafraîchir la source', exact: true }).click();
    await pinDialog.getByText('Rafraîchissement…', { exact: true }).waitFor();
    assert.equal(await inner.locator('#version').innerText(), 'v2');
    await inner.locator('#version').filter({ hasText: 'v3' }).waitFor();
    await pins.evaluate(() => { (window as any).previewDelay = 0; });

    // An unavailable source is explicit: the previous frame stays, labelled, and nothing is substituted.
    await pins.evaluate(() => { (window as any).previewMissing = true; });
    const beforeMissing = await previewCalls();
    await pinDialog.getByRole('button', { name: 'Rafraîchir la source', exact: true }).click();
    await pinDialog.getByText('Rafraîchissement indisponible : Fichier source introuvable.', { exact: true }).waitFor();
    assert.equal(await pinDialog.locator('.viewer-refresh-status').getAttribute('data-tone'), 'error');
    assert.equal(await previewCalls(), beforeMissing + 1);
    assert.equal(await inner.locator('#version').innerText(), 'v3');
    await pins.evaluate(() => { (window as any).previewMissing = false; });

    // An open annotation editor suspends even an explicit refresh instead of discarding the draft.
    await pinFrame.evaluate(() => { const editor = document.createElement('div'); editor.dataset.annotationEditor = 'true'; document.querySelector('.viewer-dialog')!.append(editor); });
    const beforeEditor = await previewCalls();
    await pinDialog.getByRole('button', { name: 'Rafraîchir la source', exact: true }).click();
    await pinDialog.getByText('Rafraîchissement suspendu : une annotation est en cours d’édition.', { exact: true }).waitFor();
    assert.equal(await pinDialog.locator('.viewer-refresh-status').getAttribute('data-tone'), 'warning');
    assert.equal(await previewCalls(), beforeEditor);
    await pinFrame.evaluate(() => document.querySelector('[data-annotation-editor]')!.remove());

    // Periodic refresh runs while visible, pauses when hidden, and can be disabled by preference.
    await pins.evaluate(() => { (window as any).sourceVersion = 4; });
    await pins.clock.fastForward(60_000);
    await inner.locator('#version').filter({ hasText: 'v4' }).waitFor();
    await pinFrame.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
    await pins.evaluate(() => { (window as any).sourceVersion = 5; });
    await pins.clock.fastForward(60_000);
    assert.equal(await inner.locator('#version').innerText(), 'v4');
    await pinFrame.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); });
    await pins.clock.fastForward(60_000);
    await inner.locator('#version').filter({ hasText: 'v5' }).waitFor();
    await pinFrame.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); });

    await pins.keyboard.press('Escape');
    await pinFrame.waitForFunction(() => !document.querySelector('dialog')?.open);
    await pinGuest.getByRole('button', { name: 'Réglages de la galerie' }).click();
    await pinGuest.getByRole('checkbox', { name: 'Rafraîchissement périodique des épingles' }).uncheck();
    await pins.waitForFunction(() => (window as any).storage['pin-refresh']?.periodic === false);
    await pinGuest.getByRole('button', { name: 'Fermer', exact: true }).click();
    await openPinLibrary(pinGuest.locator('.artifact').filter({ has: pinGuest.getByRole('button', { name: 'Ouvrir Carte des services', exact: true }) }).getByRole('button', { name: 'Plein écran', exact: true }));
    await pinFrame.waitForFunction(() => document.querySelector('#preview-title')?.textContent === 'Carte des services');
    const reopened = pinGuest.frameLocator('.viewer-preview .page-frame');
    await reopened.locator('#version').filter({ hasText: 'v5' }).waitFor();
    const beforeDisabled = await previewCalls();
    await pins.evaluate(() => { (window as any).sourceVersion = 6; });
    await pins.clock.fastForward(60_000);
    assert.equal(await previewCalls(), beforeDisabled);
    assert.equal(await reopened.locator('#version').innerText(), 'v5');
    await pins.keyboard.press('Escape');
    await pinFrame.waitForFunction(() => !document.querySelector('dialog')?.open);
    await reloadPanel();
    await pinGuest.getByRole('button', { name: 'Réglages de la galerie' }).click();
    assert.equal(await pinGuest.getByRole('checkbox', { name: 'Rafraîchissement périodique des épingles' }).isChecked(), false);
    await pinGuest.getByRole('button', { name: 'Fermer', exact: true }).click();

    // A pinned artifact whose source disappeared stays listed, explicit and removable.
    const longPin = pinGuest.locator('.artifact').filter({ has: pinGuest.getByRole('button', { name: /^Ouvrir Rapport_/ }) }).locator('.pin-toggle');
    await longPin.click();
    await pinFrame.waitForFunction(() => document.querySelectorAll('.pinned-item').length === 2);
    await pins.evaluate((id: string) => { (window as any).hiddenId = id; }, 'f'.repeat(64));
    await reloadPanel(4);
    await pinFrame.waitForFunction(() => document.querySelectorAll('.pinned-item').length === 2);
    const missingItem = pinFrame.locator('.pinned-item').filter({ hasText: 'Source indisponible' });
    assert.equal(await missingItem.count(), 1);
    assert.equal(await missingItem.locator('.pinned-open').isDisabled(), true);
    await missingItem.locator('.pin-toggle').click();
    await pinFrame.waitForFunction(() => document.querySelectorAll('.pinned-item').length === 1);
    assert.equal((await storedPins()).length, 1);
    await pins.evaluate(() => { (window as any).hiddenId = null; });

    // A same-title artifact in another session is not treated as the pinned resource.
    await pins.evaluate(() => (window as any).switchSession('ses_new', '/fixture'));
    await pinGuest.getByRole('button', { name: 'Ouvrir Carte des services', exact: true }).waitFor();
    await pinCards(1);
    assert.equal(await cardPinButton('Carte des services').getAttribute('aria-pressed'), 'false');
    assert.equal(await pinFrame.locator('.pinned-item').count(), 1);
    await pins.evaluate(() => (window as any).switchSession('ses_demo', '/fixture'));
    await pinGuest.getByRole('button', { name: 'Ouvrir Carte des services', exact: true }).waitFor();
    await pinCards(5);
    assert.equal(await cardPinButton('Carte des services').getAttribute('aria-pressed'), 'true');

    // A path pin follows the newest representation of its normalized path in the pin's scope.
    await pinGuest.getByRole('button', { name: 'Tout', exact: true }).click();
    await pinCards(11);
    const olderBudget = pinGuest.locator('.artifact').filter({ hasText: 'Préparer le budget prévisionnel' });
    await olderBudget.locator('.pin-toggle').click();
    await pinFrame.waitForFunction(() => document.querySelectorAll('.pinned-item').length === 2);
    const pathPin = (await storedPins()).find(pin => pin.resourceKey?.kind === 'path');
    assert.deepEqual(pathPin.resourceKey, { kind: 'path', value: '/fixture2/budget.csv', scope: 'all' });
    await openPinLibrary(olderBudget.getByRole('button', { name: 'Plein écran', exact: true }));
    await pinFrame.waitForFunction(() => document.querySelector('#preview-title')?.textContent === 'Budget.csv');
    await pinDialog.getByRole('group', { name: 'Portée du visualiseur' }).getByRole('button', { name: 'Tout', exact: true }).click();
    await pinDialog.getByRole('button', { name: 'Plus récent', exact: true }).click();
    await pinFrame.waitForFunction(() => document.querySelectorAll('.viewer-item').length > 1);
    await pinDialog.locator(`.viewer-item[data-id="${'b'.repeat(64)}"]`).click();
    await pinFrame.waitForFunction(() => document.querySelector('.viewer-provenance')?.textContent?.includes('Préparer le budget prévisionnel'));
    await pinDialog.getByRole('button', { name: 'Rafraîchir la source', exact: true }).click();
    await pinFrame.waitForFunction(() => document.querySelector('.viewer-provenance')?.textContent?.includes('Budget suivant'));
    assert.equal(await pinFrame.evaluate(() => document.querySelector('#preview-title')?.textContent), 'Budget.csv');

    // At 360px the horizontal resource list keeps a real height, and a pointer click selects a chip.
    await pins.setViewportSize({ width: 360, height: 800 });
    const listMetrics = await pinDialog.locator('.viewer-list').evaluate(node => ({ clientHeight: node.clientHeight, scrollHeight: node.scrollHeight, overflowX: getComputedStyle(node).overflowX }));
    assert(listMetrics.clientHeight >= 40);
    assert(listMetrics.scrollHeight >= listMetrics.clientHeight);
    assert.equal(listMetrics.overflowX, 'auto');
    const resourceChip = pinDialog.locator(`.viewer-item[data-id="${'a'.repeat(64)}"]`);
    await resourceChip.scrollIntoViewIfNeeded();
    const chipHit = await resourceChip.evaluate(node => { const rect = node.getBoundingClientRect(); const target = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2); return node === target || node.contains(target); });
    assert.equal(chipHit, true);
    await resourceChip.click();
    await pinFrame.waitForFunction(() => document.querySelector('#preview-title')?.textContent === 'Carte des services');

    // The viewer body ends above the pager, so actions and annotations cannot overlap it.
    const bodyBox = await pinDialog.locator('.viewer-body').boundingBox();
    const pagerBox = await pinDialog.locator('.viewer-pager').boundingBox();
    assert(bodyBox && pagerBox && bodyBox.y + bodyBox.height <= pagerBox.y + 1);
    await pinDialog.locator('.viewer-actions').scrollIntoViewIfNeeded();
    const attachHit = await pinDialog.getByRole('button', { name: 'Ajouter au message', exact: true }).evaluate(node => { const rect = node.getBoundingClientRect(); const target = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2); return node === target || node.contains(target); });
    assert.equal(attachHit, true);
    await pins.keyboard.press('Escape');
    await pinFrame.waitForFunction(() => !document.querySelector('dialog')?.open);

    // The restored pinned strip keeps chips, ellipsis and the pressed state at 360px in both themes.
    const longDocument = pinGuest.locator('.artifact').filter({ has: pinGuest.getByRole('button', { name: /^Ouvrir Rapport_/ }) }).locator('.pin-toggle');
    await longDocument.click();
    await pinFrame.waitForFunction(() => document.querySelectorAll('.pinned-item').length === 3);
    const pinnedStyles = () => pinFrame.evaluate(() => {
      const item = document.querySelector('.pinned-item')!;
      const open = getComputedStyle(item.querySelector('.pinned-open')!);
      const title = getComputedStyle(item.querySelector('.pinned-title')!);
      const meta = getComputedStyle(item.querySelector('.pinned-meta')!);
      const toggle = getComputedStyle(item.querySelector('.pin-toggle')!);
      return { radius: open.borderRadius, maxWidth: open.maxWidth, ellipsis: title.textOverflow, whiteSpace: title.whiteSpace, metaSize: meta.fontSize, toggleBg: toggle.backgroundColor, toggleColor: toggle.color, toggleRadius: toggle.borderRadius };
    });
    const fits = () => pinFrame.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
    const darkPinned = await pinnedStyles();
    assert.equal(await fits(), true);
    assert.notEqual(darkPinned.radius, '0px');
    assert.notEqual(darkPinned.maxWidth, 'none');
    assert.equal(darkPinned.ellipsis, 'ellipsis');
    assert.equal(darkPinned.whiteSpace, 'nowrap');
    assert.equal(darkPinned.metaSize, '12px');
    assert.notEqual(darkPinned.toggleRadius, '0px');
    assert(contrastRatio(darkPinned.toggleBg, darkPinned.toggleColor) >= 4.5);
    await pins.emulateMedia({ reducedMotion: 'reduce' });
    await pins.evaluate(() => (window as any).ready(true));
    await pinFrame.waitForFunction(() => getComputedStyle(document.body).backgroundColor === 'rgb(250, 250, 250)');
    const lightPinned = await pinnedStyles();
    assert.equal(await fits(), true);
    assert(contrastRatio(lightPinned.toggleBg, lightPinned.toggleColor) >= 4.5);
    await pinFrame.locator('.pinned-item').first().locator('.pinned-open').click();
    await pinFrame.waitForFunction(() => document.querySelector('#preview-title')?.textContent?.startsWith('Rapport_'));
    await pins.keyboard.press('Escape');
    await pinFrame.waitForFunction(() => !document.querySelector('dialog')?.open);
    await pins.evaluate(() => (window as any).ready(false));
    await pinFrame.waitForFunction(() => getComputedStyle(document.body).backgroundColor === 'rgb(23, 23, 23)');
    await pins.setViewportSize({ width: 1180, height: 800 });

    // Pins, refreshes and unpins never send anything to the model and never touch annotations.
    const calls = await pins.evaluate(() => (window as any).calls);
    for (const forbidden of ['prompt', 'send', 'compose', 'attach']) assert.equal(calls.includes(forbidden), false);
    assert(await pins.evaluate(() => Boolean((window as any).storage['annotation:keep'])));
    assert.deepEqual(pinErrors, []);
  } finally { await pins.close(); }
  // Panel-only compact pinned preview: one mini render, chip selection, refresh, maximize, unpin and reload.
  const miniPage = await browser.newPage({ viewport: { width: 1180, height: 800 } });
  const miniErrors: string[] = [];
  try {
    miniPage.on('pageerror', (error: Error) => miniErrors.push(error.message));
    await miniPage.addInitScript(() => { (window as any).viewerMode = true; (window as any).surface = 'panel'; });
    await miniPage.clock.install();
    await miniPage.goto(server.url.href);
    const miniGuest = miniPage.frameLocator('#guest');
    await miniGuest.getByRole('button', { name: 'Ouvrir Carte des services', exact: true }).waitFor();
    let miniFrame = miniPage.frames().find((frame: any) => frame.url().includes('/panel/'))!;
    const miniCards = (count: number) => miniFrame.waitForFunction((n: number) => document.querySelectorAll('.artifact').length === n, count);
    const miniTitle = () => miniGuest.locator('.mini-title').innerText();
    const miniFrames = () => miniFrame.evaluate(() => ({ mini: document.querySelectorAll('.mini-frame').length, thumbs: document.querySelectorAll('.thumbnail-frame').length, total: document.querySelectorAll('.thumbnail-frame, .mini-frame').length }));
    const cardPin = async (label: string | RegExp) => {
      const card = miniGuest.locator('.artifact').filter({ has: miniGuest.getByRole('button', { name: label, exact: true }) }).first();
      await card.locator('.overflow-trigger').click();
      await miniGuest.getByRole('menuitem', { name: 'Épingler', exact: true }).click();
    };
    await miniCards(5);
    assert.equal(await miniGuest.locator('.mini').isHidden(), true);

    // Pinning in the panel opens exactly one compact preview above the list.
    await cardPin('Ouvrir Carte des services');
    await miniFrame.waitForFunction(() => document.querySelector('.mini .mini-frame') !== null);
    assert.equal(await miniGuest.locator('.mini').isVisible(), true);
    assert.equal(await miniTitle(), 'Carte des services');
    assert.equal(await miniGuest.locator('.mini .pin-toggle').getAttribute('aria-pressed'), 'true');
    const firstFrames = await miniFrames();
    assert.equal(firstFrames.mini, 1);
    assert(firstFrames.thumbs <= 5);
    assert(firstFrames.total <= 6);
    // The adaptive inset sits on the preview container, so the HTML body keeps its own layout.
    const containerPadding = async (selector: string) => miniGuest.locator(selector).first().evaluate(node => ({ top: parseFloat(getComputedStyle(node).paddingTop), overflow: node.scrollWidth <= node.clientWidth }));
    const thumbPad = await containerPadding('.thumbnail'), miniPad = await containerPadding('.mini-preview');
    assert(thumbPad.top > 0 && thumbPad.top <= 16);
    assert.equal(await miniGuest.locator('.thumbnail').first().evaluate(node => getComputedStyle(node).overflowX), 'hidden');
    assert(miniPad.top > 0 && miniPad.top <= 16 && miniPad.overflow);
    await miniPage.screenshot({ path: join(output, 'panel-mini.png') });

    // A second pin selects its own mini preview; a chip switches back without forcing full screen.
    await cardPin(/^Ouvrir Rapport_/);
    await miniFrame.waitForFunction(() => document.querySelector('.mini-title')?.textContent?.startsWith('Rapport_'));
    assert.equal(await miniGuest.locator('.viewer-dialog').count(), 0);
    await miniGuest.locator('.pinned-item').filter({ hasText: 'Carte des services' }).locator('.pinned-open').click();
    await miniFrame.waitForFunction(() => document.querySelector('.mini-title')?.textContent === 'Carte des services');
    assert.equal(await miniGuest.locator('.pinned-item').filter({ hasText: 'Carte des services' }).locator('.pinned-open').getAttribute('aria-pressed'), 'true');
    assert.equal(await miniGuest.locator('.viewer-dialog').count(), 0);

    // Explicit refresh re-reads the pinned source through the existing display path.
    await miniPage.evaluate(() => { (window as any).sourceVersion = 2; });
    await miniGuest.locator('.mini').getByRole('button', { name: 'Rafraîchir la source', exact: true }).click();
    await miniGuest.frameLocator('.mini-frame').locator('#version').filter({ hasText: 'v2' }).waitFor();
    assert.match(await miniGuest.locator('.mini-status').innerText(), /^Dernier rafraîchissement · \d{2}:\d{2}$/);

    // Maximize opens the existing immersive viewer and closing it keeps the mini preview.
    await miniGuest.locator('.mini').getByRole('button', { name: 'Plein écran', exact: true }).click();
    await miniFrame.waitForFunction(() => document.querySelector('#preview-title')?.textContent === 'Carte des services');
    assert.equal(await miniGuest.locator('.viewer-dialog').count(), 1);
    await miniPage.keyboard.press('Escape');
    await miniFrame.waitForFunction(() => !document.querySelector('dialog')?.open);
    assert.equal(await miniGuest.locator('.mini').isVisible(), true);

    // Unpinning the selected artifact hides the preview; the other pin stays listed.
    await miniGuest.locator('.mini .pin-toggle').click();
    await miniFrame.waitForFunction(() => document.querySelector('.mini')!.hasAttribute('hidden'));
    assert.equal(await miniGuest.locator('.pinned-item').count(), 1);

    // A panel reload selects the first valid pin and restores one mini preview.
    await miniPage.locator('#guest').evaluate((node: HTMLIFrameElement) => { node.src = node.src; });
    await miniGuest.locator('.artifact').first().waitFor();
    miniFrame = miniPage.frames().find((frame: any) => frame.url().includes('/panel/'))!;
    await miniFrame.waitForFunction(() => document.querySelector('.mini-title')?.textContent?.startsWith('Rapport_'));
    assert.equal(await miniGuest.locator('.mini').isVisible(), true);
    // The first valid pin is a document here: its mini preview is bounded text, not a frame.
    assert.equal(await miniGuest.locator('.mini-preview .document-text').count(), 1);
    const reloadedFrames = await miniFrames();
    assert(reloadedFrames.thumbs <= 5);
    assert(reloadedFrames.total <= 6);

    // 360px: the bounded preview fits without horizontal overflow.
    await cardPin('Ouvrir Carte des services');
    await miniFrame.waitForFunction(() => document.querySelector('.mini-title')?.textContent === 'Carte des services');
    await miniPage.setViewportSize({ width: 360, height: 800 });
    await miniFrame.waitForFunction(() => document.querySelector('.mini .mini-frame') !== null);
    assert.equal(await miniFrame.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
    const previewBox = (await miniGuest.locator('.mini-preview').boundingBox())!;
    const frameBox = (await miniGuest.locator('.mini-frame').boundingBox())!;
    assert(previewBox.width <= 360);
    assert(frameBox.width <= previewBox.width + 1);
    assert(previewBox.height >= 200 && previewBox.height <= 260);
    // At 360px the reader inset narrows, the HTML body stays unpadded and nothing overflows.
    await miniGuest.locator('.mini').getByRole('button', { name: 'Plein écran', exact: true }).click();
    await miniFrame.waitForFunction(() => document.querySelector('#preview-title')?.textContent === 'Carte des services');
    await miniGuest.frameLocator('.viewer-preview .page-frame').locator('#version').waitFor();
    const viewerPad = await containerPadding('.viewer-preview');
    assert(viewerPad.top > 0 && viewerPad.top <= 8 && viewerPad.overflow);
    assert.equal(await miniGuest.frameLocator('.viewer-preview .page-frame').locator('body').evaluate(node => getComputedStyle(node).paddingTop), '0px');
    assert.equal(await miniFrame.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
    await miniPage.keyboard.press('Escape');
    await miniFrame.waitForFunction(() => !document.querySelector('dialog')?.open);

    // No pin, chip, refresh or maximize action sent anything to the model.
    const miniCalls = await miniPage.evaluate(() => (window as any).calls);
    for (const forbidden of ['prompt', 'send', 'compose', 'attach']) assert.equal(miniCalls.includes(forbidden), false);
    assert.deepEqual(miniErrors, []);
  } finally { await miniPage.close(); }
  // Combined contract: pinned refresh and anchored annotations on the same viewer.
  const both = await browser.newPage({ viewport: { width: 1180, height: 800 } });
  const bothErrors: string[] = [];
  try {
    await both.addInitScript(() => { (window as any).viewerMode = true; });
    await both.clock.install();
    await both.goto(server.url.href);
    const bothGuest = both.frameLocator('#guest');
    await bothGuest.getByRole('button', { name: 'Ouvrir Carte des services', exact: true }).waitFor();
    const bothFrame = both.frames().find((frame: any) => frame.url().includes('/panel/'))!;
    await bothFrame.waitForFunction(() => document.querySelectorAll('.artifact').length === 5);
    const bothDialog = bothGuest.locator('.viewer-dialog');
    const bothPanel = bothDialog.locator('.viewer-annotations');
    const bothEditor = bothPanel.locator('[data-annotation-editor="true"]');
    const bothInner = bothGuest.frameLocator('.page-frame');
    const marks = () => bothInner.locator('html').evaluate(() => (window as any).CSS?.highlights?.get('oc-chat-quote')?.size ?? 0);
    const previewCalls = () => both.evaluate(() => (window as any).payloads.filter((p: any) => p.type === 'service-request' && p.payload.path.startsWith('/preview?')).length);
    const annotationKeys = () => both.evaluate(() => Object.keys((window as any).storage).filter(key => key.startsWith('annotation:')));
    const pinRecords = () => both.evaluate(() => Object.keys((window as any).storage).filter(key => key.startsWith('pin:')).map(key => (window as any).storage[key]));

    await bothGuest.locator('.artifact').filter({ has: bothGuest.getByRole('button', { name: 'Ouvrir Carte des services', exact: true }) }).getByRole('button', { name: 'Plein écran', exact: true }).click();
    await bothDialog.waitFor();
    await bothDialog.getByRole('button', { name: 'Parcourir les artefacts', exact: true }).click();
    await bothInner.getByRole('heading', { name: 'Réseau local' }).waitFor();
    await bothPanel.getByRole('button', { name: 'Annoter l’artefact entier', exact: true }).waitFor();

    // A real selection becomes an anchored annotation with one painted mark.
    await bothInner.locator('.oc-box p').selectText();
    await bothPanel.getByRole('button', { name: 'Annoter la sélection', exact: true }).click();
    await bothEditor.waitFor();
    await bothEditor.locator('textarea').fill('Suivre ce point après rafraîchissement.');
    await bothEditor.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await bothEditor.waitFor({ state: 'detached' });
    assert.equal(await bothPanel.locator('.annotation-item').count(), 1);
    assert.equal(await marks(), 1);

    // Pin the displayed artifact from the same viewer.
    await bothDialog.locator('.viewer-actions .pin-toggle').click();
    await bothFrame.waitForFunction(() => !document.querySelector('.viewer-refresh')!.hasAttribute('hidden'));
    assert.equal((await pinRecords()).length, 1);

    // A pin refresh goes through the display path: the new frame load repaints the existing mark.
    await both.evaluate(() => { (window as any).sourceVersion = 2; });
    await bothDialog.getByRole('button', { name: 'Rafraîchir la source', exact: true }).click();
    await bothInner.locator('#version').filter({ hasText: 'v2' }).waitFor();
    await bothFrame.waitForFunction(() => document.querySelectorAll('.annotation-item').length === 1);
    assert.equal(await marks(), 1);
    assert.equal(await bothPanel.locator('.annotation-unresolved').count(), 0);
    assert.equal((await annotationKeys()).length, 1);

    // A version without the quoted text keeps the annotation stored and labels the anchor.
    await both.evaluate(() => { (window as any).sourceVersion = 3; });
    await bothDialog.getByRole('button', { name: 'Rafraîchir la source', exact: true }).click();
    await bothInner.locator('#version').filter({ hasText: 'v3' }).waitFor();
    await bothPanel.getByText('Ancre introuvable dans cette version.', { exact: true }).waitFor();
    assert.equal(await marks(), 0);
    assert.equal((await annotationKeys()).length, 1);

    // An open annotation editor pauses periodic refresh, and closing it resumes.
    await bothPanel.getByRole('button', { name: 'Modifier', exact: true }).click();
    await bothEditor.waitFor();
    await both.evaluate(() => { (window as any).sourceVersion = 4; });
    const beforeEditor = await previewCalls();
    await both.clock.fastForward(60_000);
    assert.equal(await previewCalls(), beforeEditor);
    assert.equal(await bothInner.locator('#version').innerText(), 'v3');
    await bothEditor.getByRole('button', { name: 'Annuler', exact: true }).click();
    await bothEditor.waitFor({ state: 'detached' });
    await both.clock.fastForward(60_000);
    await bothInner.locator('#version').filter({ hasText: 'v4' }).waitFor();
    assert.equal(await marks(), 0);

    // Unpin and re-pin keep the annotations readable in both the pinned and the unpinned view.
    await bothDialog.locator('.viewer-actions .pin-toggle').click();
    await bothFrame.waitForFunction(() => document.querySelector('.viewer-refresh')!.hasAttribute('hidden'));
    assert.equal((await pinRecords()).length, 0);
    assert.equal((await annotationKeys()).length, 1);
    assert.equal(await bothPanel.locator('.annotation-item').count(), 1);
    await bothDialog.locator('.viewer-actions .pin-toggle').click();
    await bothFrame.waitForFunction(() => !document.querySelector('.viewer-refresh')!.hasAttribute('hidden'));
    const [repinned] = await pinRecords();
    assert.equal(repinned.artifactId, 'a'.repeat(64));
    assert.equal(await bothPanel.locator('.annotation-item').count(), 1);
    assert.equal(await bothPanel.getByText('Ancre introuvable dans cette version.', { exact: true }).count(), 1);

    // No pin or annotation action sent model content.
    const bothCalls = await both.evaluate(() => (window as any).calls);
    for (const forbidden of ['prompt', 'send', 'compose', 'attach']) assert.equal(bothCalls.includes(forbidden), false);
    assert.deepEqual(bothErrors, []);
  } finally { await both.close(); }

  // A failed preference write is retried once and reported instead of silently lost.
  const faultPage = await browser.newPage();
  const faultErrors: string[] = [];
  try {
    faultPage.on('pageerror', (error: Error) => faultErrors.push(error.message));
    await faultPage.addInitScript(() => { (window as any).storageFault = 'preferences'; });
    await faultPage.goto(server.url.href);
    const faultGuest = faultPage.frameLocator('#guest');
    await faultGuest.getByRole('button', { name: 'Ouvrir Carte des services', exact: true }).waitFor();
    await faultGuest.getByRole('button', { name: 'Réglages de la galerie' }).click();
    await faultGuest.getByRole('checkbox', { name: 'Icônes des projets' }).uncheck();
    await faultGuest.getByText('Réglages non enregistrés : ils restent actifs pour cette ouverture.', { exact: true }).waitFor();
    const attempts = await faultPage.evaluate(() => (window as any).payloads.filter((p: any) => p.type === 'storage' && p.payload.key === 'preferences' && p.payload.op === 'set').length);
    assert(attempts >= 2);
    assert.equal(await faultPage.evaluate(() => (window as any).preferences), null);
    assert.deepEqual(faultErrors, []);
  } finally { await faultPage.close(); }

  // Work Status section: one compact pinned preview, no gallery mount and no index scan.
  const statusPin = crypto.randomUUID();
  for (const pinned of [true, false]) {
    const status = await browser.newPage({ viewport: { width: 360, height: 800 } });
    const statusErrors: string[] = [];
    try {
      status.on('pageerror', (error: Error) => statusErrors.push(error.message));
      const query = new URLSearchParams({ surface: 'status' });
      if (pinned) { query.set('pin', statusPin); query.set('artifact', items[0].id); query.set('created', String(Date.now())); }
      await status.goto(server.url.href + '?' + query);
      const statusGuest = status.frameLocator('#guest');
      await statusGuest.locator('.status').waitFor();
      const statusFrame = status.frames().find((frame: any) => frame.url().includes('/panel/'))!;
      const servicePaths = () => status.evaluate(() => (window as any).payloads.filter((p: any) => p.type === 'service-request').map((p: any) => p.payload.path));
      const heights = () => status.evaluate(() => (window as any).payloads.filter((p: any) => p.type === 'resize').map((p: any) => p.payload.height));
      assert.equal(await statusGuest.locator('.toolbar, .gallery-layout, .artifact, .pinned, .mini').count(), 0);
      if (pinned) {
        await statusGuest.locator('.status-preview .mini-frame').waitFor();
        assert.equal(await statusGuest.locator('.status-title').innerText(), items[0].title);
        assert.equal(await statusGuest.locator('.status-preview iframe').count(), 1);
        const statusPad = await statusGuest.locator('.status-preview').evaluate(node => ({ top: parseFloat(getComputedStyle(node).paddingTop), overflow: node.scrollWidth <= node.clientWidth }));
        assert(statusPad.top > 0 && statusPad.top <= 8 && statusPad.overflow);
        assert.equal(await statusGuest.frameLocator('.status-preview iframe').locator('body').evaluate(node => getComputedStyle(node).paddingTop), '0px');
        const paths = await servicePaths();
        assert(paths.some(path => path.startsWith('/item?id=')));
        assert(paths.some(path => path.startsWith('/preview?id=')));
        assert.equal(paths.some(path => path.startsWith('/index')), false);
        assert.equal(paths.some(path => path.startsWith('/cache') || path.startsWith('/sync')), false);
        const sizes = await heights();
        assert(sizes.length > 0 && sizes.every(height => height >= 24 && height <= 320));
        await statusGuest.getByRole('button', { name: 'Ouvrir la galerie', exact: true }).click();
        await status.waitForFunction(() => (window as any).payloads.some((p: any) => p.type === 'open-surface'));
        assert.equal(await status.evaluate(() => (window as any).payloads.find((p: any) => p.type === 'open-surface').payload.surfaceId), 'plugin:artifact-gallery');
        // A theme change reloads only the status preview.
        const before = (await servicePaths()).filter(path => path.startsWith('/preview?id=')).length;
        await status.evaluate(() => (window as any).ready(true));
        await status.waitForFunction((count: number) => (window as any).payloads.filter((p: any) => p.type === 'service-request' && p.payload.path.startsWith('/preview?id=')).length > count, before);
        await statusGuest.frameLocator('.status-preview iframe').locator('html').evaluate(node => new Promise<void>(resolve => {
          const check = () => getComputedStyle(node).color === 'rgb(34, 34, 34)' ? resolve() : requestAnimationFrame(check); check();
        }));
      } else {
        await statusGuest.getByText('Épingle un artefact dans la galerie pour le garder ici.', { exact: true }).waitFor();
        assert.equal(await statusGuest.locator('.status-preview').isVisible(), false);
        assert.equal(await statusGuest.locator('.status-preview iframe').count(), 0);
        const paths = await servicePaths();
        assert.equal(paths.some(path => path.startsWith('/index')), false);
        assert.equal(paths.some(path => path.startsWith('/item')), false);
        await status.evaluate(() => { (window as any).locale = 'en-US'; (window as any).ready(); });
        await statusGuest.getByText('Pin an artifact in the gallery to keep it here.', { exact: true }).waitFor();
        assert.equal(await statusGuest.getByRole('button', { name: 'Open gallery', exact: true }).count(), 1);
        await statusGuest.getByRole('button', { name: 'Open gallery', exact: true }).click();
        await status.waitForFunction(() => (window as any).payloads.some((p: any) => p.type === 'open-surface'));
      }
      assert.equal(await statusFrame.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
      assert.equal(await statusGuest.locator('.status').evaluate(node => node.scrollWidth <= node.clientWidth), true);
      assert.deepEqual(statusErrors, []);
    } finally { await status.close(); }
  }
  // Adaptive preview inset: portrait, landscape and desktop, for an image and a full-width HTML render.
  const pad = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const padErrors: string[] = [];
  try {
    pad.on('pageerror', (error: Error) => padErrors.push(error.message));
    await pad.goto(server.url.href + '?padding=1');
    const padGuest = pad.frameLocator('#guest');
    await padGuest.getByRole('button', { name: 'Ouvrir Full width', exact: true }).waitFor();
    const padFrame = pad.frames().find((frame: any) => frame.url().includes('/panel/'))!;
    await padFrame.waitForFunction(() => document.querySelectorAll('.artifact').length === 2);
    const paddingOf = (selector: string) => padGuest.locator(selector).first().evaluate(node => ({ top: parseFloat(getComputedStyle(node).paddingTop), overflow: node.scrollWidth <= node.clientWidth }));
    const openFull = async (title: string) => {
      await padGuest.locator('.artifact').filter({ has: padGuest.getByRole('button', { name: 'Ouvrir ' + title, exact: true }) }).getByRole('button', { name: 'Plein écran', exact: true }).click();
      await padGuest.locator('.viewer-dialog').getByRole('heading', { name: title, exact: true }).waitFor();
    };
    const closeViewer = async () => { await padGuest.locator('.viewer-dialog').getByRole('button', { name: 'Fermer', exact: true }).click(); await padFrame.waitForFunction(() => !document.querySelector('dialog')?.open); };
    const htmlMetrics = () => padGuest.frameLocator('.viewer-preview .page-frame').locator('html').evaluate(node => {
      const doc = node.ownerDocument;
      return { bodyPadding: getComputedStyle(doc.body).paddingTop, scrollWidth: doc.documentElement.scrollWidth, clientWidth: doc.documentElement.clientWidth, scrollHeight: doc.documentElement.scrollHeight, clientHeight: doc.documentElement.clientHeight, wide: doc.querySelector<HTMLElement>('.wide')!.getBoundingClientRect().width, viewport: doc.documentElement.clientWidth };
    });
    const imageMetrics = () => padGuest.locator('.viewer-preview').evaluate(node => {
      const image = node.querySelector('img')!, box = node.getBoundingClientRect(), imageBox = image.getBoundingClientRect(), pad = parseFloat(getComputedStyle(node).paddingTop);
      return { pad, inside: imageBox.left >= box.left + pad - 1 && imageBox.right <= box.right - pad + 1 && imageBox.top >= box.top + pad - 1 && imageBox.bottom <= box.bottom - pad + 1, overflow: node.scrollWidth <= node.clientWidth };
    });
    const sizes: Record<string, { thumb: number; reader: number }> = {};
    for (const [name, width, height] of [['desktop', 1440, 900], ['landscape', 800, 360], ['portrait', 360, 800]] as const) {
      await pad.setViewportSize({ width, height });
      await padFrame.waitForFunction(() => document.querySelectorAll('.artifact').length === 2);
      await openFull('Full width');
      await padGuest.frameLocator('.viewer-preview .page-frame').locator('.wide').waitFor();
      const readerPad = await paddingOf('.viewer-preview');
      const html = await htmlMetrics();
      assert(readerPad.top > 0 && readerPad.overflow, `${name}: reader inset`);
      assert.equal(html.bodyPadding, '0px', `${name}: HTML body padding must stay untouched`);
      assert(html.scrollWidth <= html.clientWidth, `${name}: HTML horizontal overflow`);
      assert.equal(Math.round(html.wide), Math.round(html.viewport), `${name}: full-width layout`);
      assert(html.scrollHeight > html.clientHeight, `${name}: HTML scroll height`);
      await padGuest.frameLocator('.viewer-preview .page-frame').locator('html').evaluate(node => node.ownerDocument.defaultView!.scrollTo(0, 200));
      assert((await padGuest.frameLocator('.viewer-preview .page-frame').locator('html').evaluate(node => node.ownerDocument.defaultView!.scrollY)) > 0, `${name}: HTML scrolls`);
      await closeViewer();
      await openFull('Wide image');
      await padGuest.locator('.viewer-preview img').waitFor();
      const image = await imageMetrics();
      assert(image.pad > 0 && image.inside && image.overflow, `${name}: image inset/contain`);
      await closeViewer();
      const thumb = await paddingOf('.thumbnail');
      assert(thumb.top > 0 && thumb.top <= 10, `${name}: thumbnail inset (${thumb.top}px)`);
      assert.equal(await padGuest.locator('.thumbnail').first().evaluate(node => getComputedStyle(node).overflowX), 'hidden', `${name}: thumbnail clips its scaled frame`);
      sizes[name] = { thumb: thumb.top, reader: readerPad.top };
    }
    assert(sizes.portrait.reader < sizes.desktop.reader, 'portrait reader inset must be smaller than desktop');
    assert(sizes.landscape.reader < sizes.desktop.reader, 'landscape reader inset must be smaller than desktop');
    assert(sizes.portrait.thumb <= sizes.desktop.thumb + 1, 'portrait thumbnail inset must not exceed desktop');
    assert.deepEqual(padErrors, []);
  } finally { await pad.close(); }
  console.log('Browser checks passed: native text sizes, loaded Geist, live color/font/radius tokens, locale inheritance and persisted override, translated errors, source isolation, saved answer, expired submit, scopes, cross-space attachment, chip reopening, filters, manual settings, navigation, desktop/mobile overflow, type-adaptive copy, download, missing-source refusal, clipboard refusal, concise menus, inline icons, host-style toolbar icons, badge in the metadata row, 360px placeholder clearance, clearer newest label and helper, keyboard focus restoration, reduced motion, live announcements, long titles, preference-write retry, focused reader with single-frame preview, slider/keyboard navigation, annotation drawer and explicit Library switch, library latest grouping, viewer filter persistence, unavailable-source refusal, detail restore, viewer actions, narrow viewer layout, provenance reference copy without content, anchored annotation create/edit/delete, painted marks with light/dark contrast, 360px annotation controls and geometry, bounded reference without send, reopen at anchor, old-chip compatibility, annotation persistence, explicit whole-artifact fallback, unresolved-anchor label and FR/EN parity, pinned identity and persistence, cross-session pin isolation, newest path re-resolution, panel-only pinned mini preview with chip selection, refresh, maximize, unpin, reload persistence, five-thumbnail frame budget and 360px fit, adaptive preview inset at portrait, landscape and desktop without overflow, Work Status pinned preview with no index scan, height cap and open action, restored pinned strip styling and 360px fit in both themes, mobile resource list height and pointer selection, viewer actions/annotations above the pager, refresh error/warning tones and second-granularity timestamps, bounded on-demand/periodic refresh, pause while hidden or editing, disabled preference, atomic replacement, preserved iframe and document-text scroll with zoom, unavailable pinned source, no send, and the combined pin-refresh/annotation contract.');
} finally {
  // Edge headless can leave browser.close() pending under parallel load; bound cleanup so the run exits.
  await Promise.race([browser.close(), Bun.sleep(2000)]); server.stop(true);
}
process.exit(0);

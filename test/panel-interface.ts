// Compiled panel, using the SDK guest policy and synthetic data only.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { guestFramePolicy } from '@openchamber/sdk';

const root = resolve(import.meta.dir, '..');
const output = resolve(process.env.GALLERY_TEST_OUTPUT ?? join(root, 'test-results/panel-interface'));
const before = process.env.GALLERY_PANEL_BEFORE;
const { chromium } = await import(process.env.PLAYWRIGHT_PATH!);
await mkdir(output, { recursive: true });

const makeArtifact = (i: number) => ({
  id: i.toString(16).padStart(64, '0'), title: i === 1 ? 'Carte de validation du réseau local' : `Plan de l’atelier ${i}`,
  kind: 'page', format: 'HTML', projectId: 'unknown', projectName: 'Sources non classées', spaceKind: 'unknown',
  sessionTitle: 'Préparer l’atelier', sessionId: 'ses_fixture', messageId: `msg_${i}`, directory: '/fixture',
  createdAt: Date.UTC(2026, 11, 23, 14, 51) - i * 1000, origin: 'render.page',
});
const theme = { mode: 'light', tokens: {
  background: '#efefef', elevated: '#fff', foreground: '#222', elevatedForeground: '#222',
  muted: '#575757', mutedSurface: '#e5e5e5', subtle: '#eee', border: '#ccc',
  hover: '#e6e2df', active: '#d9d4d0', selection: '#e3ded9', selectionForeground: '#222',
  focus: '#82532b', primary: '#82532b', primaryForeground: '#fff', primaryText: '#82532b',
  success: '#157042', warning: '#80541e', error: '#ac2721', info: '#365f80',
  successText: '#157042', warningText: '#80541e', errorText: '#ac2721', infoText: '#365f80',
  font: '"Geist Sans",sans-serif', mono: 'monospace', radius: '9px',
} };
const html = `<h1>Carte de validation</h1><p>Le nouveau réseau de l’atelier est prêt à relire.</p><div class="oc-box"><strong>Accès → Services → Archivage</strong><div class="oc-bar" style="--value:66%"></div></div>`;
const scenes = {
  '01-index': ['incomplete'],
  '02-states': ['collecting', 'empty', 'incomplete-empty', 'failure'],
  '03-preview': ['temporary', 'deleted'],
  '04-detail': ['detail'],
  '05-list': ['row'],
  '06-words': ['words-filter', 'words-detail'],
  '07-pages': ['one-page', 'many-pages'],
};
const labels: Record<string, string> = {
  incomplete: 'Index incomplet', collecting: 'Lecture en cours', empty: 'Session vide',
  'incomplete-empty': 'Session sans artefact indexé', failure: 'Lecture en échec',
  temporary: 'Panne passagère', deleted: 'Source supprimée', detail: 'Détail et provenance', row: 'Liste et commandes',
  'words-filter': 'Filtre et projet', 'words-detail': 'Commande du détail', 'one-page': 'Une page', 'many-pages': 'Plusieurs pages',
};
const shell = (source: string, scene: string) => `<!doctype html><meta charset="utf-8"><style>body{margin:0}iframe{display:block;width:100%;height:100vh;border:0}</style><iframe src="${source}" sandbox="allow-scripts"></iframe><script>
const frame = document.querySelector('iframe');
const session = { id: 'ses_fixture', title: 'Préparer l’atelier', busy: false };
const scenario = ${JSON.stringify(scene)}, store = new Map([['preferences', { automatic: false }]]);
window.recover = false;
window.addEventListener('message', async event => {
  const m = event.data;
  if (event.source !== frame.contentWindow || m.channel !== 'openchamber.sdk') return;
  const post = (message) => frame.contentWindow.postMessage({ channel:'openchamber.sdk', v:1, ...message }, '*');
  if (m.type === 'hello') { post({ type:'ready', payload:{ theme:${JSON.stringify(theme)}, locale:'fr', directory:'/fixture', session, surface:'panel', connection:{ connected:false, account:null }, settings:{}, item:null } }); return; }
  let payload = {};
  if (m.type === 'workspace-read') payload = { kind:'projects', state:'ready', projects:[] };
  if (m.type === 'storage') {
    const { op, key, value } = m.payload;
    if (op === 'set') store.set(key, value);
    if (op === 'delete') store.delete(key);
    payload = op === 'get' ? { storage:true, op, found:store.has(key), value:store.get(key) } : op === 'keys' ? { storage:true, op, keys:[...store.keys()] } : { storage:true, op };
  }
  if (m.type === 'service-request') {
    const reply = await fetch('/service', { method:'POST', body:JSON.stringify({ ...m.payload, scenario, recover:window.recover }) });
    payload = await reply.json();
  }
  post({ type:'result', id:m.id, ok:true, payload });
});
</script>`;

const server = Bun.serve({ hostname: '127.0.0.1', port: 0, async fetch(req) {
  const url = new URL(req.url);
  if (url.pathname === '/') {
    const panel = url.searchParams.get('before') ? '/before/panel/index.html' : '/after/panel/index.html';
    const scene = url.searchParams.get('scene') ?? 'detail';
    if (!Object.hasOwn(labels, scene)) return new Response('Unknown scene', { status: 404 });
    return new Response(shell(panel, scene), { headers: { 'content-type': 'text/html' } });
  }
  if (url.pathname === '/service') {
    const { path, scenario, recover } = await req.json(), route = new URL(path, url.origin);
    const response = (body: unknown, status = 200) => Response.json({ status, body: JSON.stringify(body) });
    if (route.pathname === '/cache-lock') return response({ acquired: true });
    if (route.pathname === '/cache') return response({ running: false, collected: true, snapshot: { version: 1, sessions: [] } });
    if (route.pathname === '/preview') {
      if (scenario === 'temporary' && !recover) return response({ error: 'Le service local OpenCode est indisponible.' }, 503);
      if (scenario === 'deleted') return response({ error: 'La source a été supprimée ou déplacée.' }, 404);
      return response({ kind: 'page', html, answer: null, images: [], missing: [] });
    }
    if (route.pathname === '/index') {
      const stateEmpty = ['empty', 'incomplete-empty', 'collecting', 'failure'].includes(scenario) && !recover && route.searchParams.get('scope') !== 'all';
      const incomplete = scenario.startsWith('incomplete');
      const total = stateEmpty ? 0 : scenario === 'many-pages' ? 13 : 1;
      const page = Number(route.searchParams.get('page') ?? 1);
      const collecting = scenario === 'collecting' && !recover, failed = scenario === 'failure' && !recover;
      const artifacts = Array.from({ length: Math.min(12, Math.max(0, total - (page - 1) * 12)) }, (_, i) => makeArtifact((page - 1) * 12 + i + 1));
      const space = { id: 'unknown', name: 'Sources non classées', kind: 'unknown' };
      return response({
        version: `${scenario}-${page}-${recover}`, unchanged: false, page, pages: Math.max(1, Math.ceil(total / 12)), total, artifacts,
        context: { space, sessionCount: total, spaceCount: 0, total: incomplete ? 530 : Math.max(1, total), projectsCount: 0 },
        spaces: [{ ...space, count: artifacts.length }], incomplete,
        status: { running: collecting, done: collecting ? 4 : 0, total: collecting ? 20 : 0, failed: 0, error: failed ? 'Le service local OpenCode est indisponible.' : '', refreshedAt: 1 },
      });
    }
    return response({ ok: true });
  }
  const match = /^\/(before|after)\/(panel\/(?:index\.html|main\.js|styles\.css))$/.exec(url.pathname);
  if (!match || match[1] === 'before' && !before) return new Response('', { status: 404 });
  return new Response(Bun.file(join(match[1] === 'before' ? before! : root, match[2])), {
    headers: { 'content-security-policy': guestFramePolicy(`${url.origin}/${match[1]}/panel/`), 'access-control-allow-origin': 'null' },
  });
} });

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, headless: true, args: ['--mute-audio', '--disable-features=MacAppCodeSignClone,IsolateSandboxedIframes'] });
try {
  for (const width of [360, 720]) {
    for (const [group, scenarios] of Object.entries(scenes)) {
      const comparisons: string[] = [];
      for (const scene of scenarios) {
        const screenshots: string[] = [];
        for (const prior of before ? [true, false] : [false]) {
          const height = scene === 'many-pages' ? 1700 : 680;
          const page = await browser.newPage({ viewport: { width, height }, timezoneId: 'UTC', reducedMotion: 'reduce' });
          const pageErrors: string[] = [];
          page.on('pageerror', e => pageErrors.push(e.message));
          try {
            await page.goto(`${server.url.href}?scene=${scene}${prior ? '&before=1' : ''}`);
            const panel = page.frameLocator('body > iframe');
            const dialog = panel.getByRole('dialog');
            const artifact = panel.getByRole('button', { name: 'Ouvrir Carte de validation du réseau local', exact: true });
            const rows = panel.locator('.artifact');
            const open = async () => { await artifact.click(); await dialog.waitFor(); };
            const heading = (name: string) => panel.getByRole('heading', { name, exact: true });
            if (['collecting', 'empty', 'incomplete-empty', 'failure'].includes(scene)) {
              const state = scene === 'collecting' ? 'Lecture en cours… 4 sessions sur 20' : scene === 'failure' ? 'Lecture impossible' : scene === 'incomplete-empty' ? 'Aucun artefact indexé dans cette session' : 'Aucun artefact dans cette session';
              await heading(prior ? 'Cette session n’a pas encore d’artefact' : state).waitFor();
              if (!prior && scene === 'collecting') assert.equal(await panel.locator('progress').getAttribute('value'), '4');
              if (!prior && scene === 'incomplete-empty') {
                await panel.getByRole('button', { name: 'Voir les indexés · 530', exact: true }).waitFor();
                assert.equal(await panel.getByRole('button', { name: /Voir tout/ }).count(), 0);
              }
            } else {
              await artifact.waitFor();
              if (scene === 'incomplete') {
                await panel.getByRole('button', { name: prior ? 'Tout' : 'Indexés', exact: true }).waitFor();
                if (!prior) {
                  assert.equal(await panel.getByRole('button', { name: 'Tout', exact: true }).count(), 0);
                  await panel.getByText('Index incomplet :', { exact: true }).waitFor();
                }
              }
              if (['temporary', 'deleted', 'detail', 'words-detail'].includes(scene)) {
                await open();
                if (scene === 'temporary' || scene === 'deleted') {
                  const deleted = scene === 'deleted';
                  const message = deleted ? 'La source a été supprimée ou déplacée.' : 'Le service local OpenCode est indisponible.';
                  await dialog.getByText(message, { exact: true }).waitFor();
                  if (!prior) {
                    await dialog.getByRole('button', { name: deleted ? 'Retour à la liste' : 'Réessayer l’aperçu' }).waitFor();
                    for (const name of ['Copier le contenu', 'Télécharger', 'Plein écran']) assert(await dialog.getByRole('button', { name, exact: true }).isDisabled(), name);
                    assert.equal(await dialog.getByRole('button', { name: 'Ajouter au message', exact: true }).isDisabled(), deleted);
                  }
                } else {
                  await dialog.frameLocator('.page-frame').getByRole('heading', { name: 'Carte de validation' }).waitFor();
                  if (!prior) {
                    await dialog.getByRole('button', { name: 'Parcourir les artefacts', exact: true }).waitFor();
                    assert.equal(await dialog.locator('details[open]').count(), 0);
                    assert.equal(await dialog.locator('.dialog-header').getByRole('button', { name: 'Plein écran', exact: true }).count(), 1);
                    assert(await dialog.locator('.detail-provenance').evaluate(node => Boolean(node.previousElementSibling?.classList.contains('detail-summary'))));
                  }
                }
              }
              if (scene === 'row' && !prior) {
                assert.equal(await rows.first().getByRole('button').count(), 3);
                assert.equal(Math.round((await rows.first().locator('.thumbnail').boundingBox())!.width), 64);
                await rows.first().getByRole('button', { name: /Plus d’actions/ }).click();
                for (const name of ['Ajouter au message', 'Épingler', 'Copier le contenu', 'Télécharger', 'Voir cet espace']) await panel.getByRole('menuitem', { name, exact: true }).waitFor();
              }
              if (scene === 'words-filter') {
                if (!prior) await rows.first().getByText('Projet non identifié', { exact: true }).waitFor();
                await panel.getByRole('button', { name: 'Filtrer par type' }).click();
                await panel.getByRole('option', { name: prior ? 'Pages inline' : 'Pages rendues', exact: true }).waitFor();
              }
              if (scene === 'one-page' && !prior) {
                await panel.getByText('1 artefact', { exact: true }).waitFor();
                assert.equal(await panel.locator('.pagination').count(), 0);
              }
              if (scene === 'many-pages' && !prior) {
                await panel.getByText('13 artefacts', { exact: true }).waitFor();
                assert.equal(await panel.locator('.pagination span').innerText(), 'Page 1 / 2');
              }
            }
            const screenshot = await page.screenshot({ animations: 'disabled' });
            screenshots.push(`<img src="data:image/png;base64,${screenshot.toString('base64')}" alt="${prior ? 'Avant' : 'Après'}" width="${width}" height="${height}">`);
            if (!prior && ['temporary', 'failure'].includes(scene)) {
              await page.evaluate(() => { (window as any).recover = true; });
              await panel.getByRole('button', { name: scene === 'temporary' ? 'Réessayer l’aperçu' : 'Réessayer', exact: true }).click();
              if (scene === 'temporary') await dialog.frameLocator('.page-frame').getByRole('heading', { name: 'Carte de validation' }).waitFor();
              else await artifact.waitFor();
            }
            if (!prior && scene === 'deleted') {
              await dialog.getByRole('button', { name: 'Retour à la liste', exact: true }).click();
              await dialog.waitFor({ state: 'hidden' });
              await artifact.waitFor();
            }
            if (!prior && scene === 'empty') {
              await panel.getByRole('button', { name: 'Voir tout · 1', exact: true }).click();
              await artifact.waitFor();
            }
            if (!prior && scene === 'detail') {
              await dialog.getByText('Détails (7 champs)', { exact: true }).click();
              await dialog.getByText('Dossier', { exact: true }).waitFor();
            }
            if (!prior && scene === 'many-pages') {
              await panel.getByRole('button', { name: 'Page suivante', exact: true }).click();
              await panel.getByText('Page 2 / 2', { exact: true }).waitFor();
              assert.equal(await rows.count(), 1);
            }
            assert.deepEqual(pageErrors, []);
          } finally { await page.close(); }
        }
        comparisons.push(`<section><h2>${labels[scene]}</h2><div>${screenshots.join('')}</div></section>`);
      }
      const sheet = await browser.newPage({ viewport: { width: (before ? 2 : 1) * width + (before ? 40 : 24), height: 680 } });
      await sheet.setContent(`<!doctype html><style>body{background:#eee;color:#222;font:14px system-ui;margin:12px}div,header{display:flex;gap:16px}header b{width:${width}px}h2{font-size:14px;margin:12px 0 6px}img{border-radius:8px;display:block}</style><header>${before ? '<b>Avant</b>' : ''}<b>Après</b></header>${comparisons.join('')}`);
      await sheet.screenshot({ path: join(output, `${group}-${width}.png`), fullPage: true, animations: 'disabled' });
      await sheet.close();
    }
  }
  console.log('Panel interface passed: seven changes at 360 and 720 px, including three index states and two preview errors.');
} finally {
  await browser.close();
  server.stop(true);
}

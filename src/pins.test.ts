import { test, expect } from 'bun:test';
import {
  PIN_MAX, PIN_PREFIX, PIN_REFRESH_KEY, periodicRefreshAllowed, pinFor, pinKey, pinPreference,
  pinsFrom, readPins, removePin, resolvePin, validatePin, writePin, type Pin,
} from './pins';

const row = (id: string, data: Partial<{ title: string; kind: string; origin: string; path: string; attachment: boolean; createdAt: number; sessionId: string; projectId: string }> = {}) => ({
  id, title: data.title ?? id, kind: data.kind ?? 'document', origin: data.origin ?? 'Lien du message',
  ...(data.path ? { path: data.path } : {}), ...(data.attachment ? { attachment: true } : {}), createdAt: data.createdAt ?? 1,
  ...(data.sessionId ? { sessionId: data.sessionId } : {}), ...(data.projectId ? { projectId: data.projectId } : {}),
});
const pin = (overrides: Partial<Pin> = {}): Pin => ({ pinId: '0b7f6e2c-1f0a-4c1a-9f3e-2b1d4c5e6f70', artifactId: 'a'.repeat(64), createdAt: 1, ...overrides });
const fakeStorage = (entries: Record<string, unknown> = {}) => {
  const store = new Map(Object.entries(entries));
  return {
    store,
    get: async (key: string) => store.get(key) ?? null,
    set: async (key: string, value: unknown) => { store.set(key, value); },
    delete: async (key: string) => { store.delete(key); },
    keys: async () => [...store.keys()],
  };
};

test('a pin carries a random local identity and the artifact it references', () => {
  const first = pinFor(row('a'.repeat(64)), 'session', '11111111-1111-4111-8111-111111111111', 10);
  const second = pinFor(row('a'.repeat(64)), 'session', '22222222-2222-4222-8222-222222222222', 10);
  expect(first.artifactId).toBe('a'.repeat(64));
  expect(first.pinId).not.toBe(second.pinId);
  expect(first.pinId).not.toContain(first.artifactId);
  expect(validatePin(first)).toEqual(first);
});

test('resource resolution data follows the kind and carries the scope anchor', () => {
  expect(pinFor(row('a'.repeat(64), { path: '/one/report.md/', projectId: 'p1' }), 'space', pin().pinId, 1).resourceKey).toEqual({ kind: 'path', value: '/one/report.md', scope: 'space', projectId: 'p1' });
  expect(pinFor(row('a'.repeat(64), { kind: 'page', origin: 'render.page', title: 'Carte  des services ', sessionId: 'ses_a' }), 'session', pin().pinId, 1).resourceKey).toEqual({ kind: 'title', value: 'Carte des services', scope: 'session', sessionId: 'ses_a' });
  expect(pinFor(row('a'.repeat(64), { kind: 'image', attachment: true, sessionId: 'ses_a' }), 'session', pin().pinId, 1).resourceKey).toBeUndefined();
  // Without the anchor the pin falls back to the artifact identity instead of matching across scopes.
  expect(pinFor(row('a'.repeat(64), { path: '/one/report.md' }), 'session', pin().pinId, 1).resourceKey).toBeUndefined();
});

test('stored pins are validated strictly and foreign or corrupt entries are ignored', () => {
  const valid = pin();
  expect(validatePin(valid)).toEqual(valid);
  expect(() => validatePin({ ...valid, pinId: 'not-a-uuid' })).toThrow();
  expect(() => validatePin({ ...valid, artifactId: 'short' })).toThrow();
  expect(() => validatePin({ ...valid, createdAt: -1 })).toThrow();
  expect(() => validatePin({ ...valid, resourceKey: { kind: 'hash', value: 'x', scope: 'all' } })).toThrow();
  expect(() => validatePin({ ...valid, resourceKey: { kind: 'title', value: 'x'.repeat(5000), scope: 'all' } })).toThrow();
  expect(() => validatePin({ ...valid, resourceKey: { kind: 'path', value: '/one', scope: 'world' } })).toThrow();
  expect(() => validatePin({ ...valid, resourceKey: { kind: 'title', value: 'x', scope: 'session' } })).toThrow();
  expect(() => validatePin({ ...valid, resourceKey: { kind: 'path', value: '/one', scope: 'space' } })).toThrow();
  expect(pinKey(valid.pinId)).toBe(PIN_PREFIX + valid.pinId);
  const entries = [[pinKey(valid.pinId), valid], ['annotation:abc', { id: 'abc' }], [pinKey('33333333-3333-4333-8333-333333333333'), { pinId: 'broken' }]] as const;
  expect(pinsFrom(entries).map(entry => entry.pinId)).toEqual([valid.pinId]);
});

test('storage keeps one key per pin, refuses past the cap and never touches other keys', async () => {
  const storage = fakeStorage({ 'annotation:keep': { id: 'keep' } });
  const first = pin();
  await writePin(storage, first);
  expect(storage.store.get(pinKey(first.pinId))).toEqual(first);
  expect(await readPins(storage)).toEqual([first]);
  for (let index = 1; index < PIN_MAX; index++) await writePin(storage, pin({ pinId: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`, createdAt: index }));
  await expect(writePin(storage, pin({ pinId: 'ffffffff-ffff-4fff-8fff-ffffffffffff' }))).rejects.toThrow(String(PIN_MAX));
  expect(storage.store.has('annotation:keep')).toBe(true);
  await removePin(storage, first.pinId);
  expect(storage.store.has(pinKey(first.pinId))).toBe(false);
  expect(storage.store.has('annotation:keep')).toBe(true);
  expect((await readPins(storage)).length).toBe(PIN_MAX - 1);
});

test('the status preview reads the most recent valid pin from shared instance storage', async () => {
  const older = pin({ pinId: '55555555-5555-4555-8555-555555555555', createdAt: 1 });
  const newer = pin({ pinId: '66666666-6666-4666-8666-666666666666', createdAt: 2 });
  const storage = fakeStorage({ [pinKey(older.pinId)]: older, [pinKey(newer.pinId)]: newer, [pinKey('77777777-7777-4777-8777-777777777777')]: { pinId: 'broken' } });
  expect((await readPins(storage))[0]).toEqual(newer);
});

test('corrupt stored pins are skipped instead of breaking the whole list', async () => {
  const good = pin();
  const storage = fakeStorage({ [pinKey(good.pinId)]: good, [pinKey('44444444-4444-4444-8444-444444444444')]: { pinId: 'nope' } });
  expect((await readPins(storage)).map(entry => entry.pinId)).toEqual([good.pinId]);
});

test('a page pin re-resolves only the newest exact title in its own session or project', () => {
  const target = pin({ resourceKey: { kind: 'title', value: 'Carte des services', scope: 'session', sessionId: 'ses_a' } });
  const rows = [
    row('a'.repeat(64), { kind: 'page', origin: 'render.page', title: 'Carte des services', sessionId: 'ses_a', createdAt: 1 }),
    row('b'.repeat(64), { kind: 'page', origin: 'render.page', title: 'Carte  des services', sessionId: 'ses_b', createdAt: 9 }),
    row('c'.repeat(64), { kind: 'page', origin: 'render.page', title: 'Carte des services', sessionId: 'ses_a', createdAt: 20 }),
    row('d'.repeat(64), { kind: 'page', origin: 'Lien du message', title: 'Carte des services', sessionId: 'ses_a', createdAt: 30 }),
  ];
  expect(resolvePin(target, rows)?.id).toBe('c'.repeat(64));
  expect(resolvePin(target, rows.slice(0, 1))?.id).toBe('a'.repeat(64));
  expect(resolvePin(target, rows.slice(1, 2))).toBeNull();
  expect(resolvePin(pin({ resourceKey: { kind: 'title', value: 'Carte des services', scope: 'space', projectId: 'p1' } }), [
    row('e'.repeat(64), { kind: 'page', origin: 'render.page', title: 'Carte des services', projectId: 'p1', createdAt: 1 }),
    row('f'.repeat(64), { kind: 'page', origin: 'render.page', title: 'Carte des services', projectId: 'p2', createdAt: 9 }),
  ])?.id).toBe('e'.repeat(64));
});

test('a file pin follows the newest normalized path in its scope, never another project or session', () => {
  const rows = [
    row('a'.repeat(64), { path: '/one/report.md', createdAt: 1 }),
    row('b'.repeat(64), { path: '/one/report.md/', createdAt: 9 }),
    row('c'.repeat(64), { path: '/two/report.md', createdAt: 20 }),
  ];
  expect(resolvePin(pin({ resourceKey: { kind: 'path', value: '/one/report.md', scope: 'all' } }), rows)?.id).toBe('b'.repeat(64));
  expect(resolvePin(pin({ resourceKey: { kind: 'path', value: '/one/report.md', scope: 'session', sessionId: 'ses_a' } }), [
    row('a'.repeat(64), { path: '/one/report.md', sessionId: 'ses_a', createdAt: 1 }),
    row('b'.repeat(64), { path: '/one/report.md', sessionId: 'ses_b', createdAt: 9 }),
  ])?.id).toBe('a'.repeat(64));
  expect(resolvePin(pin({ resourceKey: { kind: 'path', value: '/one/report.md', scope: 'space', projectId: 'p1' } }), [
    row('a'.repeat(64), { path: '/one/report.md', projectId: 'p1', createdAt: 1 }),
    row('b'.repeat(64), { path: '/one/report.md', projectId: 'p2', createdAt: 9 }),
  ])?.id).toBe('a'.repeat(64));
  expect(resolvePin(pin(), rows)?.id).toBe('a'.repeat(64));
  expect(resolvePin(pin({ artifactId: 'd'.repeat(64) }), rows)).toBeNull();
});

test('periodic refresh runs only while enabled and visible', () => {
  const base = { periodic: true, hidden: false };
  expect(periodicRefreshAllowed(base)).toBe(true);
  expect(periodicRefreshAllowed({ ...base, periodic: false })).toBe(false);
  expect(periodicRefreshAllowed({ ...base, hidden: true })).toBe(false);
});

test('the refresh preference defaults on and rejects anything but a boolean', () => {
  expect(PIN_REFRESH_KEY).toBe('pin-refresh');
  expect(pinPreference(null)).toEqual({ periodic: true });
  expect(pinPreference({ periodic: false })).toEqual({ periodic: false });
  expect(pinPreference({ periodic: 'no' })).toEqual({ periodic: true });
  expect(pinPreference('junk')).toEqual({ periodic: true });
});

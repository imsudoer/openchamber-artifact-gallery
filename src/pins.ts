import { latestRows, normalizedPath, normalizedTitle, resourceKey, type LatestCandidate } from './latest';

/** A pinned resource: a locally assigned identity plus the artifact it references (ADR 0002). */
export type PinScope = 'session' | 'space' | 'all';
export type PinResource = { kind: 'path' | 'title'; value: string; scope: PinScope; sessionId?: string; projectId?: string };
export type Pin = { pinId: string; artifactId: string; createdAt: number; resourceKey?: PinResource };

// One key per pin keeps create/delete free of read-modify-write races across panel surfaces.
// 200 tiny values stay far below the instance quota shared with the index cache.
export const PIN_PREFIX = 'pin:', PIN_MAX = 200, PIN_TEXT_MAX = 4096, PIN_REFRESH_KEY = 'pin-refresh';
export const PIN_REFRESH_MS = 60_000;
export const pinKey = (pinId: string) => PIN_PREFIX + pinId;

const uuid = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value);
const text = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= PIN_TEXT_MAX;
const sessionId = (value: unknown): value is string => typeof value === 'string' && /^ses_[a-zA-Z0-9_-]+$/.test(value);
const scopes: PinScope[] = ['session', 'space', 'all'];

/** Pins are created with a random identity, never from content, and never re-keyed. */
export function pinFor(row: LatestCandidate, scope: PinScope, pinId: string, createdAt: number): Pin {
  // The scope anchor is what keeps a same-title/same-path artifact in another session or project from matching.
  const anchor = scope === 'session' ? (row.sessionId ? { sessionId: row.sessionId } : null)
    : scope === 'space' ? (row.projectId ? { projectId: row.projectId } : null)
    : {};
  const resourceKey: PinResource | undefined = row.attachment || !anchor ? undefined
    : row.kind === 'page' && row.origin === 'render.page' ? { kind: 'title', value: normalizedTitle(row.title), scope, ...anchor }
    : row.path ? { kind: 'path', value: normalizedPath(row.path), scope, ...anchor }
    : undefined;
  return { pinId, artifactId: row.id, createdAt, ...(resourceKey ? { resourceKey } : {}) };
}

export function validatePin(value: any): Pin {
  if (!value || typeof value !== 'object' || Array.isArray(value) || !uuid(value.pinId) || typeof value.artifactId !== 'string' || !/^[a-f0-9]{64}$/.test(value.artifactId) || !Number.isSafeInteger(value.createdAt) || value.createdAt < 0) throw Error('Invalid pin');
  if (value.resourceKey !== undefined) {
    const key = value.resourceKey;
    if (!key || typeof key !== 'object' || !['path', 'title'].includes(key.kind) || !text(key.value) || !scopes.includes(key.scope)) throw Error('Invalid pin resource');
    if (key.scope === 'session' && !sessionId(key.sessionId)) throw Error('Invalid pin resource');
    if (key.scope === 'space' && !text(key.projectId)) throw Error('Invalid pin resource');
    if (key.sessionId !== undefined && !sessionId(key.sessionId)) throw Error('Invalid pin resource');
    if (key.projectId !== undefined && !text(key.projectId)) throw Error('Invalid pin resource');
  }
  return { pinId: value.pinId, artifactId: value.artifactId, createdAt: value.createdAt, ...(value.resourceKey ? { resourceKey: { kind: value.resourceKey.kind, value: value.resourceKey.value, scope: value.resourceKey.scope, ...(value.resourceKey.sessionId ? { sessionId: value.resourceKey.sessionId } : {}), ...(value.resourceKey.projectId ? { projectId: value.resourceKey.projectId } : {}) } } : {}) };
}

/** Stored entries are validated one by one: one corrupt value must not hide the others. */
export function pinsFrom(entries: Iterable<readonly [string, unknown]>): Pin[] {
  const pins: Pin[] = [];
  for (const [key, value] of entries) {
    if (!key.startsWith(PIN_PREFIX)) continue;
    try { const pin = validatePin(value); if (key === pinKey(pin.pinId)) pins.push(pin); } catch {}
  }
  return pins.sort((a, b) => b.createdAt - a.createdAt || a.pinId.localeCompare(b.pinId)).slice(0, PIN_MAX);
}

type Storage = { get(key: string): Promise<any>; set(key: string, value: any): Promise<unknown>; delete(key: string): Promise<unknown>; keys(): Promise<string[]> };

export async function readPins(storage: Storage): Promise<Pin[]> {
  const keys = (await storage.keys()).filter(key => key.startsWith(PIN_PREFIX)).slice(0, PIN_MAX);
  const entries: [string, unknown][] = [];
  for (const key of keys) entries.push([key, await storage.get(key)]);
  return pinsFrom(entries);
}

/** Refuse explicitly at the cap: user data is never silently evicted. */
export async function writePin(storage: Storage, pin: Pin): Promise<void> {
  const count = (await storage.keys()).filter(key => key.startsWith(PIN_PREFIX)).length;
  if (count >= PIN_MAX) throw Error(`Limite de ${PIN_MAX} épingles atteinte. Désépingle une ressource avant d’en ajouter une autre.`);
  await storage.set(pinKey(validatePin(pin).pinId), pin);
}

export async function removePin(storage: Storage, pinId: string): Promise<void> {
  if (uuid(pinId)) await storage.delete(pinKey(pinId));
}

/**
 * A pin resolves through the same identity as the latest-version index: a normalized path
 * or exact page title, restricted to the session/project where it was pinned. The newest
 * matching representation wins; attachments stay on their own artifact.
 */
export function resolvePin<T extends LatestCandidate>(pin: Pin, rows: T[]): T | null {
  const key = pin.resourceKey;
  const expected = key ? `${key.kind === 'title' ? 'page' : 'path'}:${key.value}` : null;
  const matches = rows.filter(row => {
    if (!key) return row.id === pin.artifactId;
    if (resourceKey(row) !== expected) return false;
    if (key.scope === 'session') return row.sessionId === key.sessionId;
    if (key.scope === 'space') return row.projectId === key.projectId;
    return true;
  });
  return latestRows(matches)[0] ?? null;
}

/** Periodic refresh suspends while hidden or disabled; an open editor is checked by the caller. */
export function periodicRefreshAllowed(state: { periodic: boolean; hidden: boolean }): boolean {
  return state.periodic && !state.hidden;
}

export function pinPreference(value: any): { periodic: boolean } {
  return { periodic: value && typeof value === 'object' && value.periodic === false ? false : true };
}

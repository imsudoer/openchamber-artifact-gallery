import { normalizedPath, normalizedTitle, type LatestCandidate } from './latest';

/** A pinned resource: a locally assigned identity plus the artifact it references (ADR 0002). */
export type PinScope = 'session' | 'space' | 'all';
export type PinResource = { kind: 'path' | 'title'; value: string; scope: PinScope };
export type Pin = { pinId: string; artifactId: string; createdAt: number; resourceKey?: PinResource };

// One key per pin keeps create/delete free of read-modify-write races across panel surfaces.
// 200 tiny values stay far below the instance quota shared with the index cache.
export const PIN_PREFIX = 'pin:', PIN_MAX = 200, PIN_TEXT_MAX = 4096, PIN_REFRESH_KEY = 'pin-refresh';
export const PIN_REFRESH_MS = 60_000;
export const pinKey = (pinId: string) => PIN_PREFIX + pinId;

const uuid = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value);
const text = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= PIN_TEXT_MAX;
const scopes: PinScope[] = ['session', 'space', 'all'];

/** Pins are created with a random identity, never from content, and never re-keyed. */
export function pinFor(row: LatestCandidate, scope: PinScope, pinId: string, createdAt: number): Pin {
  const resourceKey: PinResource | undefined = row.attachment ? undefined
    : row.kind === 'page' && row.origin === 'render.page' ? { kind: 'title', value: normalizedTitle(row.title), scope }
    : row.path ? { kind: 'path', value: normalizedPath(row.path), scope }
    : undefined;
  return { pinId, artifactId: row.id, createdAt, ...(resourceKey ? { resourceKey } : {}) };
}

export function validatePin(value: any): Pin {
  if (!value || typeof value !== 'object' || Array.isArray(value) || !uuid(value.pinId) || typeof value.artifactId !== 'string' || !/^[a-f0-9]{64}$/.test(value.artifactId) || !Number.isSafeInteger(value.createdAt) || value.createdAt < 0) throw Error('Invalid pin');
  if (value.resourceKey !== undefined) {
    const key = value.resourceKey;
    if (!key || typeof key !== 'object' || !['path', 'title'].includes(key.kind) || !text(key.value) || !scopes.includes(key.scope)) throw Error('Invalid pin resource');
  }
  return { pinId: value.pinId, artifactId: value.artifactId, createdAt: value.createdAt, ...(value.resourceKey ? { resourceKey: { kind: value.resourceKey.kind, value: value.resourceKey.value, scope: value.resourceKey.scope } } : {}) };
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
 * Immutable pages re-resolve only the newest render with the exact title in the rows'
 * scope; file-backed pins re-read their own artifact source, and attachments are immutable.
 */
export function resolvePin<T extends LatestCandidate>(pin: Pin, rows: T[]): T | null {
  const key = pin.resourceKey;
  const matches = key?.kind === 'title'
    ? rows.filter(row => row.kind === 'page' && row.origin === 'render.page' && normalizedTitle(row.title) === key.value)
    : rows.filter(row => row.id === pin.artifactId);
  return matches.sort((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id))[0] ?? null;
}

/** Periodic refresh suspends while hidden, disabled by preference, or while an editor is open. */
export function periodicRefreshAllowed(state: { periodic: boolean; hidden: boolean; editing: boolean }): boolean {
  return state.periodic && !state.hidden && !state.editing;
}

export function pinPreference(value: any): { periodic: boolean } {
  return { periodic: value && typeof value === 'object' && value.periodic === false ? false : true };
}

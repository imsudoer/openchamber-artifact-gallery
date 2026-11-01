/** Latest-version identity for the viewer: mutable files by path, immutable pages by exact title. */
export type LatestCandidate = {
  id: string; title: string; kind: string; origin?: string;
  path?: string; attachment?: boolean; createdAt: number;
  sessionId?: string; projectId?: string;
};

export const normalizedTitle = (title: string) => title.normalize('NFC').replace(/\s+/g, ' ').trim();
export const normalizedPath = (path: string) => path.replace(/\\/g, '/').replace(/\/+$/, '') || '/';

/** Attachments are version-less, so each keeps its own key and is never grouped. */
export function resourceKey(row: LatestCandidate): string {
  if (row.attachment) return `attachment:${row.id}`;
  if (row.kind === 'page' && row.origin === 'render.page') return `page:${normalizedTitle(row.title)}`;
  if (row.path) return `path:${normalizedPath(row.path)}`;
  return `id:${row.id}`;
}

/** Newest row per resource; the caller passes the already-scoped rows. */
export function latestRows<T extends LatestCandidate>(rows: T[]): T[] {
  const seen = new Set<string>();
  return rows.slice().sort((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id)).filter(row => {
    if (row.attachment) return true;
    const key = resourceKey(row);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

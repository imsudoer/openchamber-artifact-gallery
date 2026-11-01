import { GUEST_ATTACH_DATA_MAX, GUEST_ATTACH_ID_MAX, GUEST_ATTACH_TEXT_MAX, GUEST_ATTACH_TITLE_MAX, GUEST_ATTACH_URL_MAX, type AttachIssueRequest } from '@openchamber/sdk';

/** A page selection as the vendored bridge measured it: text and context in the page's body text. */
export type Anchor = { text: string; prefix: string; suffix: string; start: number };
export type Annotation = { id: string; artifactId: string; kind: 'text' | 'whole'; anchor?: Anchor; comment: string; createdAt: number; editedAt?: number };
export type Reference = { artifactId: string; annotationId?: string };

// One key per annotation: create/delete never rewrites a shared list, so no read-modify-write race.
export const ANNOTATION_PREFIX = 'annotation:';
// Bounded instance storage shared with the index cache (2 MiB); refusal is explicit, never a silent prune.
export const ANNOTATION_MAX = 500;
export const ANCHOR_TEXT_MAX = 2_000;
export const COMMENT_MAX = 2_000;
const ANNOTATION_ID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const ARTIFACT_ID = /^[a-f0-9]{64}$/;
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 8.64e15;

export const annotationKey = (id: string) => ANNOTATION_PREFIX + id;

/** A real text anchor only when the bridge measured one; anything else is an explicit whole-artifact anchor. */
export function anchorFor(selection: { text: string; anchor?: Anchor }): { kind: 'text'; anchor: Anchor } | { kind: 'whole' } {
  const anchor = selection.anchor;
  if (!selection.text.trim() || !anchor || !anchor.text.trim() || anchor.text.length > ANCHOR_TEXT_MAX) return { kind: 'whole' };
  return { kind: 'text', anchor };
}

function anchorValue(value: unknown): Anchor | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const { text, prefix, suffix, start } = value as Record<string, unknown>;
  if (typeof text !== 'string' || !text.trim() || text.length > ANCHOR_TEXT_MAX) return null;
  if (typeof prefix !== 'string' || prefix.length > 64 || typeof suffix !== 'string' || suffix.length > 64) return null;
  if (!Number.isSafeInteger(start) || (start as number) < 0) return null;
  return { text, prefix, suffix, start: start as number };
}

/** A stored value, or null: the annotation store is never a second place for unvalidated user data. */
export function validateAnnotation(value: unknown): Annotation | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  if (typeof row.id !== 'string' || !ANNOTATION_ID.test(row.id)) return null;
  if (typeof row.artifactId !== 'string' || !ARTIFACT_ID.test(row.artifactId)) return null;
  if (typeof row.comment !== 'string' || !row.comment.trim() || row.comment.length > COMMENT_MAX) return null;
  if (!finite(row.createdAt)) return null;
  if (row.editedAt !== undefined && !finite(row.editedAt)) return null;
  if (row.kind === 'text') {
    const anchor = anchorValue(row.anchor);
    if (!anchor) return null;
    return { id: row.id, artifactId: row.artifactId, kind: 'text', anchor, comment: row.comment, createdAt: row.createdAt, ...(row.editedAt === undefined ? {} : { editedAt: row.editedAt }) };
  }
  if (row.kind !== 'whole' || row.anchor !== undefined) return null;
  return { id: row.id, artifactId: row.artifactId, kind: 'whole', comment: row.comment, createdAt: row.createdAt, ...(row.editedAt === undefined ? {} : { editedAt: row.editedAt }) };
}

/** The explicit refusal at the store cap, or null while one more annotation fits. */
export function annotationRefusal(count: number): string | null {
  return count < ANNOTATION_MAX ? null : `Limite de ${ANNOTATION_MAX} annotations atteinte : supprime une annotation avant d’en ajouter une.`;
}

/**
 * The bounded chip payload for one annotation: ids and anchor only, never the
 * artifact content. Null when any host limit would overflow, so the panel
 * refuses instead of letting `clampAttachRequest` drop the anchor silently.
 */
export function annotationReference(annotation: Annotation, target: { artifactId: string; sessionId: string; messageId: string; title: string; artifactTitle: string; url: string; text: string }): AttachIssueRequest | null {
  const data = {
    artifactId: target.artifactId, sessionId: target.sessionId, messageId: target.messageId, annotationId: annotation.id,
    ...(annotation.anchor ? { anchor: { ...annotation.anchor } } : {}),
  };
  // The host shows a chip as `${id}: ${title}`; the id carries the artifact and the comment so two annotations never share a chip.
  // shortcut: two annotations with the same comment on one artifact still share a chip id; upgrade if the host exposes a separate chip id.
  const id = `${target.artifactTitle} · ${annotation.comment}`.slice(0, GUEST_ATTACH_ID_MAX);
  const text = `${target.text}\nAnnotation : ${annotation.comment}\n${annotation.anchor ? `Ancre : « ${annotation.anchor.text} »` : 'Ancre : artefact entier'}`;
  if (!id.trim() || target.title.length > GUEST_ATTACH_TITLE_MAX || target.url.length > GUEST_ATTACH_URL_MAX) return null;
  if (text.length > GUEST_ATTACH_TEXT_MAX || JSON.stringify(data).length > GUEST_ATTACH_DATA_MAX) return null;
  return { providerId: 'artifact-gallery', id, title: target.title, url: target.url, text, data };
}

/** The reference a chip carries: old chips name only the artifact, annotation chips add their id. */
export function readReference(data: unknown): Reference | null {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const row = data as Record<string, unknown>;
  if (typeof row.artifactId !== 'string' || !ARTIFACT_ID.test(row.artifactId)) return null;
  if (row.annotationId === undefined) return { artifactId: row.artifactId };
  if (typeof row.annotationId !== 'string' || row.annotationId.length > GUEST_ATTACH_ID_MAX) return null;
  return { artifactId: row.artifactId, annotationId: row.annotationId };
}

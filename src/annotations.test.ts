import { test, expect } from 'bun:test';
import { ANCHOR_TEXT_MAX, ANNOTATION_MAX, annotationKey, annotationReference, annotationRefusal, anchorFor, readReference, validateAnnotation } from './annotations';
import { setLocale, t } from './locale';

const anchor = { text: 'Accès → Services', prefix: 'Réseau local ', suffix: ' → Stockage', start: 20 };
const annotation = (data: Partial<{ id: string; artifactId: string; kind: 'text' | 'whole'; anchor: typeof anchor; comment: string; createdAt: number; editedAt: number }> = {}) => ({
  id: data.id ?? 'a1b2c3d4-0000-4000-8000-000000000000', artifactId: data.artifactId ?? 'a'.repeat(64),
  kind: data.kind ?? 'text' as const, ...(data.anchor === undefined ? { anchor } : data.anchor ? { anchor: data.anchor } : {}),
  comment: data.comment ?? 'Vérifier ce point.', createdAt: data.createdAt ?? 1, ...(data.editedAt === undefined ? {} : { editedAt: data.editedAt }),
});
const target = { artifactId: 'a'.repeat(64), sessionId: 'ses_demo', messageId: 'msg_page', title: 'Atelier', artifactTitle: 'Carte des services', url: 'http://127.0.0.1:1234/?session=ses_demo&message=msg_page&annotation=a1b2c3d4-0000-4000-8000-000000000000', text: 'Artefact : Carte des services\nRéférence uniquement.' };

test('a selection from the page bridge is stored exactly as its wire anchor', () => {
  expect(anchorFor({ text: 'Accès → Services', anchor })).toEqual({ kind: 'text', anchor });
  expect(anchorFor({ text: 'Accès → Services', anchor }).anchor).toBe(anchor);
});

test('a selection without a real anchor falls back to the whole artifact, never to an approximate anchor', () => {
  // The bridge omits the anchor for selections outside the body text (inputs, scripts) and above 20 000 chars.
  expect(anchorFor({ text: 'valeur du champ' })).toEqual({ kind: 'whole' });
  expect(anchorFor({ text: 'x'.repeat(ANCHOR_TEXT_MAX + 1), anchor: { ...anchor, text: 'x'.repeat(ANCHOR_TEXT_MAX + 1) } })).toEqual({ kind: 'whole' });
  expect(anchorFor({ text: '   ', anchor })).toEqual({ kind: 'whole' });
});

test('stored annotations are validated and unknown fields are stripped', () => {
  expect(validateAnnotation(annotation())).toEqual(annotation());
  expect(validateAnnotation({ ...annotation({ kind: 'whole', anchor: null }), secret: 'x' })).toEqual(annotation({ kind: 'whole', anchor: null }));
  expect(validateAnnotation(annotation({ editedAt: 5 }))).toEqual(annotation({ editedAt: 5 }));
  for (const bad of [
    null, [], 'text', {}, { ...annotation(), id: '' }, { ...annotation(), artifactId: 'nope' },
    { ...annotation(), kind: 'drawing' }, { ...annotation(), anchor: { text: 'x' } },
    { ...annotation(), anchor: { ...anchor, start: -1 } }, { ...annotation(), anchor: { ...anchor, text: 'x'.repeat(ANCHOR_TEXT_MAX + 1) } },
    { ...annotation(), comment: 'x'.repeat(2001) }, { ...annotation(), createdAt: -1 },
    { ...annotation({ kind: 'whole', anchor: null }), anchor },
    { ...annotation(), comment: '   ' },
  ]) expect(validateAnnotation(bad)).toBeNull();
});

test('each annotation lives under one bounded instance key', () => {
  expect(annotationKey('a1b2c3d4-0000-4000-8000-000000000000')).toBe('annotation:a1b2c3d4-0000-4000-8000-000000000000');
  expect(annotationKey('a1b2c3d4-0000-4000-8000-000000000000').length).toBeLessThan(128);
});

test('the store refuses explicitly at its cap instead of pruning user data', () => {
  expect(annotationRefusal(0)).toBeNull();
  expect(annotationRefusal(ANNOTATION_MAX - 1)).toBeNull();
  const refusal = annotationRefusal(ANNOTATION_MAX)!;
  expect(refusal).toContain('{count}');
  expect(refusal).not.toContain(String(ANNOTATION_MAX));
  setLocale('en-US', 'auto');
  expect(t(refusal, { count: ANNOTATION_MAX })).toContain(String(ANNOTATION_MAX));
  setLocale('fr-FR', 'auto');
  expect(t(refusal, { count: ANNOTATION_MAX })).toContain(String(ANNOTATION_MAX));
  setLocale('en-US', 'auto');
});

test('an annotation reference carries the artifact and annotation ids plus its anchor, and never artifact content', () => {
  const request = annotationReference(annotation(), target)!;
  expect(request.providerId).toBe('artifact-gallery');
  expect(request.id).toBe('Carte des services · Vérifier ce point.');
  expect(request.id.length).toBeLessThanOrEqual(128);
  expect(request.title).toBe('Atelier');
  expect(request.url).toBe(target.url);
  expect(request.data).toEqual({ artifactId: 'a'.repeat(64), sessionId: 'ses_demo', messageId: 'msg_page', annotationId: annotation().id, anchor });
  expect(JSON.stringify(request.data)).not.toContain('<h1>');
  expect(request.text).not.toContain('<h1>');
  expect(annotationReference(annotation({ comment: 'x'.repeat(2_000) }), { ...target, artifactTitle: 'T'.repeat(200) })!.id.length).toBe(128);
  expect(JSON.stringify(request.data).length).toBeLessThan(16_000);
  expect(request.text).toContain('Vérifier ce point.');
});

test('an oversized reference is refused before the host silently drops its data', () => {
  expect(annotationReference(annotation(), { ...target, text: 'x'.repeat(16_001) })).toBeNull();
  expect(annotationReference(annotation(), { ...target, url: 'http://127.0.0.1/' + 'x'.repeat(2_000) })).toBeNull();
  expect(annotationReference(annotation(), { ...target, title: 'x'.repeat(201) })).toBeNull();
  expect(annotationReference(annotation({ comment: 'x'.repeat(2_000) }), target)).not.toBeNull();
});

test('old artifact-only chips stay valid and annotation chips add their id', () => {
  expect(readReference({ artifactId: 'a'.repeat(64) })).toEqual({ artifactId: 'a'.repeat(64) });
  expect(readReference({ artifactId: 'a'.repeat(64), annotationId: annotation().id })).toEqual({ artifactId: 'a'.repeat(64), annotationId: annotation().id });
  expect(readReference({ artifactId: 'nope' })).toBeNull();
  expect(readReference({ artifactId: 'a'.repeat(64), annotationId: 42 })).toBeNull();
  expect(readReference(null)).toBeNull();
  expect(readReference({ data: { artifactId: 'a'.repeat(64) } })).toBeNull();
});

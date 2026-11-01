import { test, expect } from 'bun:test';
import { CLIPBOARD_MAX, CLIPBOARD_OVERSIZE, copyMode, copyPayload, numberedFilename, safeFilename } from './transfer';
import { setLocale, t } from './locale';

test('copy mode follows the artifact type without promising binary content', () => {
  expect(copyMode({ kind: 'page', format: 'HTML' })).toBe('content');
  expect(copyMode({ kind: 'document', format: 'MD', path: '/x/a.md' })).toBe('content');
  expect(copyMode({ kind: 'table', format: 'CSV', path: '/x/a.csv' })).toBe('content');
  expect(copyMode({ kind: 'image', format: 'PNG', path: '/x/a.png' })).toBe('path');
  expect(copyMode({ kind: 'document', format: 'PDF' })).toBe('reference');
});

test('copy payload carries only content, a local path or the artifact name', () => {
  expect(copyPayload({ title: 'Page' }, '<h1>Page</h1>')).toEqual({ mode: 'content', text: '<h1>Page</h1>' });
  expect(copyPayload({ title: 'Shot', path: '/x/shot.png' }, null)).toEqual({ mode: 'path', text: '/x/shot.png' });
  expect(copyPayload({ title: 'Capture.png' }, null)).toEqual({ mode: 'reference', text: 'Capture.png' });
  expect(CLIPBOARD_MAX).toBe(32_000);
});

test('the clipboard guard is one localized key with the same count in both languages', () => {
  expect(CLIPBOARD_OVERSIZE).toContain('{count}');
  expect(CLIPBOARD_OVERSIZE).not.toContain(String(CLIPBOARD_MAX));
  setLocale('en-US', 'auto');
  expect(t(CLIPBOARD_OVERSIZE, { count: CLIPBOARD_MAX })).toBe('Content too large for the clipboard (32000 characters maximum).');
  setLocale('fr-FR', 'auto');
  expect(t(CLIPBOARD_OVERSIZE, { count: CLIPBOARD_MAX })).toBe('Contenu trop volumineux pour le presse-papiers (32000 caractères maximum).');
  setLocale('en-US', 'auto');
});

test('download names prefer the original file and never form a path', () => {
  expect(safeFilename('Carte des services', null, 'HTML')).toBe('Carte des services.html');
  expect(safeFilename('Budget.csv', '/fixture2/budget.csv', 'CSV')).toBe('budget.csv');
  expect(safeFilename('../../etc/passwd', null, 'TXT')).toBe('etc passwd.txt');
  expect(safeFilename('..', null, 'PNG')).toBe('artifact.png');
  expect(safeFilename('CON', null, 'TXT')).toBe('_CON.txt');
  expect(safeFilename('Rapport final', null, '')).toBe('Rapport final');
  expect(safeFilename('v1.2 report', null, 'MD')).toBe('v1.2 report.md');
  expect(safeFilename('a'.repeat(300), null, 'MD')).toHaveLength(120);
  expect(safeFilename('a'.repeat(300), null, 'MD').endsWith('.md')).toBe(true);
});

test('a repeated download name gets a bounded numeric suffix before its extension', () => {
  expect(numberedFilename('note.md', 0)).toBe('note.md');
  expect(numberedFilename('note.md', 1)).toBe('note (1).md');
  expect(numberedFilename('Carte des services.html', 2)).toBe('Carte des services (2).html');
  expect(numberedFilename('README', 1)).toBe('README (1)');
});

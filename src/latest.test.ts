import { test, expect } from 'bun:test';
import { latestRows, resourceKey } from './latest';

const row = (id: string, data: Partial<{ title: string; kind: string; origin: string; path: string; attachment: boolean; createdAt: number }> = {}) => ({
  id, title: data.title ?? id, kind: data.kind ?? 'document', origin: data.origin ?? 'Lien du message',
  ...(data.path ? { path: data.path } : {}), ...(data.attachment ? { attachment: true } : {}), createdAt: data.createdAt ?? 1,
});

test('resource keys normalize file paths and exact page titles, and never group attachments', () => {
  expect(resourceKey(row('a', { path: '/one/report.md' }))).toBe(resourceKey(row('b', { path: '\\one\\report.md\\' })));
  expect(resourceKey(row('a', { path: '/one/report.md' }))).not.toBe(resourceKey(row('b', { path: '/one/other.md' })));
  expect(resourceKey(row('a', { kind: 'page', origin: 'render.page', title: 'Carte  des services ' }))).toBe(resourceKey(row('b', { kind: 'page', origin: 'render.page', title: 'Carte des services' })));
  expect(resourceKey(row('a', { kind: 'page', origin: 'render.page', title: 'Carte' }))).not.toBe(resourceKey(row('b', { kind: 'page', origin: 'render.page', title: 'carte' })));
  expect(resourceKey(row('a', { kind: 'page', origin: 'Lien du message', title: 'Carte' }))).not.toBe(resourceKey(row('b', { kind: 'page', origin: 'Lien du message', title: 'Carte' })));
  expect(resourceKey(row('a', { title: 'Capture', attachment: true }))).not.toBe(resourceKey(row('b', { title: 'Capture', attachment: true })));
});

test('latest rows keep the newest version of each resource and every attachment', () => {
  const rows = [
    row('file-old', { path: '/one/report.md', createdAt: 1 }),
    row('page-old', { kind: 'page', origin: 'render.page', title: 'Carte des services', createdAt: 2 }),
    row('shot', { title: 'Capture', attachment: true, createdAt: 3 }),
    row('file-new', { path: '/one/report.md/', createdAt: 10 }),
    row('page-new', { kind: 'page', origin: 'render.page', title: 'Carte  des services', createdAt: 11 }),
    row('shot-2', { title: 'Capture', attachment: true, createdAt: 12 }),
  ];
  expect(latestRows(rows).map(item => item.id)).toEqual(['shot-2', 'page-new', 'file-new', 'shot']);
});

test('latest rows group inside the rows they receive, so the caller controls the scope', () => {
  const session = [row('file-a', { path: '/one/report.md', createdAt: 1 }), row('page-a', { kind: 'page', origin: 'render.page', title: 'Carte', createdAt: 2 })];
  const space = [...session, row('file-b', { path: '/one/report.md', createdAt: 9 }), row('page-b', { kind: 'page', origin: 'render.page', title: 'Carte', createdAt: 10 })];
  expect(latestRows(session).map(item => item.id)).toEqual(['page-a', 'file-a']);
  expect(latestRows(space).map(item => item.id)).toEqual(['page-b', 'file-b']);
});

test('equal timestamps resolve deterministically instead of depending on input order', () => {
  const rows = [row('b', { path: '/one/report.md', createdAt: 5 }), row('a', { path: '/one/report.md', createdAt: 5 })];
  expect(latestRows(rows).map(item => item.id)).toEqual(['a']);
  expect(latestRows([...rows].reverse()).map(item => item.id)).toEqual(['a']);
});

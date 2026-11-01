import { basename } from 'node:path';
import type { Artifact } from './artifacts';

/** The host clipboard rejects longer text; fail explicitly instead of truncating. */
export const CLIPBOARD_MAX = 32_000;
/** One locale key for every clipboard guard: the panel interpolates the same count. */
export const CLIPBOARD_OVERSIZE = 'Contenu trop volumineux pour le presse-papiers ({count} caractères maximum).';
export const textFormats = new Set(['MD', 'TXT', 'CSV', 'TSV', 'HTML', 'HTM']);
export type CopyMode = 'content' | 'path' | 'reference';
export type CopyPayload = { mode: CopyMode; text: string };

export function copyMode(item: Pick<Artifact, 'kind' | 'format' | 'path'>): CopyMode {
  if (item.kind === 'page' || textFormats.has(item.format)) return 'content';
  return item.path ? 'path' : 'reference';
}

/** Content when readable, otherwise the local path, otherwise the artifact name alone. */
export function copyPayload(item: Pick<Artifact, 'title' | 'path'>, content: string | null): CopyPayload {
  if (content !== null) return { mode: 'content', text: content };
  if (item.path) return { mode: 'path', text: item.path };
  return { mode: 'reference', text: item.title };
}

const reserved = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;
const extension = /\.([A-Za-z0-9]{1,10})$/;

/** A single safe download name: no separators, control characters or reserved device names. */
export function safeFilename(title: string, path: string | null, format: string): string {
  const source = path ? basename(path) : title;
  const parts = source.normalize('NFC')
    .replace(/[\u0000-\u001f\u007f/\\:*?"<>|]/g, ' ')
    .split(/\s+/)
    .filter(part => part && !/^\.+$/.test(part));
  let name = parts.join(' ').replace(/^\.+/, '').trim() || 'artifact';
  const wanted = /^[A-Za-z0-9]{1,10}$/.test(format) ? format.toLowerCase() : '';
  if (!extension.test(name) && wanted) name += '.' + wanted;
  const suffix = extension.exec(name)?.[0] ?? '';
  const stem = (suffix ? name.slice(0, -suffix.length) : name).replace(/[. ]+$/, '') || 'artifact';
  name = (reserved.test(stem) ? '_' + stem : stem) + suffix;
  if (name.length <= 120) return name;
  const short = (suffix ? name.slice(0, -suffix.length) : name).slice(0, 120 - suffix.length).replace(/[. ]+$/, '') || 'artifact';
  return short + suffix;
}

export function numberedFilename(name: string, index: number): string {
  if (index <= 0) return name;
  const suffix = extension.exec(name)?.[0] ?? '';
  const stem = suffix ? name.slice(0, -suffix.length) : name;
  return `${stem} (${index})${suffix}`;
}

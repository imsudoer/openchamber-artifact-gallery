import { basename, extname, resolve, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

export type Artifact = {
  id: string; sessionId: string; messageId: string; partId: string; position: number;
  title: string; kind: 'page' | 'image' | 'document' | 'table'; format: string;
  origin: string; createdAt: number; directory: string | null; path?: string; attachment?: boolean; inlineSvg?: number;
};
const imageExtensions = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg']);
const documentExtensions = new Set(['md', 'txt', 'pdf', 'html', 'htm', 'docx', 'xlsx', 'pptx', 'csv', 'tsv']);
export const localImagePattern = /(["'`])((?:file:\/\/|\/(?!\/)|[A-Za-z]:[\\/])[^"'`<>\n]*?\.(?:png|jpe?g|gif|webp))\1|url\(\s*((?:file:\/\/|\/(?!\/)|[A-Za-z]:[\\/])[^"'`<>()\s]*?\.(?:png|jpe?g|gif|webp))\s*\)/gi;
export const imageSources = (html: string): string[] => [...new Set([...html.matchAll(localImagePattern)].map(m => m[2] ?? m[3]))];
export function pageImages(html: string): { source: string; label?: string }[] {
  const found = new Map<string, string | undefined>();
  const add = (source: string | undefined, label?: string) => {
    const value = source?.trim();
    if (!value || /^data:/i.test(value)) return;
    const next = label?.trim() || undefined;
    if (!found.has(value) || (!found.get(value) && next)) found.set(value, next);
  };
  for (const tag of html.matchAll(/<img\b[^>]*>/gi)) {
    const src = /\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(tag[0]);
    const alt = /\balt\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag[0]);
    add(src?.[1] ?? src?.[2] ?? src?.[3], alt?.[1] ?? alt?.[2]);
  }
  for (const source of imageSources(html)) add(source);
  for (const url of html.matchAll(/url\(\s*(?:"([^"]+)"|'([^']+)'|([^)'"\s]+))\s*\)/gi)) add(url[1] ?? url[2] ?? url[3]);
  return [...found].map(([source, label]) => ({ source, ...(label ? { label } : {}) }));
}
export function pageSvgs(html: string): string[] {
  const result: string[] = [];
  const tokens = /<svg\b[^>]*\/>|<svg\b[^>]*>|<\/svg\s*>/gi;
  let depth = 0, start = 0, token;
  while ((token = tokens.exec(html))) {
    if (token[0].endsWith('/>')) { if (depth === 0) result.push(standaloneSvg(token[0])); continue; }
    if (!token[0].startsWith('</')) { if (depth === 0) start = token.index; depth++; continue; }
    if (depth === 0) continue;
    depth--;
    if (depth === 0) result.push(standaloneSvg(html.slice(start, tokens.lastIndex)));
  }
  return result;
}
const standaloneSvg = (svg: string) => /^<svg\b[^>]*\bxmlns\s*=/i.test(svg) ? svg : svg.replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
const svgTitle = (svg: string, fallback: string) => {
  const title = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(svg)?.[1];
  const label = /\baria-label\s*=\s*["']([^"']*)["']/i.exec(svg)?.[1];
  return (title && titleText(title)) || (label && titleText(label)) || fallback;
};
const object = (value: any) => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
const titleText = (text: string) => text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200);
const pageTitle = (html: string) => {
  const outsideSvg = html.replace(/<svg\b[\s\S]*?<\/svg\s*>/gi, ' ');
  return titleText(/<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(outsideSvg)?.[1] ?? /<h[1-3]\b[^>]*>([\s\S]*?)<\/h[1-3]>/i.exec(outsideSvg)?.[1] ?? 'Page');
};

export function pathFromSource(source: string, directory: string | null): string | null {
  if (!source || source.includes('\0')) return null;
  try {
    if (source.startsWith('file:')) return fileURLToPath(source);
    if (/^[a-z][a-z\d+.-]*:/i.test(source) || source.startsWith('//')) return null;
    const path = decodeURIComponent(source.replace(/[?#].*$/, ''));
    return isAbsolute(path) ? resolve(path) : directory ? resolve(directory, path) : null;
  } catch { return null; }
}

export function pageContent(part: any) {
  if (part?.type !== 'tool' || part.name !== 'openchamber_render') return null;
  const state = object(part.state), input = object(state.input);
  const parameters = input.parameters && typeof input.parameters === 'object' ? input.parameters : input;
  if (typeof parameters.html !== 'string' || !parameters.html.trim()) return null;
  const meta = object(state.metadata?.openchamber);
  const interrupted = parameters.awaitAnswer === true && state.status === 'error';
  if (!(state.status === 'completed' && meta.ok === true) && !interrupted) return null;
  return {
    html: parameters.html,
    title: typeof parameters.title === 'string' && parameters.title.trim() ? titleText(parameters.title) : pageTitle(parameters.html),
    answer: meta.answer?.answered === true ? meta.answer.data ?? null : null,
  };
}

function toolResult(part: any) {
  for (const content of part.state?.content ?? []) {
    if (content.type !== 'text' || typeof content.text !== 'string') continue;
    try { const result = JSON.parse(content.text); if (result?.ok === true) return result.data; } catch { /* Other tool text is not a result envelope. */ }
  }
  return null;
}

/** Only visible, identifiable deliverables; source patches and incidental tool logs are not artifacts. */
export function extractArtifacts(message: any, sessionId: string, directory: string | null): Artifact[] {
  if (message?.type === 'user') {
    return (Array.isArray(message.files) ? message.files : []).flatMap((file: any, position: number) => {
      if (typeof file.data !== 'string' || !/^(image\/(png|jpeg|gif|webp|svg\+xml)|application\/pdf)$/.test(file.mime)) return [];
      const partId = `attachment-${position}`;
      return [{ id: createHash('sha256').update(JSON.stringify([sessionId, message.id, partId])).digest('hex'), sessionId, messageId: message.id, partId, position, directory, createdAt: message.time?.created ?? 0, title: titleText(file.name || 'Pièce jointe'), kind: file.mime.startsWith('image/') ? 'image' : 'document', format: file.mime.split('/')[1].toUpperCase(), origin: 'Pièce jointe', attachment: true } as Artifact];
    });
  }
  if (!['assistant', 'user'].includes(message?.type) || !Array.isArray(message.content)) return [];
  const result: Artifact[] = [], seen = new Set<string>();
  const add = (position: number, data: Pick<Artifact, 'kind' | 'format' | 'title' | 'origin'> & { path?: string; inlineSvg?: number; key?: string }) => {
    const { key: explicitKey, ...artifact } = data;
    const partId = typeof message.content[position]?.id === 'string' ? message.content[position].id : String(position);
    const key = explicitKey ?? artifact.path ?? partId;
    if (seen.has(key)) return;
    seen.add(key);
    const identity = artifact.path ?? (artifact.inlineSvg === undefined ? 'page' : `inline-svg:${artifact.inlineSvg}`);
    const id = createHash('sha256').update(JSON.stringify([sessionId, message.id, partId, identity])).digest('hex');
    result.push({ id, sessionId, messageId: message.id, partId, position, directory, createdAt: message.time?.created ?? 0, ...artifact });
  };
  const file = (position: number, source: unknown, label: unknown, origin: string) => {
    if (typeof source !== 'string') return;
    const path = pathFromSource(source, directory);
    if (!path) return;
    const format = extname(path).slice(1).toLowerCase();
    if (!imageExtensions.has(format) && !documentExtensions.has(format)) return;
    add(position, { path, format: format.toUpperCase(), kind: imageExtensions.has(format) ? 'image' : ['csv', 'tsv', 'xlsx'].includes(format) ? 'table' : 'document', title: typeof label === 'string' && label.trim() ? titleText(label) : basename(path), origin });
  };
  message.content.forEach((part: any, position: number) => {
    const page = pageContent(part);
    if (page) {
      add(position, { kind: 'page', format: 'HTML', title: page.title, origin: 'render.page' });
      for (const image of pageImages(page.html)) file(position, image.source, image.label, 'Image de la page');
      pageSvgs(page.html).forEach((svg, index) => add(position, { kind: 'image', format: 'SVG', title: svgTitle(svg, `${page.title} · SVG ${index + 1}`), origin: 'SVG intégré', inlineSvg: index, key: `inline-svg:${index}` }));
    }
    if (part.type === 'file') file(position, part.url ?? part.source?.path, part.filename, 'Pièce jointe');
    if (part.type === 'text' && message.type === 'assistant' && typeof part.text === 'string') {
      // Code examples are not published deliverables.
      const text = part.text.replace(/```[\s\S]*?```/g, '');
      for (const match of text.matchAll(/!?\[([^\]\n]*)\]\((?:<([^>]+)>|([^\s)]+))(?:\s+"[^"\n]*")?\)/g)) file(position, match[2] ?? match[3], match[1], 'Lien du message');
    }
    if (part.type !== 'tool' || part.state?.status !== 'completed' || part.state?.metadata?.openchamber?.ok !== true) return;
    const input = object(part.state.input), parameters = object(input.parameters ?? input);
    if (part.name === 'openchamber' && input.action === 'file.open') file(position, parameters.path, undefined, 'Fichier présenté');
    if (part.name === 'openchamber_web' && input.action === 'browser.capture') {
      const data = toolResult(part);
      file(position, data?.path ?? data?.screenshot?.path, parameters.label, 'Capture navigateur');
    }
    if (part.name === 'openchamber_image') {
      const data = toolResult(part), generated = data?.images;
      const metadataImages = part.state.metadata.openchamber.images;
      for (const image of [...(Array.isArray(metadataImages) ? metadataImages : []), ...(Array.isArray(generated) ? generated : [])]) {
        file(position, typeof image === 'string' ? image : image?.path, undefined, 'Image générée');
      }
    }
  });
  return result;
}

/** Descending history crosses a move by restoring its previous directory. */
export function previousDirectory(message: any, current: string | null): string | null {
  return message.type === 'location-switched' ? message.previous?.location?.directory ?? null : current;
}

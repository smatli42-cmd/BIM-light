// Výsledek drawing_render pro klienta MCP (etapa K0): SVG z jádra → PNG jako obrázek MCP a popis; s path
// (2026-12-17) i uložení do souboru – cestu zadává AI, přípona .png nebo .svg určí formát. Jen most zapisuje na
// disk (základy 9, 13 – jádro soubory nezná). Složka musí existovat.
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, extname, isAbsolute } from 'node:path';
import { FileError, pathKey } from './files.ts';
import { svgToPng } from './png.ts';
import { error, text, type McpResult } from './result.ts';

/** Obrázky, které uložil tento most – ty smí při další kontrole přepsat bez ptaní. */
const own = new Set<string>();

/** Zapíše obrázek (PNG nebo SVG podle přípony) a vrátí cestu; cizí existující soubor jen s overwrite. */
export function saveImage(path: string, svg: string, png: Buffer, overwrite = false): string {
  if (!isAbsolute(path))
    throw new FileError(`Cesta obrázku musí být úplná (např. D:/vykresy/pult.png): ${path}`);
  const ext = extname(path).toLowerCase();
  if (ext !== '.png' && ext !== '.svg')
    throw new FileError(`Obrázek musí mít příponu .png nebo .svg: ${path}`);
  if (!existsSync(dirname(path))) throw new FileError(`Složka neexistuje: ${dirname(path)}`);
  if (existsSync(path) && !overwrite && !own.has(pathKey(path)))
    throw new FileError(`Obrázek ${path} už existuje – přepsat jen s overwrite: true`);
  writeFileSync(path, ext === '.png' ? png : svg);
  own.add(pathKey(path));
  return path;
}

/** Obrázek PNG a popis (kind, width, height, caption, saved = uložená cesta). */
export function imageReply(data: unknown, args: Record<string, unknown>): McpResult {
  const { path } = args;
  const d = data as { svg: string; width: number; height: number; caption: string; kind: string };
  const png = svgToPng(d.svg);
  let saved: string | null = null;
  if (typeof path === 'string' && path) {
    try {
      saved = saveImage(path, d.svg, png, args['overwrite'] === true);
    } catch (e) {
      if (e instanceof FileError) return error('file', e.message);
      throw e;
    }
  }
  const info = { kind: d.kind, width: d.width, height: d.height, caption: d.caption };
  return {
    content: [
      { type: 'image', data: png.toString('base64'), mimeType: 'image/png' },
      text(saved ? { ...info, saved } : info),
    ],
  };
}

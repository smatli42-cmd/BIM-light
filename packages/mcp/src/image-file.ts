// Výsledek drawing_render pro klienta MCP (etapa K0): SVG z jádra → PNG jako obrázek MCP a popis; s path
// (2026-12-17) i uložení do souboru – cestu zadává AI, přípona .png nebo .svg určí formát. Jen most zapisuje na
// disk (základy 9, 13 – jádro soubory nezná). Složka musí existovat.
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, extname, isAbsolute } from 'node:path';
import { FileError } from './files.ts';
import { svgToPng } from './png.ts';
import { error, text, type McpResult } from './result.ts';

/** Zapíše obrázek (PNG nebo SVG podle přípony) a vrátí cestu. */
export function saveImage(path: string, svg: string, png: Buffer): string {
  if (!isAbsolute(path))
    throw new FileError(`Cesta obrázku musí být úplná (např. D:/vykresy/pult.png): ${path}`);
  const ext = extname(path).toLowerCase();
  if (ext !== '.png' && ext !== '.svg')
    throw new FileError(`Obrázek musí mít příponu .png nebo .svg: ${path}`);
  if (!existsSync(dirname(path))) throw new FileError(`Složka neexistuje: ${dirname(path)}`);
  writeFileSync(path, ext === '.png' ? png : svg);
  return path;
}

/** Obrázek PNG a popis (kind, width, height, caption, saved = uložená cesta). */
export function imageReply(data: unknown, path: unknown): McpResult {
  const d = data as { svg: string; width: number; height: number; caption: string; kind: string };
  const png = svgToPng(d.svg);
  let saved: string | null = null;
  if (typeof path === 'string' && path) {
    try {
      saved = saveImage(path, d.svg, png);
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

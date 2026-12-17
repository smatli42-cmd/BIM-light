// Uložení obrázku z drawing_render do souboru (2026-12-17): cestu zadává AI, přípona .png nebo .svg určí formát.
// Jen most zapisuje na disk (základy 9, 13 – jádro soubory nezná). Složka musí existovat.
import { existsSync, writeFileSync } from 'node:fs';
import { dirname, extname, isAbsolute } from 'node:path';
import { FileError } from './files.ts';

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

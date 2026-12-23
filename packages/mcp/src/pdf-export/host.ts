// Export výkresů do PDF v mostu k AI: jádro sestaví bajty, most dodá písmo výkresu a převod loga, a soubory zapíše do
// složky, kterou zadala AI (základy 9, 13 – jádro soubory nezná).
import { existsSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, isAbsolute, join } from 'node:path';
import { infoValue, type Model, type PdfFileReply, type PdfReply } from '@bim-light/core';
import { exportPdf, type PdfEnv } from '@bim-light/core/pdf';
import { FileError } from '../files.ts';
import { svgToPng } from '../png.ts';

/** Písmo výkresu; je součástí webu i mostu. */
const FONT = new URL('../../../../apps/web/src/assets/fonts/osifont.ttf', import.meta.url);

/** Logo SVG jako PNG pro případ, že ho PDF neumí zapsat vektorově (text, přechody). */
function logo(m: Model): Map<string, Uint8Array> {
  const src = infoValue(m, 'officeLogo');
  const at = src.indexOf(',');
  if (!src.startsWith('data:image/svg') || at < 0) return new Map();
  const body = src.slice(at + 1);
  try {
    const svg = src.slice(0, at).endsWith(';base64')
      ? Buffer.from(body, 'base64').toString('utf8')
      : decodeURIComponent(body);
    return new Map([[src, svgToPng(svg, 2000)]]);
  } catch {
    // Vadné logo ohlásí export jménem.
    return new Map();
  }
}

export const nodePdfEnv = (m: Model): PdfEnv => ({
  fonts: [{ family: '', data: new Uint8Array(readFileSync(FONT)) }],
  images: logo(m),
  now: new Date(),
});

/** Sestaví soubory plánu nad modelem otevřeného souboru. */
export async function buildPdfReply(m: Model, plan: PdfReply): Promise<PdfReply> {
  const env = nodePdfEnv(m);
  const files: PdfFileReply[] = [];
  for (const f of plan.files) {
    const r = await exportPdf(m, { title: plan.title, sheetIds: f.sheetIds, options: plan }, env);
    const data = Buffer.from(r.bytes).toString('base64');
    files.push({
      ...f,
      pages: r.pages,
      bytes: r.bytes.length,
      layerNames: r.layers,
      notes: r.notes,
      data,
    });
  }
  return { ...plan, files };
}

/** Složka pro soubory: úplná cesta, existuje a (bez overwrite) nic v ní nepřepíše. */
export function checkFolder(path: unknown, names: readonly string[], overwrite: boolean): string {
  if (typeof path !== 'string' || !path)
    throw new FileError('Zadej path – úplnou cestu složky, kam se PDF uloží (např. D:/projekty/dum/pdf)');
  if (!isAbsolute(path))
    throw new FileError(`Cesta složky musí být úplná (např. D:/projekty/dum/pdf): ${path}`);
  if (!existsSync(path) || !statSync(path).isDirectory()) throw new FileError(`Složka neexistuje: ${path}`);
  const taken = overwrite ? undefined : names.find((n) => existsSync(join(path, basename(n))));
  if (taken !== undefined)
    throw new FileError(`Soubor ${join(path, taken)} už existuje – přepsat jen s overwrite: true`);
  return path;
}

/** Zapíše soubory (dočasný → přejmenování) a místo bajtů vrátí cestu. */
export function savePdfFiles(folder: string, reply: PdfReply): PdfReply {
  const files = reply.files.map(({ data, ...f }) => {
    // Jméno posílá připojená stránka: jen jméno souboru, nikdy cesta mimo zvolenou složku (RD-24).
    const target = join(folder, basename(f.name));
    const tmp = `${target}.ukladani`;
    try {
      writeFileSync(tmp, Buffer.from(data ?? '', 'base64'));
      renameSync(tmp, target);
    } catch (e) {
      rmSync(tmp, { force: true });
      throw new FileError(`Zápis ${target} selhal: ${e instanceof Error ? e.message : String(e)}`);
    }
    return { ...f, saved: target };
  });
  return { ...reply, files };
}

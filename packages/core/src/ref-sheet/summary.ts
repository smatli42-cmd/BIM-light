// Přehled listu pro pdf_open (navrh-pdf-podklad 5): hladiny s rolí, barvy, oblasti, texty razítka, hlášení
// čištění a varování (PDF bez vektorů, texty jako čáry – Rozhodl Code 10).
import { regionHas, type RefLayout, type RefRegion } from './regions.ts';
import { colorInfo, layerInfo } from './layers.ts';
import type { RefItem, RefSheet } from './types.ts';

/** Kolik textů razítka a legendy přehled ukáže (zbytek přes pdf_query). */
const TITLE_TEXTS = 40;

export const WARN_NO_VECTORS =
  'PDF bez vektorů: stránka je jen obrázek (sken); čáry nejdou číst, zbývá pdf_render.';
export const WARN_TEXT_AS_LINES =
  'Texty jsou nakreslené čarami (písmo SHX): čísla kót a titulky nejdou přečíst; řekni si o měřítko nebo jeden rozměr.';

/** Varování ke kvalitě listu. */
export function sheetWarnings(sheet: RefSheet): string[] {
  const out: string[] = [];
  const texts = sheet.items.filter((i) => i.kind === 'text').length;
  const graphics = sheet.items.length - texts;
  if (graphics === 0 && sheet.images > 0) out.push(WARN_NO_VECTORS);
  if (texts === 0 && graphics > 200) out.push(WARN_TEXT_AS_LINES);
  return out;
}

/** Počty položek podle druhu. */
export function kindCounts(items: readonly RefItem[]): Partial<Record<RefItem['kind'], number>> {
  const out: Partial<Record<RefItem['kind'], number>> = {};
  for (const it of items) out[it.kind] = (out[it.kind] ?? 0) + 1;
  return out;
}

/** Texty oblastí razítka a legendy (shora dolů, zleva doprava). */
function titleTexts(sheet: RefSheet, regions: readonly RefRegion[]) {
  const picked = regions.filter((r) => r.kind === 'title' || r.kind === 'legend');
  return sheet.items
    .filter(
      (i): i is Extract<RefItem, { kind: 'text' }> =>
        i.kind === 'text' && picked.some((r) => regionHas(r, i)),
    )
    .sort((a, b) => b.at.y - a.at.y || a.at.x - b.at.x)
    .slice(0, TITLE_TEXTS)
    .map((t) => t.str);
}

/** Přehled listu (bez položek); oblasti bez seznamu položek, texty listu mimo oblasti (titul listu). */
export function sheetSummary(sheet: RefSheet, layout: RefLayout | readonly RefRegion[]) {
  const { regions, sheetTexts } = 'regions' in layout ? layout : { regions: layout, sheetTexts: [] };
  const r1 = (x: number) => Math.round(x * 10) / 10;
  return {
    size: { w: r1(sheet.size.w), h: r1(sheet.size.h) },
    warnings: sheetWarnings(sheet),
    sourceLayers: sheet.sourceLayers,
    layers: layerInfo(sheet),
    colors: colorInfo(sheet),
    regions: regions.map(({ members: _members, ...r }) => ({
      ...r,
      rect: { x0: r1(r.rect.x0), y0: r1(r.rect.y0), x1: r1(r.rect.x1), y1: r1(r.rect.y1) },
    })),
    sheetTexts,
    titleTexts: titleTexts(sheet, regions),
    counts: kindCounts(sheet.items),
    images: sheet.images,
    report: sheet.report,
  };
}

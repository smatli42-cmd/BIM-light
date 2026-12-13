// Nejmenší formát (návrh výkresových listů 3.7, V3 bod 11): nejmenší formát z tabulky (A4 → A0, pak A4×n),
// do kterého se vejdou kresby s titulky, 2D kresba výkresu a razítko. Obsah drží polohu vůči pravému
// dolnímu rohu rámečku (tam je razítko), takže se při změně formátu posune jen vodorovně o rozdíl šířek.
import type { Primitive } from '../drawing/primitives.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { composeSheet } from './compose.ts';
import { frameRect, SHEET_FORMATS, type Rect } from './formats.ts';
import type { SheetFormat } from './types.ts';

/** Rozsah obsahu vůči pravému dolnímu rohu rámečku: šířka doleva a výška nahoru (mm). */
export interface ContentReach {
  readonly left: number;
  readonly up: number;
}

const corners = (r: Rect) => [
  { x: r.x, y: r.y },
  { x: r.x + r.w, y: r.y + r.h },
];
const points = (p: Primitive) => (p.kind === 'text' ? [p.at] : p.kind === 'line' ? p.points : p.polygon);

/** Kolik místa obsah výkresu potřebuje od pravého dolního rohu rámečku; neexistující výkres = null. */
export function contentReach(m: Model, sheetId: Id): ContentReach | null {
  const c = composeSheet(m, sheetId);
  if (!c) return null;
  const pts = [
    ...c.drawings.flatMap((d) => [...corners(d.rect), ...(d.title ? corners(d.title.rect) : [])]),
    // Papír: razítko, titulky a 2D kresba výkresu – bez ořezu a rámečku listu.
    ...c.paper.primitives
      .filter((p) => p.source.role !== 'trim' && p.source.role !== 'frame')
      .flatMap(points),
  ];
  const right = c.frame.x + c.frame.w;
  const bottom = c.frame.y;
  return {
    left: Math.max(0, ...pts.map((p) => right - p.x)),
    up: Math.max(0, ...pts.map((p) => p.y - bottom)),
  };
}

const fits = (f: SheetFormat, r: ContentReach) => {
  const fr = frameRect(f);
  return r.left <= fr.w + 1e-6 && r.up <= fr.h + 1e-6;
};

/** Nejmenší formát z tabulky, kam se obsah vejde (nejdřív v dnešní orientaci); nic se nevejde = null. */
export function smallestFormat(m: Model, sheetId: Id): SheetFormat | null {
  const sheet = m.sheets[sheetId];
  const reach = contentReach(m, sheetId);
  if (!sheet || !reach) return null;
  const turn = sheet.format.landscape;
  for (const d of SHEET_FORMATS)
    for (const landscape of d.landscapeOnly ? [true] : [turn, !turn]) {
      const f = { key: d.key, landscape };
      if (fits(f, reach)) return f;
    }
  return null;
}

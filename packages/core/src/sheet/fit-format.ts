// Nejmenší formát (návrh výkresových listů 3.7, V3 bod 11): nejmenší formát z tabulky (A4 → A0, pak A4×n),
// do kterého se vejdou kresby s titulky, 2D kresba výkresu a razítko. Obsah drží polohu vůči pravému
// dolnímu rohu rámečku (tam je razítko), takže se při změně formátu posune jen vodorovně o rozdíl šířek.
import { maxOf } from '../geometry/index.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { textWidth } from '../drawing/text-width.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { composeSheet } from './compose.ts';
import { frameRect, sheetFrame, SHEET_FORMATS, type Rect } from './formats.ts';
import type { SheetFormat, SheetFrame } from './types.ts';

/** Rozsah obsahu vůči pravému dolnímu rohu rámečku: šířka doleva a výška nahoru (mm). */
export interface ContentReach {
  readonly left: number;
  readonly up: number;
}

const corners = (r: Rect) => [
  { x: r.x, y: r.y },
  { x: r.x + r.w, y: r.y + r.h },
];
/** Rezerva na širší písmo a výška nad / pod kotvou (kotva = střed velkých písmen, text-place.ts). */
const WIDE_FONT = 1.25;
const HALF = 0.6;

/** Obálka textu: šířka podle zarovnání, výška kolem kotvy. */
function textCorners(p: Extract<Primitive, { kind: 'text' }>) {
  const w = textWidth(p.text, p.heightMm) * WIDE_FONT;
  const x0 = p.align === 'right' ? p.at.x - w : p.align === 'center' ? p.at.x - w / 2 : p.at.x;
  const dy = p.heightMm * HALF;
  return [
    { x: x0, y: p.at.y - dy },
    { x: x0 + w, y: p.at.y + dy },
  ];
}

const points = (p: Primitive) =>
  p.kind === 'text' ? textCorners(p) : p.kind === 'line' ? p.points : p.polygon;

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
    left: maxOf(
      pts.map((p) => right - p.x),
      0,
    ),
    up: maxOf(
      pts.map((p) => p.y - bottom),
      0,
    ),
  };
}

const fits = (f: SheetFormat, r: ContentReach, frame: SheetFrame) => {
  const fr = frameRect(f, frame);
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
      if (fits(f, reach, sheetFrame(sheet))) return f;
    }
  return null;
}

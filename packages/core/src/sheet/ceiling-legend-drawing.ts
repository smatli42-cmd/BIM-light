// Legenda podhledů na výkrese (podhledy P6): vzorek čáry nebo šrafy a vedle něj popis, ve dvou sloupcích. Skladba má vlastní
// řádek přes celou šířku. Levý horní roh je v bodě 0,0, řádky jdou dolů jako u výkazu.
import type { Drawing, Primitive } from '../drawing/primitives.ts';
import { vec } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { ceilingLegend, ceilingLegendView, type CeilingLegendRow } from '../ceiling-sheet/legend.ts';
import type { ScheduleDef } from '../schedule/types.ts';
import { sheetLook } from './look.ts';
import { cellText } from './schedule-cells.ts';
import { TITLE_BLOCK_SIZE } from './title-block.ts';

/** Rozměry (mm na papíře): sloupec, řádek a vzorek. */
const COLUMN = TITLE_BLOCK_SIZE.w / 2 - 2;
const ROW = 5.5;
const SWATCH = { w: 13, h: 3.8 } as const;

function swatch(
  r: CeilingLegendRow,
  x: number,
  y: number,
  frame: CeilingLegendRow['stroke'],
  id: string,
): Primitive[] {
  const source = { role: 'vzorek legendy', elementId: id };
  const area = [
    vec(x, y - SWATCH.h / 2),
    vec(x + SWATCH.w, y - SWATCH.h / 2),
    vec(x + SWATCH.w, y + SWATCH.h / 2),
    vec(x, y + SWATCH.h / 2),
  ];
  if (r.stroke)
    return [
      { kind: 'line', points: [vec(x, y), vec(x + SWATCH.w, y)], closed: false, stroke: r.stroke, source },
    ];
  if (r.tag) {
    const { stroke, text } = r.tag;
    const at = vec(x + SWATCH.w / 2, y);
    return [
      { kind: 'line', points: area, closed: true, stroke, source },
      { kind: 'text', at, text, heightMm: SWATCH.h / 2, angle: 0, color: stroke.color, source },
    ];
  }
  return [
    ...(r.hatch ? [{ ...r.hatch, polygon: area, origin: vec(x, y), source }] : []),
    ...(frame ? [{ kind: 'line' as const, points: area, closed: true, stroke: frame, source }] : []),
  ];
}

/** Kresba legendy; pohled chybí = null. */
export function drawCeilingLegend(m: Model, def: ScheduleDef): Drawing | null {
  const view = ceilingLegendView(m, def);
  if (!view) return null;
  const look = sheetLook(m.display);
  const rows = ceilingLegend(m, view);
  const types = rows.filter((r) => !r.stroke && !r.tag);
  const lines = rows.filter((r) => r.stroke || r.tag);
  const half = Math.ceil(lines.length / 2);
  const cell = (r: CeilingLegendRow, col: number, row: number): Primitive[] => {
    const [x, y] = [col * (COLUMN + 4), -(row + 0.5) * ROW];
    const at = { x: x + SWATCH.w + 3, y, text: r.label, bold: false, right: false };
    return [...swatch(r, x, y, look.grid, def.id), cellText(at, look, def.id)];
  };
  return {
    scale: 1,
    primitives: [
      ...types.flatMap((r, i) => cell(r, 0, i)),
      ...lines.flatMap((r, i) => cell(r, i < half ? 0 : 1, types.length + (i % Math.max(1, half)))),
    ],
  };
}

// Legenda podhledů na výkrese (podhledy P6): vzorek čáry nebo šrafy a vedle něj popis, ve dvou sloupcích. Skladba má vlastní
// řádek přes celou šířku. Levý horní roh je v bodě 0,0, řádky jdou dolů jako u výkazu.
import { fixtureSign } from '../ceiling-fixture/sign.ts';
import type { Drawing, Primitive } from '../drawing/primitives.ts';
import { vec } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { ceilingLegend, ceilingLegendView, type CeilingLegendRow } from '../ceiling-sheet/legend.ts';
import type { ScheduleDef } from '../schedule/types.ts';
import { scheduleLook } from '../table-style/resolve.ts';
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
  if (r.fixture) {
    const { body, stroke } = r.fixture;
    // Značka se do vzorku zmenší nebo zvětší, poměr stran zůstane.
    const k = Math.min(SWATCH.w / body.width, SWATCH.h / body.depth);
    const small = { ...body, width: body.width * k, depth: body.depth * k };
    const at = vec(x + SWATCH.w / 2, y);
    return fixtureSign(small, { at, ex: vec(1, 0), stroke, source, scale: 1 });
  }
  return [
    ...(r.hatch ? [{ ...r.hatch, polygon: area, origin: vec(x, y), source }] : []),
    ...(frame ? [{ kind: 'line' as const, points: area, closed: true, stroke: frame, source }] : []),
  ];
}

/** Řádek do dvou sloupců: čára, výška nebo zařízení; skladba má celou šířku. */
const isMark = (r: CeilingLegendRow): boolean => !!(r.stroke || r.tag || r.fixture);

/** Kresba legendy; pohled chybí = null. */
export function drawCeilingLegend(m: Model, def: ScheduleDef): Drawing | null {
  const view = ceilingLegendView(m, def);
  if (!view) return null;
  const look = scheduleLook(m, def);
  const rows = ceilingLegend(m, view);
  const types = rows.filter((r) => !isMark(r));
  const lines = rows.filter(isMark);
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

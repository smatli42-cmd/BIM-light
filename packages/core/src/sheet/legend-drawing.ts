// Legenda situace na výkrese (navrh-situace 6.7): bílé pole s barevnými vzorky, popisy a uvedením zdroje. Počátek je
// v levém dolním rohu a řádky rostou nahoru, takže pole stojí na razítku, i když řádků přibude nebo ubude.
import type { Drawing, Primitive } from '../drawing/primitives.ts';
import { textWidth } from '../drawing/text-width.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { ScheduleDef } from '../schedule/types.ts';
import { legendView } from '../schedule/source-site-legend.ts';
import { SITE_ROLE } from '../site-plan/corner.ts';
import { siteNotes } from '../site-plan/credit.ts';
import { siteLegend, type LegendRow } from '../site-plan/legend.ts';
import { MASK_COLOR, SYMBOL_MASK_ROLE } from '../symbol/types.ts';
import { scheduleLook } from '../table-style/resolve.ts';
import type { SheetLook } from './look.ts';
import { lookFont } from './schedule-cells.ts';
import { TITLE_BLOCK_SIZE } from './title-block.ts';

/** Rozměry pole (mm na papíře): šířka jako razítko, řádek, okraj a vzorek. */
const WIDTH = TITLE_BLOCK_SIZE.w;
const ROW = 5;
const MARGIN = 4;
const SWATCH = { w: 15, h: 3.4 } as const;

const box = (x: number, y: number, w: number, h: number): Vec2[] => [
  vec(x, y),
  vec(x + w, y),
  vec(x + w, y + h),
  vec(x, y + h),
];

function swatch(r: LegendRow, y: number, id: string): Primitive[] {
  const area = box(MARGIN, y - SWATCH.h / 2, SWATCH.w, SWATCH.h);
  const source = { role: 'vzorek legendy', elementId: id };
  if (!r.fill)
    return r.stroke
      ? [{ kind: 'line', points: [vec(MARGIN, y), vec(MARGIN + SWATCH.w, y)], closed: false, stroke: r.stroke, source }]
      : [];
  return [
    { kind: 'fill', polygon: area, ...r.fill, source },
    ...(r.stroke ? [{ kind: 'line' as const, points: area, closed: true, stroke: r.stroke, source }] : []),
  ];
} // prettier-ignore

/** Zalomí text na šířku pole. */
export function wrap(text: string, h: number, width: number): string[] {
  const out: string[] = [];
  for (const word of text.split(' ')) {
    const last = out.at(-1);
    if (last !== undefined && textWidth(`${last} ${word}`, h) * 1.15 <= width)
      out[out.length - 1] = `${last} ${word}`; // prettier-ignore
    else out.push(word);
  }
  return out;
}

const label = (at: Vec2, text: string, h: number, look: SheetLook, id: string): Primitive => ({
  kind: 'text',
  at,
  text,
  heightMm: h,
  angle: 0,
  align: 'left',
  ...lookFont(look),
  color: look.color,
  source: { role: 'scheduleText', elementId: id },
});

/** Kresba legendy situace; pohled chybí = null. */
export function drawSiteLegend(m: Model, def: ScheduleDef): Drawing | null {
  const view = legendView(m, def);
  if (!view) return null;
  const look = scheduleLook(m, def);
  const rows = siteLegend(m, view);
  const small = look.g.labelHeight;
  const credit = siteNotes(m, view).flatMap((t) => wrap(t, small, WIDTH - 2 * MARGIN));
  const line = small * 1.7;
  const height = 2 * MARGIN - 1 + rows.length * ROW + credit.length * line;
  const frame = box(0, 0, WIDTH, height);
  const top = height - MARGIN + 0.5 - ROW / 2;
  return {
    scale: 1,
    primitives: [
      { kind: 'fill', polygon: frame, color: MASK_COLOR, transparency: 0, source: { role: SYMBOL_MASK_ROLE, elementId: def.id } },
      ...rows.flatMap((r, i) => [
        ...swatch(r, top - i * ROW, def.id),
        label(vec(MARGIN + SWATCH.w + 4, top - i * ROW), r.label, look.g.valueHeight, look, def.id),
      ]),
      ...credit.map((t, i) => ({
        ...label(vec(MARGIN, MARGIN - 1 + line * (credit.length - i - 0.5)), t, small, look, def.id),
        source: { role: SITE_ROLE.credit },
      })),
      { kind: 'line', points: frame, closed: true, stroke: look.block, source: { role: 'scheduleGrid', elementId: def.id } },
    ],
  }; // prettier-ignore
}

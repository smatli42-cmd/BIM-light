// Části půdorysné značky okna a dveří (ČSN 01 3420): pomůcky kresby, dveřní křídlo s obloukem otvírání,
// posuvné křídlo se šipkou, sklo a profily křídel pole. Pera a barvy přichází z funkce grafiky (Ctx).
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import { hasSash, slides } from '../panel-grid/types.ts';
import type { Detail } from '../style/types.ts';
import type { ShapedPanel } from './outline.ts';
import { bodyPoint, type FillPlace } from './place.ts';

export type XV = readonly [number, number];

export interface Ctx {
  readonly p: FillPlace;
  readonly cut: Stroke;
  readonly thin: Stroke;
  readonly id: string;
}

export const line = (
  c: Ctx,
  pts: readonly XV[],
  role: string,
  stroke = c.thin,
  closed = false,
): Primitive => ({
  kind: 'line',
  points: pts.map(([x, v]) => bodyPoint(c.p, x, v)),
  closed,
  stroke,
  source: { elementId: c.id, role },
});

export const box = (c: Ctx, x0: number, x1: number, v0: number, v1: number, role: string, stroke = c.thin) =>
  line(
    c,
    [
      [x0, v0],
      [x1, v0],
      [x1, v1],
      [x0, v1],
    ],
    role,
    stroke,
    true,
  );

/** Rozsah pole po šířce v rovině řezu (u oblouku a kruhu se bere spodní obdélník pole). */
const spanOf = (sp: ShapedPanel): [number, number] => [sp.rect.x0, sp.rect.x1];

/** Dveřní křídlo otevřené o 90° do strany otvírání a oblouk otvírání (ČSN 01 3420). */
function doorLeaf(c: Ctx, sp: ShapedPanel, v: number): Primitive[] {
  const [a, b] = spanOf(sp);
  const w = b - a;
  const hinge = sp.panel.hinge === 'left' ? a : b;
  const dir = sp.panel.hinge === 'left' ? 1 : -1;
  const leaf = c.p.type.door.leaf;
  const arc: XV[] = Array.from({ length: 13 }, (_, i) => {
    const t = (Math.PI / 2) * (i / 12);
    return [hinge + dir * w * Math.sin(t), v + w * Math.cos(t)];
  });
  return [
    box(c, hinge, hinge + dir * leaf, v, v + w, 'křídlo dveří', c.cut),
    line(c, arc, 'oblouk otvírání'),
  ];
}

/** Posuvné křídlo: obdélník u líce rámu na straně otvírání a šipka směru posunu. */
function slidingLeaf(c: Ctx, sp: ShapedPanel, v: number): Primitive[] {
  const [a, b] = spanOf(sp);
  const t = Math.max(20, c.p.type.door.leaf);
  const dir = sp.panel.hinge === 'right' ? 1 : -1;
  const mid = (a + b) / 2;
  const len = (b - a) / 3;
  const tip = mid + (dir * len) / 2;
  return [
    box(c, a, b, v, v + t, 'posuvné křídlo', c.cut),
    line(
      c,
      [
        [mid - (dir * len) / 2, v + t + 60],
        [tip, v + t + 60],
      ],
      'šipka posunu',
    ),
    line(
      c,
      [
        [tip - dir * 60, v + t + 30],
        [tip, v + t + 60],
        [tip - dir * 60, v + t + 90],
      ],
      'šipka posunu',
    ),
  ];
}

export function panelMarks(c: Ctx, sp: ShapedPanel, d0: number, d1: number, detail: Detail): Primitive[] {
  const op = sp.panel.op;
  if (op === 'door') return doorLeaf(c, sp, d1);
  if (op === 'door-slide') return slidingLeaf(c, sp, d1);
  const [a, b] = spanOf(sp);
  const mid = (d0 + d1) / 2;
  const out: Primitive[] = [
    line(
      c,
      [
        [a, mid],
        [b, mid],
      ],
      'sklo',
    ),
  ];
  const sash = c.p.type.frame.sash;
  if (detail === 'fine' && hasSash(op) && sash > 0) {
    out.push(box(c, a, Math.min(b, a + sash), d0 + 10, d1, 'křídlo'));
    out.push(box(c, Math.max(a, b - sash), b, d0 + 10, d1, 'křídlo'));
  }
  if (slides(op)) {
    const dir = sp.panel.hinge === 'right' ? 1 : -1;
    const m = (a + b) / 2;
    const tip = m + dir * Math.min(250, (b - a) / 3);
    out.push(
      line(
        c,
        [
          [m, d1 + 60],
          [tip, d1 + 60],
        ],
        'šipka posunu',
      ),
    );
    out.push(
      line(
        c,
        [
          [tip - dir * 60, d1 + 30],
          [tip, d1 + 60],
          [tip - dir * 60, d1 + 90],
        ],
        'šipka posunu',
      ),
    );
  }
  return out;
}

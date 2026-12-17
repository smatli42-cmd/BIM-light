// Části půdorysné značky okna a dveří (ČSN 01 3420): pomůcky kresby, dveřní křídlo s obloukem otvírání,
// posuvné křídlo se šipkou, sklo a profily křídel pole. Pera a barvy přichází z funkce grafiky (Ctx).
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import { hasSash, slides } from '../panel-grid/types.ts';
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

/** Otevírání dveří v půdorysu (položka door.planSwing): tvar, úhel otevření (°) a čára oblouku. */
export interface DoorSwing {
  readonly shape: 'arc' | 'line' | 'none';
  readonly angle: number;
  /** Čára oblouku / spojnice; null = tenká čára prvku. */
  readonly stroke: Stroke | null;
}

/** Křídla v poli okna uvnitř dveří a dveřní pole v typu okna: oblouk 90° (ČSN 01 3420). */
export const DEFAULT_SWING: DoorSwing = { shape: 'arc', angle: 90, stroke: null };

export interface PanelMarkOptions {
  readonly swing: DoorSwing;
  /** Profily křídel u otvíravých polí (položka door.planSash); null = nekreslí se. */
  readonly sash: Stroke | null;
}

/** Hodnota blízká nule = přesně nula (svislé křídlo při 90° bez šumu cos(π/2)). */
const snap = (x: number): number => (Math.abs(x) < 1e-12 ? 0 : x);

/** Dveřní křídlo otevřené o úhel α do strany otvírání a oblouk (nebo spojnice) otvírání (ČSN 01 3420). */
function doorLeaf(c: Ctx, sp: ShapedPanel, v: number, s: DoorSwing): Primitive[] {
  const [a, b] = spanOf(sp);
  const w = b - a;
  const hinge = sp.panel.hinge === 'left' ? a : b;
  const dir = sp.panel.hinge === 'left' ? 1 : -1;
  const leaf = c.p.type.door.leaf;
  const al = s.angle === 90 ? Math.PI / 2 : (s.angle * Math.PI) / 180;
  const [cs, sn] = [snap(Math.cos(al)), snap(Math.sin(al))];
  const p1: XV = [hinge + dir * sn * leaf, v - cs * leaf];
  const body = line(
    c,
    [[hinge, v], p1, [p1[0] + dir * cs * w, p1[1] + sn * w], [hinge + dir * cs * w, v + sn * w]],
    'křídlo dveří',
    c.cut,
    true,
  );
  if (s.shape === 'none') return [body];
  const beta = Math.PI / 2 - al;
  const arc: XV[] = Array.from({ length: 13 }, (_, i) => {
    const t = al * (i / 12) + beta;
    return [hinge + dir * w * Math.sin(t), v + w * Math.cos(t)];
  });
  const path = s.shape === 'line' ? arc.filter((_, i) => i === 0 || i === 12) : arc;
  return [body, line(c, path, 'oblouk otvírání', s.stroke ?? c.thin)];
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

/** Šipka směru posunu u posuvného pole okna. */
function slideArrow(c: Ctx, sp: ShapedPanel, a: number, b: number, v: number): Primitive[] {
  const dir = sp.panel.hinge === 'right' ? 1 : -1;
  const m = (a + b) / 2;
  const tip = m + dir * Math.min(250, (b - a) / 3);
  const shaft: XV[] = [
    [m, v + 60],
    [tip, v + 60],
  ];
  const head: XV[] = [
    [tip - dir * 60, v + 30],
    [tip, v + 60],
    [tip - dir * 60, v + 90],
  ];
  return [line(c, shaft, 'šipka posunu'), line(c, head, 'šipka posunu')];
}

export function panelMarks(
  c: Ctx,
  sp: ShapedPanel,
  d0: number,
  d1: number,
  o: PanelMarkOptions,
): Primitive[] {
  const op = sp.panel.op;
  if (op === 'door') return doorLeaf(c, sp, d1, o.swing);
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
  if (o.sash && hasSash(op) && sash > 0) {
    out.push(box(c, a, Math.min(b, a + sash), d0 + 10, d1, 'křídlo', o.sash));
    out.push(box(c, Math.max(a, b - sash), b, d0 + 10, d1, 'křídlo', o.sash));
  }
  if (slides(op)) out.push(...slideArrow(c, sp, a, b, d1));
  return out;
}

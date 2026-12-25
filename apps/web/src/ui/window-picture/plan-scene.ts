// Půdorys ostění: stěna s vrstvami, parapety pod rovinou řezu, rám, sloupky, křídla a otevření. Souřadnice
// x po stěně (zleva při pohledu zevnitř), d od vnějšího líce dovnitř.
import { slides, turnsSideways, type WindowType } from '@bim-light/core';
import { f1, line, poly, rad } from '../field-picture/drawing.ts';
import type { P2 } from '../field-picture/solids.ts';
import { corners, hatched, mapped, type Hatch, type Mapper } from './base.ts';
import { isSolid, picParts, sillSide, type PicPanel } from './parts.ts';
import { layerPolygon, openingEdge, revealStrip, type WallDepths } from './wall-edge.ts';

export interface PlanScene {
  readonly t: WindowType;
  readonly d: WallDepths;
  readonly m: Mapper;
  readonly s: number;
  readonly id: string;
  /** Kolik stěny vedle otvoru (mm). */
  readonly beside: number;
  readonly swing: boolean;
}

const box = (c: PlanScene, cls: string, x0: number, x1: number, a: number, b: number, k: string): string =>
  poly(cls, mapped(corners(x0, a, x1, b), c.m), k);

/** Parapety a práh pod rovinou řezu. */
function below(c: PlanScene): string {
  const { t, d } = c;
  const { inner, outer } = t.sills;
  let out = '';
  if (outer.on && d.exterior) {
    const e = sillSide(t, 'outer');
    out += box(c, 'sl g', -e, t.width + e, -outer.overhang, d.front, 'sout soutover soutside');
  }
  if (inner.on) {
    const e = sillSide(t, 'inner');
    out += box(c, 'sl g', -e, t.width + e, d.back, d.total + inner.overhang, 'sin sinover sinside sinth');
  }
  if (t.kind === 'door' && t.door.threshold > 0) out += box(c, 'sl', 0, t.width, d.front, d.back, 'thr');
  return out;
}

function wall(c: PlanScene): string {
  const { t, d } = c;
  let out = '';
  for (const side of ['left', 'right'] as const) {
    const edge = openingEdge(t, d, side);
    const pts = (a: number, b: number) =>
      layerPolygon(edge, a, b, c.beside).map(([u, v]) => c.m(side === 'left' ? -u : t.width + u, v));
    const layer = (a: number, b: number, k?: string, kind?: Hatch) => {
      if (b - a < 0.5) return '';
      return kind ? hatched(pts(a, b), c.id, kind, k) : poly('pl', pts(a, b), k);
    };
    out += layer(0, d.plaster) + layer(d.plaster, d.c0, 'overlap layers', 'i');
    out += layer(d.c0, d.c1, 'core', 'm') + layer(d.c1, d.total);
    const strip = revealStrip(t, d, side)?.map(([u, v]) => c.m(side === 'left' ? -u : t.width + u, v));
    if (strip) out += hatched(strip, c.id, 'i', 'overlap layers');
  }
  return out;
}

const arcPath = (c: PlanScene, a: P2, b: P2, r: number, left: boolean): string => {
  const [p, q] = [c.m(...a), c.m(...b)];
  const len = f1(r * c.s);
  return `<path class="sy" data-d="op" d="M${f1(p[0])} ${f1(p[1])}A${len} ${len} 0 0 ${left ? 0 : 1} ${f1(q[0])} ${f1(q[1])}"/>`;
};

/** Dveřní křídlo: posuvné pootevřené, otvíravé otevřené kolmo s obloukem. */
function leaf(c: PlanScene, q: PicPanel): string {
  const { t, d } = c;
  const { x0, x1 } = q.rect;
  const left = q.panel.hinge === 'left';
  const [hinge, dir, len, th] = [left ? x0 : x1, left ? 1 : -1, x1 - x0, t.door.leaf];
  if (slides(q.panel.op)) {
    const shift = dir * len * 0.55;
    const way = line('sy', c.m(x0, d.back + 60), c.m(x1, d.back + 60), 'op');
    return box(c, 'lf', x0 + shift, x1 + shift, d.back - th, d.back, 'leaf') + way;
  }
  const open = box(c, 'lf', hinge, hinge + dir * th, d.back, d.back + len, 'leaf');
  return open + arcPath(c, [hinge, d.back + len], [hinge + dir * len, d.back], len, left);
}

/** Křídlo okna: profily, sklo a pootevření tence. */
function sash(c: PlanScene, q: PicPanel): string {
  const { t, d } = c;
  const { x0, x1 } = q.rect;
  const [sw, fd] = [t.frame.sash, t.frame.depth];
  const [a, b, g] = [d.front + fd * 0.22, d.back + Math.min(18, fd * 0.2), d.front + fd / 2];
  let out = box(c, 'm sa', x0, x0 + sw, a, b, 'sash') + box(c, 'm sa', x1 - sw, x1, a, b, 'sash');
  out += box(c, 'gls', x0 + sw, x1 - sw, g - 18, g + 18, 'glazing');
  if (slides(q.panel.op)) out += line('sy', c.m(x0 + sw, d.back + 70), c.m(x1 - sw, d.back + 70), 'op');
  if (!c.swing || !turnsSideways(q.panel.op)) return out;
  const left = q.panel.hinge === 'left';
  const [hinge, dir, len] = [left ? x0 : x1, left ? 1 : -1, x1 - x0];
  const tip: P2 = [hinge + dir * len * Math.cos(rad(28)), b + len * Math.sin(rad(28))];
  return (
    out + line('sy', c.m(hinge, b), c.m(...tip), 'op') + arcPath(c, tip, [hinge + dir * len, b], len, left)
  );
}

function panel(c: PlanScene, q: PicPanel): string {
  if (isSolid(q)) return leaf(c, q);
  if (q.sash) return sash(c, q);
  if (q.panel.fill === 'none') return '';
  const g = c.d.front + c.t.frame.depth / 2;
  return box(c, 'gls', q.rect.x0, q.rect.x1, g - 18, g + 18, 'glazing');
}

/** Pole v půdorysu: z polí nad sebou (nadsvětlík) jen spodní. */
function lowest(panels: readonly PicPanel[]): PicPanel[] {
  const by = new Map<number, PicPanel>();
  for (const q of panels) {
    const key = Math.round(q.rect.x0);
    const old = by.get(key);
    if (!old || q.rect.z0 < old.rect.z0) by.set(key, q);
  }
  // Pole přes celou šířku nad sloupci se kryje s krajním polem pod sebou.
  return [...by.values()];
}

export function planScene(c: PlanScene): string {
  const { t, d } = c;
  const p = picParts(t);
  const [a, b] = [t.joint, t.joint + t.frame.width];
  const k = 'fw fd color place off';
  let out = below(c) + wall(c);
  out += box(c, 'm', a, b, d.front, d.back, k) + box(c, 'm', t.width - b, t.width - a, d.front, d.back, k);
  for (const x of p.bars.filter((q) => q.dir === 'cols'))
    out += box(c, 'm', x.rect.x0, x.rect.x1, d.front, d.back, 'bar');
  return (
    out +
    lowest(p.panels)
      .map((q) => panel(c, q))
      .join('')
  );
}

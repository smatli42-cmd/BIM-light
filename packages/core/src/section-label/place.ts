// Kde popiska okna, dveří a stěny v řezu a pohledu stojí (docs/navrh-editor-popisek.md P5). Prvek viděný zepředu má
// popisku na středu (Revit), prvek proříznutý řezem vedle sebe před lícem jako v půdorysu. Místo, kde už je kóta,
// text nebo jiná popiska, se vynechá a zkusí se další. Posunutá popiska stojí, kam ji člověk dal.
import type { Primitive } from '../drawing/primitives.ts';
import { textWidth } from '../drawing/text-width.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { LabelLayout } from '../label/layout.ts';
import { labelReach } from '../label/reach.ts';
import { boxOf, middle, touches, type Box } from './box.ts';

/** Odstup popisek nad sebou (mm na papíře). */
const STEP = 1;

/** Kde prvek na výkrese je. */
export interface Stand {
  /** Viditelná část prvku. */
  readonly part: Box;
  /** Strana, na kterou jde popiska proříznutého prvku (1 = vpravo); 0 = prvek je vidět zepředu. */
  readonly side: 1 | -1 | 0;
  /** Mezera od líce (mm výkresu). */
  readonly gap: number;
}

/** Texty a kóty, kterým se popiska vyhne. */
export function obstacles(prims: readonly Primitive[], scale: number): Box[] {
  return prims.flatMap((p): Box[] => {
    if (p.kind === 'text') {
      const h = p.heightMm * scale;
      const w = textWidth(p.text, h);
      const x = p.align === 'left' ? 0 : p.align === 'right' ? -w : -w / 2;
      const [c, s] = [Math.cos(p.angle), Math.sin(p.angle)];
      const at = (u: number, v: number): Vec2 => ({ x: p.at.x + u * c - v * s, y: p.at.y + u * s + v * c });
      return [boxOf([at(x, -h / 2), at(x + w, -h / 2), at(x + w, h / 2), at(x, h / 2)])];
    }
    if (p.kind !== 'line') return [];
    const dim = !!p.source.dimensionId || p.source.role === 'kolečko popisky';
    return dim ? [boxOf(p.points)] : [];
  });
}

export const labelBox = (l: LabelLayout): Box => boxOf([...l.areas.flat(), l.center]);

/** Místa od nejlepšího; `size` = rozvržení popisky se středem v počátku. */
function candidates(st: Stand, size: LabelLayout, scale: number): Vec2[] {
  const o = { x: 0, y: 0 };
  const mid = middle(st.part);
  const step = labelReach(size, o, { x: 0, y: 1 }) + labelReach(size, o, { x: 0, y: -1 }) + STEP * scale;
  const beside = (side: 1 | -1) =>
    side > 0
      ? st.part.x1 + st.gap + labelReach(size, o, { x: -1, y: 0 })
      : st.part.x0 - st.gap - labelReach(size, o, { x: 1, y: 0 });
  const xs = st.side ? [beside(st.side), beside(st.side > 0 ? -1 : 1)] : [mid.x];
  const rows = st.side ? [0, 1, -1] : [0, 1, -1, 2, -2];
  return xs.flatMap((x) => rows.map((k) => ({ x, y: mid.y + k * step })));
}

/** Střed popisky; `put` ji rozvrhne na místě, `taken` jsou obsazené obdélníky. */
export function freeSpot(
  st: Stand,
  put: (at: Vec2) => LabelLayout,
  scale: number,
  taken: readonly Box[],
): Vec2 {
  const all = candidates(st, put({ x: 0, y: 0 }), scale);
  const free = all.find((at) => {
    const box = labelBox(put(at));
    return !taken.some((t) => touches(box, t));
  });
  return free ?? (all[0] as Vec2);
}

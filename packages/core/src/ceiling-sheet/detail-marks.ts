// Značka detailu v pohledu na strop (P6, předloha): kroužek na místě, kde detail podhled řeže, a na odkazové čárce D1.
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { markGraphics } from '../section/mark.ts';
import { annotationState } from '../view/effective.ts';
import { sectionSubject } from '../view/item-layer.ts';
import type { View } from '../view/types.ts';
import { detailShape } from './detail-shape.ts';
import { detailsOf } from './follow-details.ts';

/** Poloměr kroužku a délky odkazu, které se zkoušejí (mm papíru). */
const CIRCLE = 3.2;
const REACH = [8, 12, 16] as const;
const DIRS = 12;
const SIDES = 24;

const circle = (c: Vec2, r: number): Vec2[] =>
  Array.from({ length: SIDES }, (_, i) => {
    const a = (i * 2 * Math.PI) / SIDES;
    return { x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) };
  });

/** Body, kterým se popisek vyhne: rohy rámečků s výškou. */
const obstacles = (drawn: readonly Primitive[]): Vec2[] =>
  drawn.flatMap((p) => (p.kind === 'line' && p.source.role === 'výška podhledu' ? [...p.points] : []));

/** Střed popisku: nejblíž, kde nekryje výšku úrovně ani jiný detail. */
function placeMark(at: Vec2, r: number, scale: number, taken: readonly Vec2[]): Vec2 {
  const spots = REACH.flatMap((l) =>
    Array.from({ length: DIRS }, (_, i) => {
      const a = Math.PI / 4 + (i * 2 * Math.PI) / DIRS;
      return { x: at.x + l * scale * Math.cos(a), y: at.y + l * scale * Math.sin(a) };
    }),
  );
  const free = (c: Vec2) => taken.every((p) => Math.hypot(p.x - c.x, p.y - c.y) > 2.2 * r);
  return spots.find(free) ?? (spots[0] as Vec2);
}

/** Značky detailů pohledu; `drawn` = kresba podhledů, které se vyhnou. */
export function drawDetailMarks(m: Model, view: View, drawn: readonly Primitive[]): Primitive[] {
  if (!view.ceilingSheet) return [];
  const taken = obstacles(drawn);
  return detailsOf(m, view.id).flatMap((s): Primitive[] => {
    const shape = s.ceilingDetail && detailShape(m, s.ceilingDetail);
    if (!shape || !annotationState(m.display, view, sectionSubject(s), s.annotationLayerId).visible)
      return [];
    const g = markGraphics(m, view, s);
    const [thin, letter] = [g.item('section.markArrow')?.stroke, g.item('section.markLetter')?.stroke];
    if (!g.effect.visible || !letter) return [];
    const heightMm = Number(g.itemState('section.markLetter').options['size']) * 0.7;
    const [r, half] = [CIRCLE * view.scale, heightMm * view.scale];
    const c = placeMark(shape.at, half, view.scale, taken);
    taken.push(c, shape.at);
    const l = Math.hypot(c.x - shape.at.x, c.y - shape.at.y);
    const edge = {
      x: shape.at.x + ((c.x - shape.at.x) * r) / l,
      y: shape.at.y + ((c.y - shape.at.y) * r) / l,
    };
    // Popisek leží na poličce, ke které čárka přijde z bližší strany.
    const under = c.y - heightMm * 0.75 * view.scale;
    const near = c.x >= shape.at.x ? -half : half;
    const shelf = [edge, { x: c.x + near, y: under }, { x: c.x - near, y: under }];
    const source = { elementId: s.id, role: 'značka detailu' };
    const stroke = thin ?? letter;
    return [
      { kind: 'line', points: circle(shape.at, r), closed: true, stroke, source },
      { kind: 'line', points: shelf, closed: false, stroke, source },
      { kind: 'text', at: c, text: s.mark, heightMm, angle: 0, bold: true, color: letter.color, source },
    ];
  });
}

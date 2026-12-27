// Kóty, výškové kóty, popisy skladby a 2D kresba řezu v rámečku výběru (pravidla-interakce: kóty 12) – podle
// nakreslených čar, takže rámeček bere právě to, co je v řezu vidět. Prvky stavby dává sectionPickBox.
import type { Vec2 } from '../geometry/index.ts';
import type { Primitive } from '../drawing/primitives.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { inRect, chainTouchesRect, polygonTouchesRect, type Rect } from '../selection/rect.ts';
import { drawSection } from './draw.ts';

/** Anotace, která patří tomuto řezu a jde v něm vybrat. */
function own(m: Model, sectionId: Id, id: Id): boolean {
  const a = m.sectionDims[id] ?? m.levelDims[id] ?? m.compositionTags[id];
  if (a) return a.sectionId === sectionId;
  const o = m.drafts[id]?.owner;
  return o?.kind === 'section' && o.sectionId === sectionId;
}

const pointsOf = (p: Primitive): readonly Vec2[] =>
  p.kind === 'line' ? p.points : p.kind === 'text' ? [p.at] : p.polygon;

const touches = (p: Primitive, r: Rect) =>
  p.kind === 'text'
    ? inRect(p.at, r)
    : p.kind === 'line'
      ? chainTouchesRect(p.points, r)
      : polygonTouchesRect(pointsOf(p), r);

/** Anotace řezu v rámečku a–b (u, z v mm): celé, s `crossing` i protnuté; `box` null = všechny. */
export function sectionAnnotationBox(
  m: Model,
  sectionId: Id,
  box: readonly [Vec2, Vec2] | null,
  crossing = false,
): Id[] {
  const byId = new Map<Id, Primitive[]>();
  for (const p of drawSection(m, sectionId).primitives) {
    const id = p.source.dimensionId ?? p.source.elementId;
    if (!id || !own(m, sectionId, id)) continue;
    const list = byId.get(id);
    if (list) list.push(p);
    else byId.set(id, [p]);
  }
  if (!box) return [...byId.keys()];
  const [a, b] = box;
  const r: Rect = {
    ...{ x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x) },
    ...{ y0: Math.min(a.y, b.y), y1: Math.max(a.y, b.y) },
  };
  return [...byId].flatMap(([id, ps]) =>
    ps.every((p) => pointsOf(p).every((q) => inRect(q, r))) || (crossing && ps.some((p) => touches(p, r)))
      ? [id]
      : [],
  );
}

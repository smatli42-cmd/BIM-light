// Řídicí kóty poloměru a úhlu v bloku profilu (ED5, STAV-editor-2d Rozhodl Code 54): obrys zůstane spojený.
// Poloměr zaoblení mezi dvěma čarami → oblouk zůstane tečný a čáry se k němu zkrátí / prodlouží (AutoCAD znovu
// Zaoblit). Úhel → otočí se konec druhé čáry a s ním všechny body kresby, které na něm leží (navazující čára).
import { shapeOfSegment } from '../drafting/ops/curve.ts';
import { withFilletRadius } from '../drafting/ops/fillet-radius.ts';
import { arcSegment, shapeSegments } from '../drafting/path.ts';
import { shapeVertices, withVertex } from '../drafting/transform.ts';
import type { DraftItem, DraftShape } from '../drafting/types.ts';
import { dist, rotate, type Path, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { paperDrafts } from '../sheet/paper-drafts.ts';

/** Konce položek splývající s kresbou (spoj obrysu, jako Spojit). */
const TOL = 0.1;

type Line = Extract<DraftShape, { kind: 'line' }>;

/** Čára bloku, jejíž konec leží v bodě `p` (jiná než `skip`): položka a index konce. */
function lineAt(m: Model, blockId: Id, p: Vec2, skip: Id): { d: DraftItem; end: 0 | 1 } | null {
  for (const d of paperDrafts(m, 'block', blockId)) {
    if (d.id === skip || d.shape.kind !== 'line') continue;
    if (dist(d.shape.a, p) <= TOL) return { d, end: 0 };
    if (dist(d.shape.b, p) <= TOL) return { d, end: 1 };
  }
  return null;
}

/**
 * Oblouk, na který čára navazuje jen z jedné strany: konec u čáry stojí, středový úhel i směr v něm zůstanou
 * a posune se volný konec, takže se obrys nepřeruší (ED5-1). null = i druhý konec na něčem leží.
 */
function radiusFromEnd(
  m: Model,
  blockId: Id,
  arc: DraftItem,
  seg: Path,
  fixed: 'start' | 'end',
  r: number,
): Model | null {
  if (arc.shape.kind !== 'arc') return null;
  const free = fixed === 'start' ? seg.end : seg.start;
  const taken = paperDrafts(m, 'block', blockId).some(
    (d) =>
      d.id !== arc.id &&
      d.shape.kind !== 'dim' &&
      shapeSegments(d.shape).some((x) => dist(x.start, free) <= TOL || dist(x.end, free) <= TOL),
  );
  if (taken) return null;
  const { center, radius } = arc.shape;
  const [at, k] = [seg[fixed], r / radius];
  const moved = { x: at.x + (center.x - at.x) * k, y: at.y + (center.y - at.y) * k };
  return {
    ...m,
    drafts: { ...m.drafts, [arc.id]: { ...arc, shape: { ...arc.shape, center: moved, radius: r } } },
  };
}

/**
 * Oblouk `arc` (samostatná položka) s poloměrem `r`, když na oba jeho konce navazují čáry: konce se posunou
 * po čarách, oblouk zůstane tečný. null = oblouk není zaoblení mezi čarami (změní se jen poloměr).
 */
export function profileFilletArc(m: Model, blockId: Id, arc: DraftItem, r: number): Model | string | null {
  if (arc.shape.kind !== 'arc') return null;
  const seg = arcSegment(arc.shape.center, arc.shape.radius, arc.shape.start, arc.shape.end);
  const bulge = seg.kind === 'arc' ? seg.bulge : 0;
  const l1 = lineAt(m, blockId, seg.start, arc.id);
  const l2 = lineAt(m, blockId, seg.end, arc.id);
  if (!l1 !== !l2) return radiusFromEnd(m, blockId, arc, seg, l1 ? 'start' : 'end', r);
  if (!l1 || !l2 || l1.d.id === l2.d.id) return null;
  const far = (l: { d: DraftItem; end: 0 | 1 }) => {
    const s = l.d.shape as Line;
    return l.end === 0 ? s.b : s.a;
  };
  const path = withFilletRadius(
    { points: [far(l1), seg.start, seg.end, far(l2)], bulges: [0, bulge, 0, 0], closed: false },
    1,
    r,
  );
  if (typeof path === 'string') return path;
  const [, p1, p2] = path.points as [Vec2, Vec2, Vec2];
  const drafts = { ...m.drafts };
  drafts[l1.d.id] = { ...l1.d, shape: withVertex(l1.d.shape, l1.end, p1) };
  drafts[l2.d.id] = { ...l2.d, shape: withVertex(l2.d.shape, l2.end, p2) };
  drafts[arc.id] = { ...arc, shape: shapeOfSegment({ kind: 'arc', start: p1, end: p2, bulge: bulge }) };
  return { ...m, drafts };
}

/** Bod `far` otočený kolem `v` o `delta` (rad) i se všemi body kresby bloku, které na něm leží. */
export function profileRotateEnd(m: Model, blockId: Id, v: Vec2, far: Vec2, delta: number): Model | string {
  const to = rotate(far, v, delta);
  const drafts = { ...m.drafts };
  let moved = 0;
  for (const d of paperDrafts(m, 'block', blockId)) {
    if (d.shape.kind === 'dim' || d.shape.kind === 'circle' || d.shape.kind === 'arc') continue;
    let shape: DraftShape = d.shape;
    shapeVertices(d.shape).forEach((q, i) => {
      if (dist(q, far) <= TOL) shape = withVertex(shape, i, to);
    });
    if (shape === d.shape) continue;
    if (d.locked) return '2D kresba je zamčená – kóta ji neotočí';
    drafts[d.id] = { ...d, shape };
    moved++;
  }
  return moved ? { ...m, drafts } : 'Kóta úhlu není navázaná na kresbu profilu';
}

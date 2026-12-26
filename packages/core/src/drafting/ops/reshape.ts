// Měřítko a Protáhnout tvaru 2D kresby (AutoCAD SCALE / STRETCH; návrh Editor 2D -2, 4.2). Měřítko mění body,
// poloměry i výšku textu (Rozhodl Code 9); Protáhnout posune body uvnitř okna, oblouk drží vyboulení,
// kružnice a text se posunou, když je uvnitř jejich střed / vložný bod (Rozhodl Code 10).
import { add, mul, sub, type Vec2 } from '../../geometry/index.ts';
import { fail } from '../../commands/types.ts';
import { arcSegment } from '../path.ts';
import type { DraftPath, DraftShape } from '../types.ts';
import { shapeOfSegment } from './curve.ts';

/** Tvar zvětšený / zmenšený k bodu `c` poměrem k > 0. */
export function scaleShape(s: DraftShape, c: Vec2, k: number): DraftShape {
  if (!(k > 0) || !Number.isFinite(k)) fail('invalid', 'Poměr měřítka musí být větší než 0');
  const f = (p: Vec2) => add(c, mul(sub(p, c), k));
  const path = (p: DraftPath): DraftPath => ({ ...p, points: p.points.map(f) });
  switch (s.kind) {
    case 'line':
      return { ...s, a: f(s.a), b: f(s.b) };
    case 'polyline':
      return { ...s, path: path(s.path) };
    case 'arc':
    case 'circle':
      return { ...s, center: f(s.center), radius: s.radius * k };
    case 'hatch':
      return { ...s, boundary: path(s.boundary), holes: s.holes.map(path) };
    case 'text':
      return { ...s, at: f(s.at), height: s.height * k };
    case 'label':
      return { ...s, tip: f(s.tip), elbow: f(s.elbow), height: s.height * k, ...(s.tips && { tips: s.tips.map(f) }) }; // prettier-ignore
    case 'dim':
      return { ...s, points: s.points.map(f) };
  }
}

export interface StretchBox {
  readonly a: Vec2;
  readonly b: Vec2;
}

export const inBox = (box: StretchBox, p: Vec2): boolean =>
  p.x >= Math.min(box.a.x, box.b.x) - 1e-9 &&
  p.x <= Math.max(box.a.x, box.b.x) + 1e-9 &&
  p.y >= Math.min(box.a.y, box.b.y) - 1e-9 &&
  p.y <= Math.max(box.a.y, box.b.y) + 1e-9;

/** Tvar po protažení: body uvnitř okna se posunou o vektor; null = žádný bod uvnitř. */
export const stretchShape = (s: DraftShape, box: StretchBox, v: Vec2): DraftShape | null =>
  stretchShapeWhere(s, (p) => inBox(box, p), v);

/** Protažení s obecnou oblastí `inside` (polorovina u řídicí kóty profilu, ED5). */
export function stretchShapeWhere(s: DraftShape, inside: (p: Vec2) => boolean, v: Vec2): DraftShape | null {
  const f = (p: Vec2) => (inside(p) ? add(p, v) : p);
  const path = (p: DraftPath): DraftPath => ({ ...p, points: p.points.map(f) });
  const any = (ps: readonly Vec2[]) => ps.some((p) => inside(p));
  switch (s.kind) {
    case 'line':
      return any([s.a, s.b]) ? { ...s, a: f(s.a), b: f(s.b) } : null;
    case 'polyline':
      return any(s.path.points) ? { ...s, path: path(s.path) } : null;
    case 'hatch':
      return any([...s.boundary.points, ...s.holes.flatMap((h) => h.points)])
        ? { ...s, boundary: path(s.boundary), holes: s.holes.map(path) }
        : null;
    case 'arc': {
      const seg = arcSegment(s.center, s.radius, s.start, s.end);
      if (!any([seg.start, seg.end])) return inside(s.center) ? { ...s, center: add(s.center, v) } : null;
      return shapeOfSegment({ ...seg, start: f(seg.start), end: f(seg.end) });
    }
    case 'circle':
      return inside(s.center) ? { ...s, center: add(s.center, v) } : null;
    case 'text':
      return inside(s.at) ? { ...s, at: add(s.at, v) } : null;
    case 'label':
      return any([s.tip, s.elbow, ...(s.tips ?? [])])
        ? { ...s, tip: f(s.tip), elbow: f(s.elbow), ...(s.tips && { tips: s.tips.map(f) }) }
        : null;
    case 'dim':
      return any(s.points) ? { ...s, points: s.points.map(f) } : null;
  }
}

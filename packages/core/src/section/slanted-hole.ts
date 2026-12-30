// Obdélníkový otvor stěny v pohledu: díra je jen v líci stěny. Šikmo k pohledu je půdorys otvoru širší o tloušťku
// stěny – v té části je za hranou díry ostění, ne průhled (zkušební stavby 9-2).
import { rect } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { openingFootprint } from '../opening/footprint.ts';
import { openingLevels } from '../opening/geometry.ts';
import type { Opening } from '../opening/types.ts';
import type { Wall } from '../wall/types.ts';
import { bodyPoint, fillPlace } from '../window/place.ts';
import { toFrame, type SectionFrame } from './frame.ts';

/** Otvor v pohledu: díra v líci (po omítku v ostění) a část, kterou je vidět skrz stěnu až k rámu. */
export interface ViewHole {
  readonly hole: readonly (readonly Vec2[])[];
  readonly clear: readonly (readonly Vec2[])[];
}

type Span = readonly [number, number];

/** Vodorovná hrana ve výkrese: rozsah u a hloubka středu. */
function edge(f: SectionFrame, a: Vec2, b: Vec2): { readonly span: Span; readonly d: number } {
  const [p, q] = [toFrame(f, a), toFrame(f, b)];
  return { span: [Math.min(p.u, q.u), Math.max(p.u, q.u)], d: (p.d + q.d) / 2 };
}
const nearest = (list: ReturnType<typeof edge>[]) => [...list].sort((a, b) => a.d - b.d);

/** Kde za dírou v líci končí průhled: u okna rám, u otvoru bez výplně zadní líc. */
function endOfReveal(model: Model, o: Opening, f: SectionFrame): Span | undefined {
  const p = fillPlace(model, o);
  if (!p) return undefined;
  return nearest(
    [p.frameDepth, p.frameDepth + p.type.frame.depth].map((v) =>
      edge(f, bodyPoint(p, 0, v), bodyPoint(p, p.width, v)),
    ),
  )[0]?.span;
}

/** Díra otvoru v úsecích `spans` (rozsahy půdorysu otvoru, které prorazí přední líc). */
export function slantedHole(
  model: Model,
  o: Opening,
  wall: Wall,
  f: SectionFrame,
  spans: readonly Span[],
): ViewHole {
  const { bottom, top } = openingLevels(model, o, wall);
  const boxes = (within: readonly Span[]) =>
    spans.flatMap((s) => {
      const a = Math.max(s[0], ...within.map((w) => w[0]));
      const b = Math.min(s[1], ...within.map((w) => w[1]));
      return b - a > 1e-3 ? [rect(a, bottom, b, top)] : [];
    });
  const ring = openingFootprint(model, o, wall);
  const plain = boxes([]);
  if (wall.path.kind !== 'line' || ring.length !== 4) return { hole: plain, clear: plain };
  const [p0, p1, p2, p3] = ring as [Vec2, Vec2, Vec2, Vec2];
  const [face, back] = nearest([edge(f, p0, p1), edge(f, p3, p2)]);
  if (!face || !back) return { hole: plain, clear: plain };
  const hole = boxes([face.span]);
  // Kolmo k pohledu ostění vidět není.
  if (Math.abs(face.span[0] - back.span[0]) < 1 || o.kind === 'niche') return { hole, clear: hole };
  return { hole, clear: boxes([face.span, endOfReveal(model, o, f) ?? back.span]) };
}

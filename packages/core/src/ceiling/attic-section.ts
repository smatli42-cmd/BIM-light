// Podhled v podkroví v řezu (P10, maketa stav Podkroví): desky šikmin a kolínek, profily pod krokvemi, čárkovaná hranice
// započítané plochy, sklon a kroužky ve zlomech.
import { clipRect, rect, type PlanePolygon } from '../covering/polygon.ts';
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import { textWidth } from '../drawing/text-width.ts';
import type { Vec2 } from '../geometry/index.ts';
import { levelTextSize } from '../level-dim/symbol.ts';
import type { Model } from '../model/types.ts';
import { atticLimit } from '../room/attic.ts';
import { cropToRange, horizontal, type CutPiece } from '../section/cut.ts';
import { atFrame, lineIntervals, toFrame, type SectionFrame } from '../section/frame.ts';
import { meshCutAt } from '../section/mesh-section.ts';
import type { Section, SectionRange } from '../section/types.ts';
import { zAt } from '../wall-roof/underside.ts';
import { atticDims } from './attic-dims.ts';
import { atticBodies, type AtticBody } from './attic-bodies.ts';
import { atticShape } from './attic-parts.ts';
import { slopeAngle, type SlopePart } from './attic.ts';
import { ceilingThickness } from './library.ts';
import { boxOf } from './level-box.ts';
import { ringsOf } from './segments.ts';
import type { ShownCeiling } from './shown.ts';
import type { CeilingSolved } from './solve.ts';

const BIG = 1e7;
const CIRCLE = 24;

function sectionOf(x: AtticBody, f: SectionFrame): PlanePolygon[] {
  const { mesh } = x;
  if (mesh) return f.parts.flatMap((p) => clipRect(meshCutAt([mesh], f, p), rect(p.u0, -BIG, p.u1, BIG)));
  return lineIntervals(f, ringsOf(x.polygons)).map(([a, b]) => ({
    outer: rect(a, x.z0, b, x.z1),
    holes: [],
  }));
}

/** Řezané desky šikmin a kolínek po vrstvách skladby. */
export const cutAttic = (
  m: Model,
  s: CeilingSolved,
  f: SectionFrame,
  range: SectionRange | null,
): CutPiece[] =>
  (s.slopes.length ? atticBodies(m, s, true) : []).flatMap((x) =>
    sectionOf(x, f).flatMap((p): CutPiece[] => {
      const shapes = cropToRange([p], range);
      const b = boxOf(p.outer);
      const layer = x.layer ?? 0;
      const materialId = x.type.layers[layer]?.materialId ?? '';
      const band = horizontal(b.x0, b.x1, b.y0, b.y1 - b.y0);
      return shapes.length ? [{ elementId: s.ceiling.id, materialId, core: false, shapes, band, layer }] : [];
    }),
  );

const d0 = (f: SectionFrame, u: number) => f.parts.find((p) => u >= p.u0 && u <= p.u1)?.d0 ?? 0;

/** Kus šikminy v řezu: konce viditelného líce. */
interface Cut {
  readonly part: SlopePart;
  readonly a: Vec2;
  readonly b: Vec2;
}
const slopeCuts = (s: CeilingSolved, f: SectionFrame): Cut[] =>
  s.slopes.flatMap((part) =>
    lineIntervals(f, ringsOf(part.polygons)).map(([u0, u1]) => {
      const at = (u: number) => ({ x: u, y: zAt(part.plane, atFrame(f, u, d0(f, u))) });
      return { part, a: at(u0), b: at(u1) };
    }),
  );

type Line = (points: readonly Vec2[], closed: boolean, stroke: Stroke, role: string) => Primitive;

/** Profily roštu kolmo nad šikminou, po rozteči závěsů jako nad vodorovnou částí. */
function profiles({ part, a, b }: Cut, line: Line, stroke: Stroke): Primitive[] {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const l = Math.hypot(dx, dy);
  if (l < 100) return [];
  const [ux, uy] = [dx / l, dy / l];
  const n = Math.max(1, Math.round(l / part.type.grid.hangerSpacing));
  const from = ceilingThickness(part.type);
  const [w, h] = part.type.grid.kind === 'timber' ? [50, 30] : [60, 27];
  return Array.from({ length: n }, (_, i) => {
    const t = ((i + 0.5) * l) / n;
    const p = (along: number, up: number) => ({
      x: a.x + ux * (t + along) - uy * up,
      y: a.y + uy * (t + along) + ux * up,
    });
    const box = [p(-w / 2, from), p(w / 2, from), p(w / 2, from + h), p(-w / 2, from + h)];
    return line(box, true, stroke, 'profil roštu podhledu');
  });
}

/** Místa, kde řez protíná zlom. */
function crossings(m: Model, s: CeilingSolved, f: SectionFrame): Vec2[] {
  return atticShape(m, s).joints.flatMap((j) => {
    const [a, b] = [toFrame(f, j.a), toFrame(f, j.b)];
    return f.parts.flatMap((p) => {
      const [da, db] = [a.d - p.d0, b.d - p.d0];
      if (da > 0 === db > 0) return [];
      const t = da / (da - db);
      const u = a.u + (b.u - a.u) * t;
      return u >= p.u0 && u <= p.u1 ? [{ x: u, y: j.a.z + (j.b.z - j.a.z) * t }] : [];
    });
  });
}

const circle = (c: Vec2, r: number): Vec2[] =>
  Array.from({ length: CIRCLE }, (_, i) => {
    const t = (2 * Math.PI * i) / CIRCLE;
    return { x: c.x + r * Math.cos(t), y: c.y + r * Math.sin(t) };
  });

/** Řeže se šikmina po spádu? Šikmo k němu by sklon ani míry s kresbou nesouhlasily. */
function downhill({ part, a, b }: Cut): boolean {
  const seen = (Math.atan2(Math.abs(b.y - a.y), Math.abs(b.x - a.x)) * 180) / Math.PI;
  return Math.abs(seen - slopeAngle(part.plane)) <= 0.5;
}

/** Sklon pod šikminou. */
function angles(cuts: readonly Cut[], put: (at: Vec2, text: string) => Primitive, size: number): Primitive[] {
  const shown = new Set<string>();
  return cuts.filter(downhill).flatMap(({ part, a, b }) => {
    const deg = slopeAngle(part.plane);
    const text = `${String(Math.round(deg * 10) / 10).replace('.', ',')}°`;
    if (shown.has(text) || Math.abs(b.x - a.x) < size * 2) return [];
    shown.add(text);
    // Pod šikminou uvnitř místnosti: od nižšího konce ke zlomu se stropem.
    const [low, high] = a.y < b.y ? [a, b] : [b, a];
    const mid = { x: low.x + (high.x - low.x) * 0.6, y: low.y + (high.y - low.y) * 0.6 };
    return [put({ x: mid.x + Math.sign(high.x - low.x) * size, y: mid.y - size * 1.2 }, text)];
  });
}

/** Kraje místnosti ve výšce `y` pod šikminami. */
function clearAt(cuts: readonly Cut[], [u0, u1]: readonly [number, number], y: number): [number, number] {
  const mid = (u0 + u1) / 2;
  const at = cuts.flatMap(({ a, b }) =>
    Math.min(a.y, b.y) < y && Math.max(a.y, b.y) > y ? [a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y)] : [],
  );
  return [
    Math.max(u0, ...at.filter((u) => u > u0 && u < mid)),
    Math.min(u1, ...at.filter((u) => u < u1 && u > mid)),
  ];
}

/** Čárkovaná hranice započítané plochy přes místnost s popisem; kam se celý nevejde, je jen výška jako v půdorysu. */
function limitLine(
  m: Model,
  x: ShownCeiling,
  f: SectionFrame,
  line: Line,
  size: number,
  cuts: readonly Cut[],
  folds: readonly Vec2[],
) {
  const stroke = x.g.item('ceiling.limit')?.stroke;
  if (!stroke) return [];
  const y = x.s.floor + atticLimit(m);
  const height = `${atticLimit(m)
    .toLocaleString('cs')
    .replace(/\u00a0/g, ' ')} mm`;
  const long = `hranice ${height} (započítaná plocha)`;
  // Vršek předstěny těsně nad hranicí by popis přeškrtl, ten pak stojí pod ní.
  const under = folds.some((p) => p.y > y && p.y < y + size * 1.6);
  const label = ([a, b]: [number, number]) => ({
    at: { x: (a + b) / 2, y: y + size * (under ? -0.8 : 0.8) },
    text: textWidth(long, size) + size < b - a ? long : `h = ${height}`,
    stroke,
  });
  return lineIntervals(f, ringsOf(x.s.plan)).flatMap(([u0, u1]) => [
    line(
      [
        { x: u0, y },
        { x: u1, y },
      ],
      false,
      stroke,
      'hranice započítané plochy',
    ),
    label(clearAt(cuts, [u0, u1], y + size * 1.3)),
  ]);
}

/** Vše, co řez podkrovím ukazuje navíc k deskám. */
export function drawAtticDetails(m: Model, s: Section, x: ShownCeiling, f: SectionFrame): Primitive[] {
  if (!x.s.slopes.length) return [];
  const elementId = x.s.ceiling.id;
  const heightMm = levelTextSize(m.display.paperSizes);
  const size = heightMm * s.scale;
  const line: Line = (points, closed, stroke, role) => {
    return { kind: 'line', points, closed, stroke, source: { elementId, role } };
  };
  const put = (at: Vec2, text: string, color: string, role: string): Primitive => {
    return { kind: 'text', at, text, heightMm, angle: 0, color, source: { elementId, role } };
  };
  const cuts = slopeCuts(x.s, f);
  const [grid, level, joint] = [
    x.g.item('ceiling.grid')?.stroke,
    x.g.item('ceiling.level')?.stroke,
    x.g.item('ceiling.joint')?.stroke,
  ];
  const folds = crossings(m, x.s, f);
  const across = !s.ceilingDetail && level && cuts.length > 0 && cuts.every(downhill);
  const rooms = across ? lineIntervals(f, ringsOf(x.s.plan)) : [];
  const all = [
    ...rooms.flatMap((r) => atticDims(m, s, x.s, r, folds, (y) => clearAt(cuts, r, y))),
    ...(grid ? cuts.flatMap((c) => profiles(c, line, grid)) : []),
    ...(s.ceilingDetail
      ? []
      : limitLine(m, x, f, line, size, cuts, folds).map((q) =>
          'kind' in q ? q : put(q.at, q.text, q.stroke.color, 'hranice započítané plochy'),
        )),
    ...(level ? angles(cuts, (at, text) => put(at, text, level.color, 'sklon podhledu'), size) : []),
    ...(joint ? folds.map((c) => line(circle(c, size * 0.7), true, joint, 'zlom podhledu')) : []),
  ];
  const { range } = s;
  const inside = (p: Vec2) => !range || (p.y >= range.bottom && p.y <= range.top);
  return all.filter((p) => (p.kind === 'line' ? p.points.every(inside) : p.kind !== 'text' || inside(p.at)));
}

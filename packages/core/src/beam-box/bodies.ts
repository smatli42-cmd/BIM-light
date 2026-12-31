// Tělesa kaslíku: průřez každé vrstvy tažený po délce úseku. Vrstvy jdou od viditelného líce dovnitř stejně jako
// v podhledu, takže sádrokarton i fólie z podhledu do kaslíku přechází bez přerušení. Řez, 3D, IFC i výkaz berou totéž.
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import { triangulateShape } from '../geometry/triangulate-rings.ts';
import type { Id } from '../ids/index.ts';
import { recentModels } from '../memo/model-memo.ts';
import { facesMesh } from '../mesh/crease.ts';
import { outwardMesh } from '../mesh/check.ts';
import type { TriMesh } from '../mesh/types.ts';
import type { Model } from '../model/types.ts';
import { signedArea } from '../slab/geometry.ts';
import { half } from './half.ts';
import { atBox, type BoxFrame } from './hull.ts';
import type { BoxSide } from './sides.ts';
import { zAt } from '../wall-roof/underside.ts';
import { solvedBox, type BoxSolved, type BoxSpan } from './solve.ts';

export interface BoxBody {
  /** Pořadí vrstvy obložení; izolace v kaslíku je za poslední. */
  readonly layer: number;
  readonly materialId: Id;
  readonly fill: boolean;
  readonly mesh: TriMesh;
}

/** Průřez (x napříč, y výška) a rozsah po délce. */
interface Bar {
  readonly shape: readonly Vec2[];
  readonly s0: number;
  readonly s1: number;
}

/** Těleso průřezu taženého po délce. */
export function barMesh(f: BoxFrame, { shape, s0, s1 }: Bar): TriMesh {
  const at = (p: Vec2, s: number): Vec3 => ({ ...atBox(f, s, p.x), z: p.y });
  const pts = signedArea(shape) < 0 ? [...shape].reverse() : shape;
  const faces: Vec3[][] = pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length] as Vec2;
    return [at(p, s0), at(p, s1), at(q, s1), at(q, s0)];
  });
  for (const t of triangulateShape(pts)) {
    const tri = t.map((i) => pts[i] as Vec2);
    const own = signedArea(tri) < 0 ? tri.reverse() : tri;
    faces.push(own.map((p) => at(p, s0)));
    faces.push([...own].reverse().map((p) => at(p, s1)));
  }
  return outwardMesh(facesMesh(faces));
}

/** Konec čáry vrstvy ve vzdálenosti `d` od viditelného líce na jedné straně, zvenku dovnitř. */
function endOf(e: BoxSide, d: number, zb: number, out: 1 | -1): Vec2[] {
  // Šikmý podhled na roštu končí svisle, vrstvy střechy v pokosu.
  const miter = e.surface?.of === 'roof' ? half(e.tilt) : 0;
  if (!e.face) return [{ x: e.x + out * d * miter, y: zb + d }];
  const inner = e.x - out * d;
  const foot = { x: inner, y: zb + d };
  if (e.join === 'open' || !e.surface) return [{ x: inner, y: e.top }, foot];
  // Vrstva šikminy je od jejího líce kolmo, na čelo navazuje tam, kde se jejich čáry protnou.
  const { rise = 0 } = e;
  const up = d * Math.hypot(1, rise);
  return [{ x: e.x, y: e.top + up }, { x: inner, y: e.top + up - rise * d }, foot];
}

/** Čára průřezu ve vzdálenosti `d` od viditelného líce, zleva doprava. */
export const boxLine = (p: BoxSpan, zb: number, d: number): Vec2[] => [
  ...endOf(p.left, d, zb, -1),
  ...endOf(p.right, d, zb, 1).reverse(),
];

const tidy = (ring: readonly Vec2[]): Vec2[] =>
  ring.filter((p, i) => {
    const q = ring[(i + 1) % ring.length] as Vec2;
    return Math.hypot(p.x - q.x, p.y - q.y) > 1e-6;
  });

const strip = (p: BoxSpan, zb: number, d0: number, d1: number): Vec2[] =>
  tidy([...boxLine(p, zb, d0), ...boxLine(p, zb, d1).reverse()]);

const box = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
];

/** Výška, kam sahá vyplněný vnitřek u strany. */
const roofOf = (e: BoxSide, zb: number, t: number) => (e.face ? e.top + (e.surface ? t : 0) : zb + t);

/** Průřez vnitřku kaslíku nad obložením. */
export function insideShape(p: BoxSpan, zb: number, t: number): Vec2[] {
  const line = boxLine(p, zb, t);
  const own = line.filter(
    (q, i) => !((i === 0 || i === line.length - 1) && line.length > 2 && outside(p, q, t)),
  );
  // U šikminy sahá vnitřek až k izolaci střechy (underRoof), ne jen po spojnici horní hrany čela s patou.
  const [foot, head] = [own[0], own.at(-1)];
  if (foot && onSlope(p.left) && p.right.face) own.unshift({ x: foot.x, y: roofOf(p.right, zb, t) });
  if (head && onSlope(p.right) && p.left.face) own.push({ x: head.x, y: roofOf(p.left, zb, t) });
  return tidy(own);
}

const onSlope = (e: BoxSide): boolean => e.join === 'slope' && !e.face;

/** Krajní bod čáry na hraně kaslíku (patří podhledu, ne vnitřku). */
const outside = (p: BoxSpan, q: Vec2, t: number): boolean =>
  t > 0 &&
  ((p.left.face && Math.abs(q.x - p.left.x) < 1e-6) || (p.right.face && Math.abs(q.x - p.right.x) < 1e-6));

/** Část průřezu, kde je `over` nejvýš 0 (lineární v průřezu). */
const clipBy = (ring: readonly Vec2[], over: (q: Vec2) => number): Vec2[] =>
  ring.flatMap((q, i) => {
    const next = ring[(i + 1) % ring.length] as Vec2;
    const [a, b] = [over(q), over(next)];
    const t = a / (a - b);
    const at = { x: q.x + (next.x - q.x) * t, y: q.y + (next.y - q.y) * t };
    return [...(a <= 1e-6 ? [q] : []), ...((a > 1e-6 && b < -1e-6) || (a < -1e-6 && b > 1e-6) ? [at] : [])];
  });

/** Vnitřek jen pod izolací střechy: ta nad kaslíkem v lomu zůstává. */
function underRoof(f: BoxFrame, p: BoxSpan, shape: Vec2[]): Vec2[] {
  return [p.left, p.right].reduce((ring, e) => {
    const { surface } = e;
    if (!surface || (surface.of !== 'roof' && e.join !== 'slope')) return ring;
    const mid = (p.s0 + p.s1) / 2;
    return clipBy(ring, (q) => q.y - zAt(surface.plane, atBox(f, mid, q.x)) - surface.deep);
  }, shape);
}

/** Strany, kde k čelu dojde stoupající šikmina, když rovný strop není ani na druhé: líc podél ní ve výšce od `x`. */
function stepLines(p: BoxSpan): ((x: number, d: number) => number)[] {
  if ([p.left, p.right].some((e) => e.join === 'flat')) return [];
  return (
    [
      [p.left, -1],
      [p.right, 1],
    ] as const
  ).flatMap(([e, out]) => {
    const { rise } = e;
    if (e.join !== 'slope' || !e.face || rise === undefined) return [];
    return [(x: number, d: number) => e.top + d * Math.hypot(1, rise) + rise * out * (x - e.x)];
  });
}

/** Čelo na konci kaslíku: deska napříč mezi boky a vrstvy podhledu nad ní. */
function capBars(
  p: BoxSpan,
  zb: number,
  [d0, d1]: readonly [number, number],
  s: number,
  into: 1 | -1,
): Bar[] {
  const top = Math.max(p.left.face ? p.left.top : zb, p.right.face ? p.right.top : zb);
  if (top - zb < 1) return [];
  const at = (a: number, b: number) => ({
    s0: Math.min(s + into * a, s + into * b),
    s1: Math.max(s + into * a, s + into * b),
  });
  const inner = (e: BoxSide, out: 1 | -1) => (e.face ? e.x - out * d1 : e.x);
  const steps = stepLines(p);
  if (steps.length) {
    // Konec pod samotnou šikminou: deska čela i vrstvy nad ní jdou s jejími vrstvami.
    const high = Math.max(...steps.flatMap((z) => [z(p.left.x, d1), z(p.right.x, d1)]));
    const under = steps.reduce(
      (ring, z) => clipBy(ring, (q) => q.y - z(q.x, d1)),
      box(inner(p.left, -1), zb + d1, inner(p.right, 1), high),
    );
    const over = steps.reduce(
      (ring, z) =>
        clipBy(
          clipBy(ring, (q) => q.y - z(q.x, d1)),
          (q) => z(q.x, d0) - q.y,
        ),
      box(p.left.x, zb + d0, p.right.x, high),
    );
    return [{ shape: under, ...at(d0, d1) }, ...(d0 < 1e-6 ? [] : [{ shape: over, ...at(0, d0) }])];
  }
  const plate = { shape: box(inner(p.left, -1), zb + d1, inner(p.right, 1), top + d1), ...at(d0, d1) };
  return d0 < 1e-6 ? [plate] : [plate, { shape: box(p.left.x, top + d0, p.right.x, top + d1), ...at(0, d0) }];
}

function compute(b: BoxSolved): BoxBody[] {
  const out: BoxBody[] = [];
  const zb = b.bottom;
  const last = b.spans.length - 1;
  let d = 0;
  b.layers.forEach((l, layer) => {
    const [d0, d1] = [d, (d += l.thickness)];
    const bars = b.spans.flatMap((p, i): Bar[] => {
      const [head, tail] = [!i && b.caps.start, i === last && b.caps.end];
      const own = { shape: strip(p, zb, d0, d1), s0: p.s0 + (head ? d0 : 0), s1: p.s1 - (tail ? d0 : 0) };
      return [
        own,
        ...(head ? capBars(p, zb, [d0, d1], p.s0, 1) : []),
        ...(tail ? capBars(p, zb, [d0, d1], p.s1, -1) : []),
      ];
    });
    for (const bar of bars)
      if (bar.shape.length > 2 && bar.s1 - bar.s0 > 0.01)
        out.push({ layer, materialId: l.materialId, fill: false, mesh: barMesh(b.hull.frame, bar) });
  });
  if (b.fill)
    b.spans.forEach((p, i) => {
      const bar = {
        shape: underRoof(b.hull.frame, p, insideShape(p, zb, d)),
        s0: p.s0 + (!i && b.caps.start ? d : 0),
        s1: p.s1 - (i === last && b.caps.end ? d : 0),
      };
      if (
        bar.shape.length > 2 &&
        bar.s1 - bar.s0 > 0.01 &&
        Math.max(roofOf(p.left, zb, d), roofOf(p.right, zb, d)) > zb + d + 1
      )
        out.push({
          layer: b.layers.length,
          materialId: b.fill as Id,
          fill: true,
          mesh: barMesh(b.hull.frame, bar),
        });
    });
  return out;
}

const known = recentModels<readonly BoxBody[]>();

export function boxBodies(m: Model, b: BoxSolved): readonly BoxBody[] {
  if (solvedBox(m, b.box.id) !== b) return compute(b);
  const byId = known(m);
  let list = byId.get(b.box.id);
  if (!list) byId.set(b.box.id, (list = compute(b)));
  return list;
}

/** Celý kaslík jako plné těleso (průmět za řezem): zakryje, co je v něm. */
export const boxShell = (b: BoxSolved): TriMesh[] =>
  b.spans.map((p) => barMesh(b.hull.frame, { shape: tidy(shellShape(p, b.bottom)), s0: p.s0, s1: p.s1 }));

function shellShape(p: BoxSpan, zb: number): Vec2[] {
  const line = boxLine(p, zb, 0);
  // Bez čel je kaslík jen deska dna.
  return p.left.face || p.right.face ? line : [...line, ...boxLine(p, zb, 10).reverse()];
}

export const spanLength = (b: BoxSolved): number => b.spans.reduce((a, p) => a + p.s1 - p.s0, 0);

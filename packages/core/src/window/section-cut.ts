// Okno / dveře proříznuté rovinou řezu (katalog okna-dveře 20, STAV-rezy „Rozhodl Code“ okna v řezu): rovina
// kolmá (nebo šikmá) ke stěně protne hranoly výplně (prisms.ts) a parapety v místě x – vzniknou průřezy rámu,
// příček, křídel, skla, dveřního křídla, prahu, zábradlí a parapetů v souřadnicích výkresu (u, z). Díly za
// rovinou dají obrysy pro pohledové hrany (vzdálený bok rámu, křídla). Rovina rovnoběžná se stěnou (řez
// podél stěny v její tloušťce) okno neřeže – zůstává pohled. Jen geometrie, grafika je v section/fill-cut.ts.
import { cross, dot, norm, sub, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { pointAtStation } from '../opening/along.ts';
import { openingSpan } from '../opening/geometry.ts';
import type { Opening } from '../opening/types.ts';
import { atFrame, lineIntervals, toFrame, type SectionFrame, type SectionPart } from '../section/frame.ts';
import type { Wall } from '../wall/types.ts';
import { bodyPoint, fillPlace, type FillPlace } from './place.ts';
import { fillPrisms, type FillPartRole } from './prisms.ts';
import { sillOutlines, sillRing } from './sill.ts';
import { cropRing } from './view-clip.ts';

/** Rovina svírá se stěnou úhel aspoň ~60° (cos < 0,5) – jinak jde o řez podél stěny. */
const CROSS_COS = 0.5;

/** Je čára řezu napříč stěnou (ne podél ní)? Rozhoduje tětiva otvoru po stěně. */
export function crossesWall(wall: Wall, o: Opening, f: SectionFrame): boolean {
  const { s0, s1 } = openingSpan(o);
  const t = norm(sub(pointAtStation(wall.path, s1, 0), pointAtStation(wall.path, s0, 0)));
  return Math.abs(dot(t, f.right)) < CROSS_COS;
}

/** Protíná rovina řezu otvor napříč stěnou? (Půdorys otvoru přetíná čára řezu.) */
export function cutsOpening(f: SectionFrame, wall: Wall, o: Opening, footprint: readonly Vec2[]): boolean {
  return crossesWall(wall, o, f) && lineIntervals(f, [footprint]).length > 0;
}

export interface FillSlice {
  readonly role: FillPartRole | 'innerSill' | 'outerSill';
  /** Průřez v (u, z) výkresu. */
  readonly ring: readonly Vec2[];
}

export interface FillSectionCut {
  /** Průřezy dílů v rovině řezu. */
  readonly slices: readonly FillSlice[];
  /** Značka pro hrubou podrobnost: obdélník hloubky rámu přes celou výšku otvoru a osa skla. */
  readonly symbol: { readonly box: readonly Vec2[]; readonly axis: readonly [Vec2, Vec2] };
  /** Obrysy dílů za rovinou (bok rámu, křídla, sloupky, zábradlí) pro pohledové hrany. */
  readonly far: readonly (readonly Vec2[])[];
  /** Kde je vnější líc parapetu (konec plechu u okapničky) v u. */
  readonly drip: readonly Vec2[];
}

/** x v rovině okna, kde čára úseku řezu protne tělo okna v hloubce v (null = rovnoběžně). */
function crossX(p: FillPlace, f: SectionFrame, part: SectionPart, v: number): number | null {
  const o = atFrame(f, 0, part.d0);
  const sa = cross(f.right, sub(bodyPoint(p, 0, v), o));
  const sb = cross(f.right, sub(bodyPoint(p, p.width, v), o));
  if (Math.abs(sa - sb) < 1e-9) return null;
  return (p.width * sa) / (sa - sb);
}

/** Výšky z, ve kterých svislá přímka x leží uvnitř obrysů (sudé-liché). */
export function zIntervals(rings: readonly (readonly Vec2[])[], x: number): [number, number][] {
  const zs: number[] = [];
  for (const r of rings)
    r.forEach((a, i) => {
      const b = r[(i + 1) % r.length] as Vec2;
      if (a.x > x === b.x > x) return;
      zs.push(a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x));
    });
  zs.sort((a, b) => a - b);
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < zs.length; i += 2) {
    const z0 = zs[i] as number;
    const z1 = zs[i + 1] as number;
    if (z1 - z0 > 1e-6) out.push([z0, z1]);
  }
  return out;
}

const quad = (u0: number, u1: number, z0: number, z1: number): Vec2[] => [
  { x: u0, y: z0 },
  { x: u1, y: z0 },
  { x: u1, y: z1 },
  { x: u0, y: z1 },
];

/** Rozsah z dílu za rovinou (x dál od pozorovatele než řez). */
function farExtent(poly: readonly Vec2[], x: number, sign: number): [number, number] | null {
  const zs = [
    ...poly.filter((q) => (q.x - x) * sign > 1e-6).map((q) => q.y),
    ...zIntervals([poly], x).flat(),
  ];
  return zs.length ? [Math.min(...zs), Math.max(...zs)] : null;
}

/** Řez oknem jedním úsekem čáry řezu (rovina napříč tělem okna), nebo null. */
function cutByPart(p: FillPlace, f: SectionFrame, part: SectionPart): FillSectionCut | null {
  const t = p.type;
  const d0 = p.frameDepth;
  const d1 = d0 + t.frame.depth;
  const xm = crossX(p, f, part, (d0 + d1) / 2);
  if (xm === null || xm <= 0 || xm >= p.width) return null;
  const uAt = (v: number) => toFrame(f, bodyPoint(p, crossX(p, f, part, v) ?? xm, v)).u;
  const um = uAt((d0 + d1) / 2);
  if (um < part.u0 || um > part.u1) return null;
  const sign = Math.sign(toFrame(f, bodyPoint(p, xm + 1, d0)).d - toFrame(f, bodyPoint(p, xm, d0)).d);
  const slices: FillSlice[] = [];
  const far: Vec2[][] = [];
  const z0 = p.bottom;
  const prisms = fillPrisms(p);
  for (const pr of prisms) {
    const x = crossX(p, f, part, (pr.v0 + pr.v1) / 2) ?? xm;
    const [ua, ub] = [uAt(pr.v0), uAt(pr.v1)];
    const rings = pr.inner ? [pr.outer, pr.inner] : [pr.outer];
    for (const [za, zb] of zIntervals(rings, x))
      slices.push({ role: pr.role, ring: quad(ua, ub, z0 + za, z0 + zb) });
    const e = pr.role === 'glass' ? null : farExtent(pr.outer, x, sign);
    if (e) far.push(quad(ua, ub, z0 + e[0], z0 + e[1]));
  }
  const drip: Vec2[] = [];
  for (const s of sillOutlines(p)) {
    const role = s.side === 'inner' ? 'innerSill' : 'outerSill';
    const front = toFrame(f, s.front[Math.floor(s.front.length / 2)] as Vec2).u;
    for (const [a, b] of lineIntervals(f, [sillRing(s)])) {
      slices.push({ role, ring: quad(a, b, z0 + s.z0, z0 + s.z1) });
      if (s.side === 'outer')
        drip.push({ x: Math.abs(a - front) < Math.abs(b - front) ? a : b, y: z0 + s.z0 });
    }
  }
  const frameZ = zIntervals([prisms[0]?.outer ?? []], xm).flat();
  const [zb, zt] = frameZ.length ? [Math.min(...frameZ), Math.max(...frameZ)] : [0, p.height];
  const [ua, ub] = [uAt(d0), uAt(d1)];
  return {
    slices,
    symbol: {
      box: quad(ua, ub, z0 + zb, z0 + zt),
      axis: [
        { x: (ua + ub) / 2, y: z0 + zb },
        { x: (ua + ub) / 2, y: z0 + zt },
      ],
    },
    far,
    drip,
  };
}

/** Rozsah výšky řezu: průřezy, značka a hrany končí na jeho mezích jako stěna; null = okno je celé mimo. */
function cropCut(c: FillSectionCut, f: SectionFrame): FillSectionCut | null {
  const r = f.range;
  if (!r) return c;
  const box = cropRing(c.symbol.box, f);
  if (!box) return null;
  const crop = (ring: readonly Vec2[]) => cropRing(ring, f) ?? [];
  const [a, b] = crop(c.symbol.axis);
  return {
    slices: c.slices.flatMap((s) => (cropRing(s.ring, f) ? [{ ...s, ring: crop(s.ring) }] : [])),
    symbol: { box, axis: [a ?? c.symbol.axis[0], b ?? c.symbol.axis[1]] },
    far: c.far.flatMap((x) => (cropRing(x, f) ? [crop(x)] : [])),
    drip: c.drip.filter((d) => d.y > r.bottom && d.y < r.top),
  };
}

/** Řez výplní otvoru (okno / dveře) rovinou řezu; null = rovina okno neprotíná (nebo jde podél stěny). */
export function fillSectionCut(model: Model, o: Opening, f: SectionFrame): FillSectionCut | null {
  const p = fillPlace(model, o);
  if (!p || !crossesWall(p.wall, o, f)) return null;
  for (const part of f.parts) {
    const c = cutByPart(p, f, part);
    if (c) return cropCut(c, f);
  }
  return null;
}

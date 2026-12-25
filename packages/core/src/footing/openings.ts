// Prostupy pasem (návrh základů 3.9, základ 19): poloha po délce hostitele jako otvor ve stěně (opening/along.ts), přes
// celou šířku pasu. Odečtou se z hotových těles; půdorys, řez, 3D, výkaz i IFC berou tentýž tvar.
import { difference } from '../covering/polygon.ts';
import type { Path, Vec2 } from '../geometry/index.ts';
import { pointAtStation } from '../opening/along.ts';
import { loftVolume, reshapedLoft, slicedLoft } from './loft.ts';
import { bodyWith, type FootingBody } from './outline.ts';
import type { Prepared } from './prepare.ts';
import { mainWidth, ownWidth, partSpan } from './resolve.ts';
import { cleanRing, snapRing } from './rings.ts';
import type { FootingOpening } from './types.ts';

export interface SolvedOpening {
  readonly opening: FootingOpening;
  /** Dno a vršek nad ±0,000 (mm). */
  readonly z0: number;
  readonly z1: number;
  /** Čára, po které se měří, osa prostupu na ní a okraje pasu (mm doleva od čáry). */
  readonly path: Path;
  readonly station: number;
  readonly across: readonly [number, number];
  /** Obdélník přes celou šířku pasu. */
  readonly plan: readonly Vec2[];
  /** Kolik betonu a bednění prostup ubere (m³). */
  readonly volume: number;
}

/** Na kolik vodorovných vrstev se rozdělí kruhový prostup; plocha každé je přesná. */
const SLICES = 24;
/** O kolik výřez přesahuje líc pasu, aby nezůstala tenká blána (mm). */
const OVER = 10;

/** Obrys prostupu šířky `width` po délce pasu. */
export function openingPlan(
  o: Pick<SolvedOpening, 'path' | 'station' | 'across'>,
  width: number,
  over = 0,
): Vec2[] {
  const [lo, hi] = [o.across[0] - over, o.across[1] + over];
  const [a, b] = [o.station - width / 2, o.station + width / 2];
  return [
    pointAtStation(o.path, a, lo),
    pointAtStation(o.path, b, lo),
    pointAtStation(o.path, b, hi),
    pointAtStation(o.path, a, hi),
  ];
}

/** Plocha kruhu poloměru `r` pod výškou `h` od středu. */
const below = (r: number, h: number): number =>
  h * Math.sqrt(Math.max(0, r * r - h * h)) +
  r * r * (Math.asin(Math.max(-1, Math.min(1, h / r))) + Math.PI / 2);

/** Prostup po vrstvách: výšky a šířka po délce pasu. */
function slices(o: SolvedOpening): { readonly z0: number; readonly z1: number; readonly width: number }[] {
  const { shape, width, height } = o.opening;
  if (shape === 'rect') return [{ z0: o.z0, z1: o.z1, width }];
  const r = height / 2;
  const dz = height / SLICES;
  return Array.from({ length: SLICES }, (_, i) => {
    const h = i * dz - r;
    return { z0: o.z0 + i * dz, z1: o.z0 + (i + 1) * dz, width: (below(r, h + dz) - below(r, h)) / dz };
  });
}

/** Tělesa po odečtu prostupů. */
export function withoutOpenings(
  bodies: readonly FootingBody[],
  openings: readonly SolvedOpening[],
): readonly FootingBody[] {
  if (!openings.length) return bodies;
  const cuts = openings.flatMap((o) =>
    slices(o).map((s) => ({ ...s, ring: cleanRing(snapRing(openingPlan(o, s.width, OVER))) })),
  );
  return bodies.flatMap((b): FootingBody[] => {
    const own = cuts.filter((c) => c.z0 < b.z1 - 0.01 && c.z1 > b.z0 + 0.01);
    if (!own.length) return [b];
    const inner = own.flatMap((c) => [c.z0, c.z1]).filter((z) => z > b.z0 + 0.01 && z < b.z1 - 0.01);
    const zs = [...new Set([b.z0, ...inner, b.z1])].sort((x, y) => y - x);
    return zs.slice(1).flatMap((z0, i): FootingBody[] => {
      const z1 = zs[i] as number;
      const mid = (z0 + z1) / 2;
      const at = own.filter((c) => c.z0 < mid && c.z1 > mid).map((c) => c.ring);
      const whole = slicedLoft(b, z0, z1);
      const left = at.length ? reshapedLoft(whole, (s) => difference(s, at)) : [whole];
      return left.map((l) => bodyWith(b, l));
    });
  });
}

const volumeOf = (bodies: readonly FootingBody[]): number =>
  bodies.reduce((v, b) => v + loftVolume(b), 0) / 1e9;

/** Prostupy pasu s výškami nad ±0,000 v pořadí od začátku. */
export function solveOpenings(p: Prepared, floor: number, bodies: readonly FootingBody[]): SolvedOpening[] {
  const { extent, base, type, values } = p;
  if (!extent || p.pad) return [];
  const main = mainWidth(type, base.width);
  const { lo, hi } = partSpan(main, ownWidth(type, values, base.width, main), base, values);
  const gross = volumeOf(bodies);
  return [...(p.footing.openings ?? [])]
    .sort((a, b) => a.at - b.at)
    .map((opening) => {
      const z0 = floor + opening.bottom;
      const place = { path: base.path, station: extent.start + opening.at, across: [lo, hi] as const };
      const o = {
        opening,
        z0,
        z1: z0 + opening.height,
        ...place,
        plan: openingPlan(place, opening.width),
        volume: 0,
      };
      return { ...o, volume: gross - volumeOf(withoutOpenings(bodies, [o])) };
    });
}

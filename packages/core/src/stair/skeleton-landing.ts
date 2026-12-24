// Podesta „sama“ (navrh-schodiste-2 část 2.3): plocha mezi koncem jednoho a začátkem dalšího ramene –
// konce okrajů spojené přes průsečíky prodloužených okrajů (roh do L = čtverec, rovně = obdélník). Ramena
// proti sobě (U) plochu nedají: hloubku podesty musí říct obrys. A osa schodiště ze stopy pro kresbu
// výstupní čáry přes podesty a pro trasu zábradlí (dnešní odběratelé čtou osu a šířku).
import { add, cross, dist, dot, mid, mul, norm, sub, type Vec2 } from '../geometry/index.ts';
import { zoneSide, type StairFlightZone, type StairZone } from './footprint.ts';
import type { SkeletonFlight, SkeletonInput, SkeletonLanding } from './skeleton-types.ts';

const dirAt = (p: readonly Vec2[], end: boolean): Vec2 =>
  end ? norm(sub(p[p.length - 1] as Vec2, p[p.length - 2] as Vec2)) : norm(sub(p[1] as Vec2, p[0] as Vec2));

/** Průsečík přímek a + d·t a b + e·u, nebo null (rovnoběžné). */
function meet(a: Vec2, d: Vec2, b: Vec2, e: Vec2): Vec2 | null {
  const den = cross(d, e);
  if (Math.abs(den) < 1e-6) return null;
  return add(a, mul(d, cross(sub(b, a), e) / den));
}

const area = (p: readonly Vec2[]) =>
  p.reduce((s, q, i) => s + cross(q, p[(i + 1) % p.length] as Vec2), 0) / 2;

/** Obrys podesty mezi dvěma rameny, nebo null (bez plochy). */
export function autoLanding(prev: StairFlightZone, next: StairFlightZone): Vec2[] | null {
  const [pl, pr, nl] = [zoneSide(prev, 'left'), zoneSide(prev, 'right'), zoneSide(next, 'left')];
  const [l1, r1] = [pl[pl.length - 1], pr[pr.length - 1]] as [Vec2, Vec2];
  const [l2, r2] = [next.left[0], next.right[0]] as [Vec2, Vec2];
  const [d1, d2] = [dirAt(pl, true), dirAt(nl, false)];
  const raw = [r1, meet(r1, d1, r2, d2), r2, l2, meet(l1, d1, l2, d2), l1].filter((p): p is Vec2 => !!p);
  const pts = raw.filter((p, i) => dist(p, raw[(i + raw.length - 1) % raw.length] as Vec2) > 0.5);
  return pts.length >= 3 && Math.abs(area(pts)) > 1 ? pts : null;
}

/**
 * Osa schodiště ze stopy: osy ramen spojené přes podesty (rovně = bod uprostřed, do L = průsečík os,
 * proti sobě = dva body v hloubce podesty). `segments[i]` = první úsek osy ramene i.
 */
export function skeletonCenter(
  flights: readonly SkeletonFlight[],
  landings: readonly SkeletonLanding[],
): { center: Vec2[]; segments: number[] } {
  const center: Vec2[] = [];
  const segments: number[] = [];
  const axis = (f: SkeletonFlight): Vec2[] => {
    const last = mid(...(f.edges[f.edges.length - 1] as [Vec2, Vec2]));
    // Obecné okraje (K1c): středy hran stupňů; rameno s jedinou výškou má jen jednu hranu (RD-52).
    return f.winders && f.edges.length > 1 ? f.edges.map(([l, r]) => mid(l, r)) : [f.start, last];
  };
  flights.forEach((f, i) => {
    const ax = axis(f);
    const prev = flights[i - 1];
    if (!prev) center.push(ax[0] as Vec2);
    else
      center.push(
        ...turn(
          prev,
          axis(prev),
          ax,
          landings.filter((l) => Math.abs(l.z - f.zStart) < 0.01),
        ),
      );
    segments.push(center.length - 1);
    center.push(...ax.slice(1, i === flights.length - 1 ? undefined : -1));
  });
  return { center, segments };
}

/** Body osy mezi dvěma rameny. */
function turn(prev: SkeletonFlight, pa: Vec2[], ax: Vec2[], between: readonly SkeletonLanding[]): Vec2[] {
  const end = pa[pa.length - 1] as Vec2;
  const d1 = norm(sub(end, pa[pa.length - 2] as Vec2));
  const d2 = norm(sub(ax[1] as Vec2, ax[0] as Vec2));
  const x = meet(end, d1, ax[0] as Vec2, d2);
  if (x) return [x];
  if (dot(d1, d2) > 0) return [mid(end, ax[0] as Vec2)];
  // Ramena proti sobě: osa obejde podestu v její hloubce (půl šířky ramene od vzdálené hrany).
  const pts = between.flatMap((l) => l.outline);
  const depth = pts.length ? Math.max(...pts.map((p) => dot(sub(p, end), d1))) : prev.width;
  const go = Math.max(1, depth - prev.width / 2);
  return [add(end, mul(d1, go)), add(ax[0] as Vec2, mul(d1, go + dot(sub(end, ax[0] as Vec2), d1)))];
}

/** Podesty: obrys ze zóny (nebo plocha mezi rameny), úroveň = po poslední výšce ramen pod podestou. */
export function landingsOf(
  inp: SkeletonInput,
  flights: readonly SkeletonFlight[],
  levels: readonly number[],
): SkeletonLanding[] | string {
  const out: SkeletonLanding[] = [];
  for (let zi = 0; zi < inp.zones.length; zi++) {
    const z = inp.zones[zi] as StairZone;
    if (z.kind !== 'landing') continue;
    const below = flights.filter((f) => f.zone < zi);
    const prev = below[below.length - 1];
    const next = flights.find((f) => f.zone > zi);
    const level = prev ? (levels[prev.firstStep - 1 + prev.risers] as number) : 0;
    let outline = z.outline === 'auto' ? null : z.outline;
    if (!outline) {
      const zp = prev && inp.zones[prev.zone];
      const zn = next && inp.zones[next.zone];
      if (zp?.kind !== 'flight' || zn?.kind !== 'flight') return 'Podesta „auto“ musí ležet mezi rameny';
      outline = autoLanding(zp, zn);
      if (!outline) return `Zóna ${zi + 1}: podesta „auto“ mezi rameny nemá plochu – zadejte obrys`;
    }
    // Špendlík drží první připíchnutá zóna ve skupině podest mezi dvěma rameny.
    let pinned = false;
    for (let k = (prev?.zone ?? -1) + 1; k < (next?.zone ?? inp.zones.length); k++) {
      const q = inp.zones[k];
      if (q?.kind === 'landing' && q.level !== null) pinned = true;
    }
    out.push({ zone: zi, outline, z: inp.bottom + level, level, pinned });
  }
  return out;
}

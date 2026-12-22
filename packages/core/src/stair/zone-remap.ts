// Odkazy anotací na stopu schodiště po její změně (fronta K5a-1): kóta drží číslo hrany (zóna × 32 + hrana),
// výšková kóta a popis ramene pořadí zóny. Zóna vložená, ubraná nebo rozdělená uprostřed ostatní přečísluje,
// proto se odkazy přepočítají podle polohy: zóna je ta, se kterou má společné hrany, hrana ta na stejném
// místě nebo přímce. Co ve stopě už není, vrátí null (anotace zanikne s hláškou). Uložený tvar se nemění
// (jako čísla hran desky u zábradlí, railing/edge-remap.ts).
import { cross, dist, dot, norm, sub } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { STAIR_DIM_STRIDE, stairDimEdges, type StairDimEdge } from './dim-edges.ts';
import type { StairZone } from './footprint.ts';
import type { Stair } from './types.ts';

export interface StairRemap {
  /** Pořadí zóny v nové stopě; null = zóna už není. */
  readonly zone: (zone: number) => number | null;
  /** Číslo hrany v nové stopě; null = hrana už není. */
  readonly edge: (edge: number) => number | null;
}

type Edges = readonly StairDimEdge[];
const TOL = 0.5;

const same = (a: StairDimEdge, b: StairDimEdge) =>
  (dist(a.start, b.start) <= TOL && dist(a.end, b.end) <= TOL) ||
  (dist(a.start, b.end) <= TOL && dist(a.end, b.start) <= TOL);

/** Délka společného úseku dvou hran na jedné přímce (mm); 0 = neleží na sobě. */
function overlap(a: StairDimEdge, b: StairDimEdge): number {
  const d = norm(sub(a.end, a.start));
  if ([b.start, b.end].some((p) => Math.abs(cross(d, sub(p, a.start))) > TOL)) return 0;
  const [s, e] = [dot(sub(b.start, a.start), d), dot(sub(b.end, a.start), d)];
  return Math.max(0, Math.min(dist(a.start, a.end), Math.max(s, e)) - Math.max(0, Math.min(s, e)));
}

const byZone = (edges: Edges, n: number) =>
  Array.from({ length: n }, (_, i) => edges.filter((e) => e.zone === i));
const shared = (a: Edges, b: Edges) => a.filter((x) => b.some((y) => same(x, y))).length;

interface ZoneMap {
  readonly to: readonly (number | null)[];
  /** Zóna přiřazená jen podle pořadí (celá se pohnula) – její hrany drží číslo. */
  readonly byOrder: ReadonlySet<number>;
  /** Sled zón se nezměnil – zóny drží pořadí. */
  readonly kept: boolean;
}

/** Stejný sled zón = stejné pořadí, ledaže stopa jen začíná z druhé strany (každá zóna leží na jiné). */
function sameSequence(old: Edges[], next: Edges[], kinds: readonly StairZone[]): ZoneMap {
  const at = old.map((a, i) => {
    const full = (j: number) =>
      a.length > 0 && kinds[i]?.kind === kinds[j]?.kind && shared(a, next[j] ?? []) === a.length;
    return full(i) ? i : next.findIndex((_, j) => full(j));
  });
  const turned = at.every((j) => j >= 0) && new Set(at).size === at.length;
  return {
    to: turned ? at : old.map((_, i) => i),
    byOrder: new Set(),
    kept: !turned || at.every((j, i) => j === i),
  };
}

/** Přiřazení zón: nejdřív podle společných hran, zbytek podle pořadí mezi už přiřazenými sousedy. */
function zoneMap(a: readonly StairZone[], b: readonly StairZone[], old: Edges[], next: Edges[]): ZoneMap {
  if (a.length === b.length && a.every((z, i) => z.kind === b[i]?.kind)) return sameSequence(old, next, a);
  const to: (number | null)[] = a.map(() => null);
  const used = new Set<number>();
  const pairs = a
    .flatMap((z, i) =>
      b.flatMap((w, j) => (z.kind === w.kind ? [{ i, j, n: shared(old[i] ?? [], next[j] ?? []) }] : [])),
    )
    .filter((p) => p.n > 0)
    .sort((p, q) => q.n - p.n || p.i - q.i || p.j - q.j);
  for (const p of pairs)
    if (to[p.i] === null && !used.has(p.j)) {
      to[p.i] = p.j;
      used.add(p.j);
    }
  const byOrder = new Set<number>();
  a.forEach((z, i) => {
    if (to[i] !== null) return;
    const lo = Math.max(-1, ...to.slice(0, i).map((j) => j ?? -1));
    const hi = Math.min(b.length, ...to.slice(i + 1).map((j) => j ?? b.length));
    const free = b.flatMap((w, j) => (j > lo && j < hi && !used.has(j) && w.kind === z.kind ? [j] : []));
    const rivals = a.filter((w, k) => k !== i && to[k] === null && w.kind === z.kind).length;
    if (free.length !== 1 || rivals) return;
    to[i] = free[0] as number;
    used.add(to[i] as number);
    byOrder.add(i);
  });
  return { to, byOrder, kept: false };
}

/** Obrys podesty zadaný od jiného bodu: o kolik míst se hrany posunuly (0 = drží číslo). */
function outlineShift(old: Edges, next: Edges): number {
  const n = old.length;
  const hits = (s: number) => old.filter((e, k) => same(e, next[(k + s) % n] as StairDimEdge)).length;
  const best = old.reduce((s, _, k) => (hits(k) > hits(s) ? k : s), 0);
  return hits(best) >= Math.max(2, n - 2) ? best : 0;
}

/** Hrana zóny, která drží svou stavbu (stejný počet hran), v zóně `next`. */
function byStructure(e: StairDimEdge, old: Edges, next: Edges): number | null {
  const mine = old.filter((x) => x.role === e.role);
  const theirs = next.filter((x) => x.role === e.role);
  if (!theirs.length || mine.length !== theirs.length) return null;
  const k = mine.indexOf(e) + (e.role === 'landing' ? outlineShift(mine, theirs) : 0);
  return theirs[k % theirs.length]?.edge ?? null;
}

/** Hrana na stejné přímce s nejdelším společným úsekem. */
function onLine(e: StairDimEdge, list: Edges): number | null {
  const best = list
    .filter((x) => x.role === e.role)
    .map((x) => ({ edge: x.edge, n: overlap(e, x) }))
    .sort((p, q) => q.n - p.n)[0];
  return best && best.n > 1 ? best.edge : null;
}

/** Převod odkazů ze stopy `old` (model před příkazem) na stopu `next`. */
export function stairRemap(before: Model, old: Stair, after: Model, next: Stair): StairRemap {
  const [oe, ne] = [stairDimEdges(before, old), stairDimEdges(after, next)];
  const [oz, nz] = [byZone(oe, old.footprint.length), byZone(ne, next.footprint.length)];
  const map = zoneMap(old.footprint, next.footprint, oz, nz);
  const zone = (i: number) => map.to[i] ?? null;
  const edge = (n: number): number | null => {
    const i = Math.floor(n / STAIR_DIM_STRIDE);
    const j = zone(i);
    const e = oe.find((x) => x.edge === n);
    // Hranu podesty `auto` nezná schodiště, které nešlo postavit – drží číslo ve své zóně.
    if (!e) return j === null ? null : j * STAIR_DIM_STRIDE + (n % STAIR_DIM_STRIDE);
    const mine = j === null ? [] : (nz[j] ?? []);
    const keep = map.kept || map.byOrder.has(i) ? byStructure(e, oz[i] ?? [], mine) : null;
    if (keep !== null) return keep;
    const pools = map.kept ? [mine] : [mine, ne];
    const exact =
      pools.map((l) => l.find((x) => x.role === e.role && same(e, x))).find(Boolean) ??
      pools.map((l) => l.find((x) => same(e, x))).find(Boolean);
    return exact?.edge ?? pools.map((l) => onLine(e, l)).find((x) => x !== null) ?? null;
  };
  return { zone, edge };
}

// Spoje pracovní desky v rohu a v T (E4f / 2, Rozhodl Code v STAV-nabytek-e4f): uložený vztah konce řady
// k jiné řadě (jako napojení stěn, základ 24), kresba i kusy se z něj počítají. Pokos = šikmý řez od vnitřního
// rohu (průsečík předních hran s přesahem) k vnějšímu (průsečík zadních hran); na tupo = řada končí na hraně
// druhé řady, ta jde rohem celá. Řady spojené rohem bez spoje zůstávají jedním kusem.
import { toLocal, toPlan, type CabinetFrame } from '../cabinet/frame.ts';
import { difference, intersectPolys, union, type PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import { cornerReach, freeEnd, runRing, type Run } from './runs.ts';
import type { Worktop, WorktopJunction } from './types.ts';

const BIG = 1e6;

/**
 * Konec řady, který naráží na jinou řadu (lze ho spojit); `kind` = spoj rohu viděný z tohoto konce: pokos
 * platí pro oba konce, na tupo uložené na druhém konci = through (tato řada jde rohem celá), jinak none.
 */
export interface JunctionEnd {
  readonly cabinetId: string;
  readonly end: WorktopJunction['end'];
  readonly shape: 'L' | 'T';
  readonly kind: WorktopJunction['kind'] | 'through' | 'none';
}

/** Dva spoje téhož rohu (stejná dvojice řad). */
export const samePair = (a: { run: Run; other: Run }, b: { run: Run; other: Run }) =>
  (a.run === b.run && a.other === b.other) || (a.run === b.other && a.other === b.run);

function endKind(all: readonly Run[], w: Worktop, j: ResolvedJunction, cabinetId: string, end: string) {
  const kept = (w.junctions ?? []).find((x) => {
    const r = resolveJunction(all, x);
    return r && samePair(r, j);
  });
  if (!kept) return 'none';
  if (kept.cabinetId === cabinetId && kept.end === end) return kept.kind;
  return kept.kind === 'miter' ? 'miter' : 'through';
}

/** Konce řad desky, které jde spojit (info box, dotaz AI). */
export function junctionEnds(all: readonly Run[], w: Worktop): JunctionEnd[] {
  return all.flatMap((r) =>
    (['start', 'end'] as const).flatMap((end) => {
      const cabinetId = end === 'start' ? r.startId : r.endId;
      const j = resolveJunction(all, { cabinetId, end, kind: 'butt' });
      if (!j || j.run !== r) return [];
      return [{ cabinetId, end, shape: j.shape, kind: endKind(all, w, j, cabinetId, end) }];
    }),
  );
}

export interface ResolvedJunction {
  readonly run: Run;
  /** Řada, na kterou konec `run` naráží (u na tupo jde rohem celá). */
  readonly other: Run;
  /** Poloha konce řady po její ose. */
  readonly at: number;
  readonly kind: 'miter' | 'butt';
  /** L = roh (konec druhé řady leží v pásu této), T = řada končí uprostřed druhé. */
  readonly shape: 'L' | 'T';
}

const endAt = (r: Run, end: WorktopJunction['end']) => (end === 'start' ? r.x0 : r.x1);
const partner = (r: Run, all: readonly Run[], at: number) =>
  all.find((o) => o !== r && !freeEnd(r, [o], at)) ?? null;
/** Konec řady `o` v pásu řady `r` (roh do L), jinak null. */
const cornerEnd = (o: Run, r: Run) => (!freeEnd(o, [r], o.x0) ? o.x0 : !freeEnd(o, [r], o.x1) ? o.x1 : null);

/** Spoj nad řadami; null = skříňka chybí nebo konec je volný (spoj se neuplatní). */
export function resolveJunction(all: readonly Run[], j: WorktopJunction): ResolvedJunction | null {
  const run = all.find((r) => r.ids.includes(j.cabinetId));
  if (!run) return null;
  const at = endAt(run, j.end);
  const other = partner(run, all, at);
  if (!other) return null;
  const shape = cornerEnd(other, run) === null ? 'T' : 'L';
  return { run, other, at, kind: shape === 'T' ? 'butt' : j.kind, shape };
}

/** Průsečík přímky y = c1 (soustava f1) s přímkou y = c2 (soustava f2); rovnoběžné = null. */
function meet(f1: CabinetFrame, c1: number, f2: CabinetFrame, c2: number): Vec2 | null {
  const p = (t: number) => toPlan(f1, t, c1);
  const [y0, y1] = [toLocal(f2, p(0)).y, toLocal(f2, p(1)).y];
  return Math.abs(y1 - y0) < 1e-9 ? null : p((c2 - y0) / (y1 - y0));
}

const mid = (r: Run) => toPlan(r.frame, (r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2);

/** Hrana řady `o`, na kterou naráží řada `r` (přední, nebo zadní u T zezadu), včetně přesahu. */
function faceOf(o: Run, r: Run, w: Worktop) {
  return toLocal(o.frame, mid(r)).y < o.y0 ? o.y0 - w.overhang.front : o.y1 + w.overhang.back;
}

function miterLine(j: ResolvedJunction, w: Worktop) {
  const { run: r, other: o } = j;
  const { front, back } = w.overhang;
  const inner = meet(r.frame, r.y0 - front, o.frame, o.y0 - front);
  const outer = meet(r.frame, r.y1 + back, o.frame, o.y1 + back);
  return inner && outer ? { a: inner, b: outer } : null;
}

/** Čára spáry spoje v půdorysu. */
export function seamOf(j: ResolvedJunction, w: Worktop) {
  if (j.kind === 'miter') return miterLine(j, w);
  const { run: r, other: o } = j;
  const y = faceOf(o, r, w);
  const a = meet(o.frame, y, r.frame, r.y0 - w.overhang.front);
  const b = meet(o.frame, y, r.frame, r.y1 + w.overhang.back);
  return a && b ? { a, b } : null;
}

/** Polorovina od přímky a–b na stranu bodu `side`. */
function halfPlane(a: Vec2, b: Vec2, side: Vec2): Vec2[] {
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const d = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
  let n = { x: -d.y, y: d.x };
  if ((side.x - a.x) * n.x + (side.y - a.y) * n.y < 0) n = { x: d.y, y: -d.x };
  const at = (s: number, k: number) => ({ x: a.x + d.x * s + n.x * k, y: a.y + d.y * s + n.y * k });
  return [at(-BIG, 0), at(BIG, 0), at(BIG, BIG), at(-BIG, BIG)];
}

/** Obdélník řady s přesahy; konec ve spoji jde vždy až k zadní hraně druhé řady (roh celý pokryje). */
function extendedRing(r: Run, all: readonly Run[], w: Worktop, js: readonly ResolvedJunction[]): Vec2[] {
  const o = w.overhang;
  const others = all.filter((x) => x !== r);
  const forced = (at: number) =>
    js.some((j) => (j.run === r && j.at === at) || (j.other === r && cornerEnd(r, j.run) === at));
  const end = (at: number, dir: 1 | -1, free: number) =>
    freeEnd(r, others, at) ? free : cornerReach(r, others, at, dir, o.back, forced(at));
  return runRing(
    r,
    r.x0 - end(r.x0, -1, o.left),
    r.y0 - o.front,
    r.x1 + end(r.x1, 1, o.right),
    r.y1 + o.back,
  );
}

/** Plocha řady po spojích: na tupo odečte druhou řadu, pokos ořízne polorovinou. */
function territory(r: Run, all: readonly Run[], w: Worktop, js: readonly ResolvedJunction[]): PlanePolygon[] {
  let poly: PlanePolygon[] = [{ outer: extendedRing(r, all, w, js), holes: [] }];
  for (const j of js) {
    if (j.run !== r && j.other !== r) continue;
    if (j.kind === 'butt') {
      if (j.run === r) poly = difference(poly, [extendedRing(j.other, all, w, js)]);
      continue;
    }
    const line = miterLine(j, w);
    if (line) poly = intersectPolys(poly, [{ outer: halfPlane(line.a, line.b, mid(r)), holes: [] }]);
  }
  return poly;
}

/** Skupiny řad spojených rohem bez spoje (union-find); každá skupina je samostatný kus desky. */
function groups(all: readonly Run[], js: readonly ResolvedJunction[]): Run[][] {
  const root = all.map((_, i) => i);
  const find = (i: number): number => (root[i] === i ? i : (root[i] = find(root[i] as number)));
  const jointed = (a: Run, b: Run) =>
    js.some((j) => (j.run === a && j.other === b) || (j.run === b && j.other === a));
  all.forEach((r, i) =>
    all.forEach((o, k) => {
      const touch = k !== i && (!freeEnd(r, [o], r.x0) || !freeEnd(r, [o], r.x1));
      if (touch && !jointed(r, o)) root[find(i)] = find(k);
    }),
  );
  const out = new Map<number, Run[]>();
  all.forEach((r, i) => out.set(find(i), [...(out.get(find(i)) ?? []), r]));
  return [...out.values()];
}

export interface JunctionRegion {
  /** Soustava první řady skupiny (rozměry kusu). */
  readonly frame: CabinetFrame;
  readonly area: readonly PlanePolygon[];
}

/** Části desky oddělené spoji; null = deska bez platného spoje (jeden celek jako dosud). */
export function junctionRegions(all: readonly Run[], w: Worktop) {
  const js = (w.junctions ?? []).flatMap((j) => resolveJunction(all, j) ?? []);
  if (!js.length) return null;
  const regions: JunctionRegion[] = groups(all, js).map((g) => ({
    frame: (g[0] as Run).frame,
    area: g.reduce<PlanePolygon[]>(
      (acc, r) =>
        union(
          acc,
          territory(r, all, w, js).map((p) => p.outer),
        ),
      [],
    ),
  }));
  const seams = js.flatMap((j) => seamOf(j, w) ?? []);
  return { regions, seams };
}

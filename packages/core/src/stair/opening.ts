// Otvor ve stropě ze schodiště (rozhodnutí prvky stavby 15 [R], katalog-schodiste 19–20): schodiště samo
// vyřízne desky nad sebou tam, kde by podchodná výška (ČSN 73 4130) nevyšla – sjednocení nášlapů a podest,
// nad kterými je spodní líc desky níž než nášlap + potřebná výška. Otvor je běžný otvor v desce (IfcOpening-
// Element) s vazbou na generátor (jako otvor vikýře); ruční úprava ho zamkne (základ 16).
import { add, cross, dist, dot, leftNormal, mul, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model, Status } from '../model/types.ts';
import { unionNear } from '../covering/polygon.ts';
import { cutsSlab, polygonsOverlap } from '../slab-opening/geometry.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import { allSlabs } from '../slab/queries.ts';
import { canJoinStatus } from '../wall/auto-connect.ts';
import { requiredHeadroom } from './calc.ts';
import type { StairGeometry } from './geometry.ts';
import type { StairRun } from './layout.ts';
import { runCtx } from './parts/frame.ts';

export interface StairHole {
  /** Klíč v generátoru: podlaží desek + pořadí. */
  readonly key: string;
  readonly storeyId: Id;
  readonly outline: readonly Vec2[];
  readonly hostIds: readonly Id[];
}

/** Vynechá body v přímce (sjednocení obdélníků je nechává na hranách). */
function simplify(ring: readonly Vec2[]): Vec2[] {
  const out = ring.filter((p, i) => {
    const a = ring[(i + ring.length - 1) % ring.length] as Vec2;
    const b = ring[(i + 1) % ring.length] as Vec2;
    return Math.abs(cross(sub(p, a), sub(b, p))) > 1e-3 * Math.hypot(b.x - a.x, b.y - a.y);
  });
  return out.map((p) => ({ x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 }));
}

/** Potřebná výška nad nášlapem: podchodná výška ze sady pravidel (nejméně vzorec 1500 + 750 / cos α). */
export const neededHeadroom = (g: StairGeometry): number =>
  Math.max(g.rules?.headroomMin ?? 2100, requiredHeadroom(g.steps.slope));

interface Piece {
  readonly outline: readonly Vec2[];
  readonly z: number;
  /** Rameno nášlapu; podesta ho nemá. */
  readonly run?: StairRun;
}

/**
 * Obklad poslední podstupnice stojí za hranou výstupu, tedy v čele stropu – otvor je o jeho tloušťku delší
 * (fronta-nalezu-2 DP-5).
 */
function exitRiser(g: StairGeometry): Piece[] {
  const run = g.layout.runs.at(-1);
  const last = g.layout.treads.at(-1);
  const edge = run?.edges.at(-1);
  if (!run || !last || !edge || run.risers <= run.treads) return [];
  const { head, riser } = runCtx(g, run, g.type.assembly?.parts ?? []);
  if (!head || riser <= 0) return [];
  const [l, r] = edge;
  const w = dist(l, r);
  if (w < 1) return [];
  // Směr výstupu = doprava od spojnice pravý → levý bod hrany.
  const out = { x: ((l.y - r.y) / w) * riser, y: ((r.x - l.x) / w) * riser };
  return [{ outline: [l, r, add(r, out), add(l, out)], z: last.z, run }];
}

/**
 * Zrcadlo: mezera mezi dvěma protisměrnými rameny, nad kterými je strop vyříznutý, je otevřená taky (jinak
 * by nad ní zůstal pruh desky). Širší mezera než rameno zůstane – tam už strop dává smysl.
 */
function wells(hit: readonly Piece[]): Vec2[][] {
  const runs = [...new Set(hit.flatMap((p) => (p.run && !p.run.winders ? [p.run] : [])))];
  return runs.flatMap((a, i) =>
    runs.slice(i + 1).flatMap((b): Vec2[][] => {
      if (dot(a.dir, b.dir) > -0.999) return [];
      const n = leftNormal(a.dir);
      const span = (r: StairRun, d: Vec2): [number, number] => {
        const t = hit.filter((p) => p.run === r).flatMap((p) => p.outline.map((q) => dot(q, d)));
        return [Math.min(...t), Math.max(...t)];
      };
      const [ua, ub, na, nb] = [span(a, a.dir), span(b, a.dir), span(a, n), span(b, n)];
      const [u0, u1] = [Math.max(ua[0], ub[0]), Math.min(ua[1], ub[1])];
      const [n0, n1] = [Math.min(na[1], nb[1]), Math.max(na[0], nb[0])];
      if (u1 - u0 < 1 || n1 - n0 < 1 || n1 - n0 > Math.min(a.width, b.width)) return [];
      const at = (u: number, v: number) => add(mul(a.dir, u), mul(n, v));
      return [[at(u0, n0), at(u1, n0), at(u1, n1), at(u0, n1)]];
    }),
  );
}

/** Obrysy otvorů ve stropě, které schodiště daného stavu potřebuje (po podlažích desek); nové × bourané se míjí. */
export function stairHoleOutlines(model: Model, g: StairGeometry, status: Status): StairHole[] {
  const need = neededHeadroom(g);
  const pieces: Piece[] = [
    ...g.layout.treads.map((t) => ({ outline: t.outline, z: t.z, run: g.layout.runs[t.run] as StairRun })),
    ...g.layout.landings.map((l) => ({ outline: l.outline, z: l.z })),
    ...exitRiser(g),
  ];
  const byStorey = new Map<Id, { rects: Vec2[][]; slabs: Set<Id> }>();
  for (const s of allSlabs(model)) {
    if (s.variant.kind !== 'main' || !canJoinStatus(s.status, status)) continue;
    const lv = slabLevels(model, s);
    const hit = pieces.filter((p) => lv.top > p.z + 1 && lv.bottom - p.z < need && cutsSlab(s, p.outline));
    if (!hit.length) continue;
    const e = byStorey.get(s.storeyId) ?? { rects: [], slabs: new Set<Id>() };
    e.rects.push(...hit.map((p) => [...p.outline]), ...wells(hit));
    e.slabs.add(s.id);
    byStorey.set(s.storeyId, e);
  }
  return [...byStorey.entries()].flatMap(([storeyId, e]) =>
    unionNear(e.rects).flatMap((poly, i): StairHole[] => {
      const hosts = allSlabs(model).filter(
        (s) => e.slabs.has(s.id) && polygonsOverlap(s.outline, poly.outer),
      );
      // Část schodiště mimo desku (křížící se díly rozdělí sjednocení) nemá co prořezávat (RD-96).
      if (!hosts.length) return [];
      const hostIds = hosts.map((s) => s.id);
      return [{ key: `stair-hole:${storeyId}:${i}`, storeyId, outline: simplify(poly.outer), hostIds }];
    }),
  );
}

/** Otvory, které schodiště vytvořilo (i zamčené). */
export const stairHoles = (model: Model, stairId: Id): SlabOpening[] =>
  Object.values(model.slabOpenings).filter(
    (o) => o.generator?.generatorId === stairId && !!o.generator.key?.startsWith('stair-hole:'),
  );

// Vikýř na hřeben (hlášení uživatele 2026-12-01: „měl by navazovat, jako kdyby to byla normální střecha,
// jenom s jiným sklonem … nebude žádný otvor ve střeše“): střecha vikýře je u hřebene druhá rovina téže
// střechy. V pásu vikýře (šířka střechy vikýře s bočními přesahy):
// - protější rovina za hřebenem končí pokosem se střechou vikýře (vrstvy párované od horního líce) místo
//   spoje s rovinou pod vikýřem – spočítá se znovu s náhradní hranicí (solids.ts, BoundOverride),
// - rovina pod vikýřem zůstane jen pod spodním lícem střechy vikýře (otvor vikýře sahá až k hřebeni, tady
//   jde o pruhy pod bočnicemi a bočními přesahy).
// Jen výpočet.
import type { Model } from '../model/types.ts';
import type { EdgeLine } from './edge-lines.ts';
import { cutRoofWindows } from '../roof-window/cut.ts';
import { holeShape } from './hole-shape.ts';
import { clipSolid, cutRoofSolids } from './holes.ts';
import { clipByPlane } from './join-cut.ts';
import { faceAt, fromTop, joinedTo, roofJoinPair, type RoofJoinPair } from './join.ts';
import type { BoundOverride, RoofSolid } from './solids.ts';
import type { Roof } from './types.ts';

interface Strip {
  readonly e: EdgeLine;
  readonly s0: number;
  readonly s1: number;
}

/** Pás střechy vikýře podél okapu roviny pod vikýřem (s bočními přesahy). */
function stripOf(j: RoofJoinPair, dormer: Roof, under: number): Strip {
  const e = j.main.geo.edges[under] as EdgeLine;
  const ss = dormer.outline.map((q) => e.d.x * q.x + e.d.y * q.y);
  const over = Math.max(dormer.edges[1]?.overhang ?? 0, dormer.edges[3]?.overhang ?? 0);
  return { e, s0: Math.min(...ss) - over, s1: Math.max(...ss) + over };
}

/** Kus tělesa v pásu a zbytek mimo něj. */
function split<T extends RoofSolid>(s: T, z: Strip): { inside: T | null; rest: T[] } {
  const lo = { n: z.e.d, c: z.s0 };
  const hi = { n: { x: -z.e.d.x, y: -z.e.d.y }, c: -z.s1 };
  const rest: T[] = [];
  let cur: T | null = s;
  for (const k of [lo, hi]) {
    if (!cur) break;
    const out = clipSolid(cur.bottom, cur.top, { n: { x: -k.n.x, y: -k.n.y }, c: -k.c });
    if (out.bottom.length >= 3) rest.push({ ...s, ...out });
    const kept = clipSolid(cur.bottom, cur.top, k);
    cur = kept.bottom.length >= 3 ? { ...s, ...kept } : null;
  }
  return { inside: cur, rest };
}

/** Náhradní hranice protější roviny: místo roviny pod vikýřem plocha střechy vikýře (pokos). */
const ridgeBound =
  (j: RoofJoinPair, under: number): BoundOverride =>
  (p, b, d) =>
    p.edge === j.main.plane && b.kind === 'plane' && b.plane === under
      ? faceAt(j.dormer, fromTop(j.main, j.dormer, d))
      : null;

/** Otvory hlavní střechy kromě otvoru vikýře na hřeben (ten končí v hřebeni, pokos za něj přesahuje). */
const otherHoles = (model: Model, roof: Roof, dormer: Roof) =>
  Object.values(model.slabOpenings ?? {})
    .filter((o) => !o.roofPlace && o.hostIds.includes(roof.id) && o.outline.length >= 3)
    .filter((o) => !o.generator || o.generator.generatorId !== dormer.generator?.generatorId)
    .flatMap((o) => holeShape(o.outline)?.parts ?? []);

/** Tělesa hlavní střechy napojená v hřebeni na střechy vikýřů na hřeben. */
export function cutAtRidgeJoins<T extends RoofSolid>(
  model: Model,
  roof: Roof,
  solids: readonly T[],
  rebuild: (o: BoundOverride) => readonly RoofSolid[],
): T[] {
  let out = [...solids];
  for (const dormer of joinedTo(model, roof)) {
    const j = roofJoinPair(model, dormer);
    const under = j?.under ?? null;
    if (!j || under === null) continue;
    const z = stripOf(j, dormer, under);
    const back0 = cutRoofSolids(
      rebuild(ridgeBound(j, under)).filter((s) => s.plane === j.main.plane),
      otherHoles(model, roof, dormer),
    );
    // Střešní okna se vyříznou kolmo ke střeše i s ostěním, ne svisle podle obrysu.
    const alt = cutRoofWindows(model, roof.id, back0);
    const bottom = faceAt(j.dormer, j.dormer.bottom);
    const below = { n: { x: -bottom.n.x, y: -bottom.n.y, z: -bottom.n.z }, k: -bottom.k };
    out = out.flatMap((s): T[] => {
      if (s.plane === j.main.plane) return split(s, z).rest;
      if (s.plane !== under) return [s];
      const { inside, rest } = split(s, z);
      const kept = inside ? clipByPlane(inside, below) : null;
      return [...rest, ...(kept ? [{ ...s, ...kept }] : [])];
    });
    const back = alt.flatMap((s) => split(s, z).inside ?? []);
    out.push(...(back as T[]));
  }
  return out;
}

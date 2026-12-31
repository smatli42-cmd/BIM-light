// Hlavní střecha ve zlomu se střechou vikýře (join.ts): vrstvy nad nosnou vrstvou se v šířce střechy vikýře
// (i s bočními přesahy) od svislé hrany otvoru dál seříznou pokosem – krytina, latě a pojistná hydroizolace
// hlavní střechy pod vikýř nepokračují, přejdou na střechu vikýře. Nosná vrstva a vrstvy pod ní končí
// svislou hranou otvoru (otvor ve střeše, holes.ts). Jen výpočet.
import type { Vec3 } from '../covering/frame.ts';
import type { Model } from '../model/types.ts';
import type { EdgeLine } from './edge-lines.ts';
import { clipSolid } from './holes.ts';
import { shortHoleEdge } from './join-hole.ts';
import { faceAt, joinedTo, mainMiter, roofJoinPair, type RoofJoinPair } from './join.ts';
import { dot3, meetLine, planeThrough, type Plane3 } from './plane3.ts';
import { clipPrismExact } from '../slab-roof/clip.ts';
import { overCeiling, roofClips } from '../slab-roof/roof-clip.ts';
import { roofLayerOffsets, roofLayers } from './queries.ts';
import type { RoofSolid } from './solids.ts';
import type { Roof } from './types.ts';

type Body = { readonly bottom: readonly Vec3[]; readonly top: readonly Vec3[] };

/** Ořez mnohoúhelníku polorovinou n·p ≥ k. */
function clipPoly(poly: readonly Vec3[], pl: Plane3): Vec3[] {
  const out: Vec3[] = [];
  const size = Math.hypot(pl.n.x, pl.n.y, pl.n.z);
  // Bod v rovině řezu (až na zaokrouhlení) patří dovnitř; jinak by spodek a vršek měly různý počet bodů.
  const side = (p: Vec3) => {
    const d = dot3(pl.n, p) - pl.k;
    return Math.abs(d) < 1e-6 * size ? 0 : d;
  };
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length] as Vec3;
    const [sa, sb] = [side(a), side(b)];
    if (sa >= 0) out.push(a);
    if (sa >= 0 !== sb >= 0) {
      const t = sa / (sa - sb);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
    }
  });
  return out;
}

/**
 * Obrys `top` začínající rohem nad prvním rohem `bottom`. Leží-li roh spodku přesně v rovině řezu a roh vršku až za ní,
 * začne ořez každého jinde a těleso by se zkroutilo (boky by spojily protilehlé rohy).
 */
function turned(top: readonly Vec3[], bottom: readonly Vec3[]): Vec3[] {
  const off = (k: number) =>
    bottom.reduce((s, p, i) => {
      const q = top[(i + k) % top.length] as Vec3;
      return s + Math.hypot(p.x - q.x, p.y - q.y);
    }, 0);
  const offs = top.map((_, k) => off(k));
  const best = Math.min(...offs);
  // Shodně daleko = nech pořadí z ořezu.
  const k = (offs[0] ?? 0) - best < 1e-6 ? 0 : offs.indexOf(best);
  return [...top.slice(k), ...top.slice(0, k)];
}

/** Těleso oříznuté obecnou rovinou; spodek a vršek zvlášť (stejný tvar = stejný počet vrcholů). */
export function clipByPlane(b: Body, pl: Plane3): Body | null {
  const bottom = clipPoly(b.bottom, pl);
  const top = clipPoly(b.top, pl);
  // Celý líc za pokosem = vrstva tu končí (zbylý klínek u hřebene je pod tloušťkou vrstvy).
  if (bottom.length < 3 || top.length < 3) return null;
  return bottom.length === top.length ? { bottom, top: turned(top, bottom) } : b;
}

interface Zone {
  readonly e: EdgeLine;
  readonly s0: number;
  readonly s1: number;
  readonly vEdge: number;
  /** Horní konec pásu; chybí = až k hřebeni. */
  readonly vEnd?: number;
}

/** Pás hlavní střechy pod střechou vikýře: šířka střechy vikýře s přesahy, od svislé hrany otvoru dál. */
function zoneOf(j: RoofJoinPair, dormer: Roof): Zone {
  const e = j.main.geo.edges[j.main.plane] as EdgeLine;
  const ss = dormer.outline.map((q) => e.d.x * q.x + e.d.y * q.y);
  const over = Math.max(dormer.edges[1]?.overhang ?? 0, dormer.edges[3]?.overhang ?? 0);
  const p = { x: j.edge.n.x * j.edge.k, y: j.edge.n.y * j.edge.k };
  return {
    e,
    s0: Math.min(...ss) - over,
    s1: Math.max(...ss) + over,
    vEdge: e.n.x * p.x + e.n.y * p.y - e.c,
  };
}

/** Kus tělesa v pásu (s0 … s1, v ≥ vEdge) a zbytek mimo pás. */
function split(b: Body, z: Zone): { inside: Body | null; rest: Body[] } {
  const cut = (n: { x: number; y: number }, c: number) => ({ n, c });
  const lo = cut(z.e.d, z.s0);
  const hi = cut({ x: -z.e.d.x, y: -z.e.d.y }, -z.s1);
  const up = cut(z.e.n, z.e.c + z.vEdge);
  const flip = (k: { n: { x: number; y: number }; c: number }) => cut({ x: -k.n.x, y: -k.n.y }, -k.c);
  const rest: Body[] = [];
  let cur: Body = b;
  const down = z.vEnd === undefined ? [] : [flip(cut(z.e.n, z.e.c + z.vEnd))];
  for (const k of [lo, hi, up, ...down]) {
    const out = clipSolid(cur.bottom, cur.top, flip(k));
    if (out.bottom.length >= 3) rest.push(out);
    cur = clipSolid(cur.bottom, cur.top, k);
    if (cur.bottom.length < 3) return { inside: null, rest };
  }
  return { inside: cur, rest };
}

/**
 * Vrstvy hlavní střechy nad nosnou mezi hranou zkráceného otvoru (odpojený vikýř) a zlomem: dojdou ke spodnímu líci
 * vikýře; nad zatepleným stropem, kde z obou střech zbyly jen horní vrstvy, pokračují vikýřem a tady nejsou.
 */
function cutBeforeJoin(model: Model, j: RoofJoinPair, dormer: Roof, z: Zone) {
  const edge = shortHoleEdge(model, dormer, j);
  if (edge === null) return (b: Body): Body[] => [b];
  const band: Zone = { ...z, vEdge: edge - z.e.c, vEnd: z.vEdge };
  const [s, v] = [(z.s0 + z.s1) / 2, (edge + z.e.c + z.vEdge) / 2];
  const mid = { x: z.e.d.x * s + z.e.n.x * v, y: z.e.d.y * s + z.e.n.y * v };
  const attic = roofClips(model, dormer.joinRoof?.roofId ?? '').some((c) => overCeiling(c, mid));
  const { n, k } = faceAt(j.dormer, j.dormer.bottom);
  const under = { n: { x: -n.x, y: -n.y, z: -n.z }, k: -k };
  return (b: Body): Body[] => {
    const { inside, rest } = split(b, band);
    return [...rest, ...(inside && !attic ? clipPrismExact(inside, under) : [])];
  };
}

/** Tělesa hlavní střechy s pokosem horních vrstev ve zlomu se střechami vikýřů. */
export function cutAtJoins<T extends RoofSolid>(model: Model, roof: Roof, solids: readonly T[]): T[] {
  const D = roofLayerOffsets(roofLayers(model, roof));
  let out = [...solids];
  for (const dormer of joinedTo(model, roof)) {
    const j = roofJoinPair(model, dormer);
    if (!j || j.under !== null) continue;
    const z = zoneOf(j, dormer);
    const before = cutBeforeJoin(model, j, dormer, z);
    out = out.flatMap((s) => {
      const a = D[s.layer] ?? 0;
      if (s.plane !== j.main.plane || a < j.main.core1 - 1e-6) return [s];
      const miter = mainMiter(j, a, D[s.layer + 1] ?? a);
      return before(s).flatMap((b) => {
        const parts = split(b, z);
        const kept = parts.inside && miter ? clipByPlane(parts.inside, miter) : parts.inside;
        return [...parts.rest, ...(kept ? [kept] : [])].map((p) => ({ ...s, ...p }));
      });
    });
  }
  return out;
}

/** Spojnice roviny hlavní střechy se sousední (hřeben, nároží) přes všechny vrstvy; normála k rovině vikýře. */
function jointPlanes(j: RoofJoinPair): Plane3[] {
  const own = j.main.geo.planes.find((p) => p.edge === j.main.plane);
  const e = j.main.geo.edges[j.main.plane] as EdgeLine;
  const others = (own?.bounds ?? []).flatMap((b) => (b.kind === 'plane' && !b.overlap ? [b.plane] : []));
  return others.flatMap((o) => {
    const other = { geo: j.main.geo, plane: o };
    const l0 = meetLine(faceAt(j.main, 0), faceAt(other, 0));
    const l1 = meetLine(faceAt(j.main, j.main.top), faceAt(other, j.main.top));
    const pl = l0 && l1 ? planeThrough(l0.p, l1.p, l0.dir) : null;
    if (!pl || !l0) return [];
    // Strana roviny vikýře: od spojnice dolů po rovině hlavní střechy (k okapu).
    const keep: Vec3 = { x: l0.p.x - e.n.x * 3000, y: l0.p.y - e.n.y * 3000, z: l0.p.z - e.tan * 3000 };
    return [dot3(pl.n, keep) >= pl.k ? pl : { n: { x: -pl.n.x, y: -pl.n.y, z: -pl.n.z }, k: -pl.k }];
  });
}

/** Tělesa střechy vikýře oříznutá spojnicemi rovin hlavní střechy (vikýř na hřeben nepřeleze hřeben). */
export function cutAtMainJoints<T extends RoofSolid>(model: Model, roof: Roof, solids: readonly T[]): T[] {
  const j = roofJoinPair(model, roof);
  // Vikýř na hřeben se s protější rovinou spojí pokosem (join-ridge.ts), spojnice hřebene ho neořízne.
  if (!j || j.under !== null) return [...solids];
  const planes = jointPlanes(j);
  return solids.flatMap((s) => {
    let b: Body | null = s;
    for (const pl of planes) b = b ? clipByPlane(b, pl) : null;
    return b ? [{ ...s, ...b }] : [];
  });
}

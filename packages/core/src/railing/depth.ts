// Volná hloubka a výška zábradlí podle ČSN 74 3305 (katalog-schodiste 31): volná hloubka = výška spodku
// zábradlí nad nejvyšší deskou pod volnou stranou trasy (300 mm za osou; otvor v desce desku přeruší).
// Bez desky pod volnou stranou se bere terén ±0,000 (terén v modelu zatím není – Rozhodl Code); pod ±0 nejnižší
// podlaží. Výška: do depthLow snížená, do depthHigh základní, nad ní zvýšená (data sady pravidel).
import type { Vec3 } from '../covering/frame.ts';
import { leftNormal, mul, norm, add, sub, type Vec2 } from '../geometry/index.ts';
import { readValue } from '../memo/read-value.ts';
import type { Model, Status } from '../model/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import type { Slab } from '../slab/types.ts';
import { canJoinStatus } from '../wall/auto-connect.ts';
import type { RailPiece } from './path.ts';
import type { RailingRules } from './types.ts';

const AWAY = 300;
const STEP = 100;

function inside(p: Vec2, poly: readonly Vec2[]): boolean {
  let r = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i] as Vec2;
    const b = poly[j] as Vec2;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) r = !r;
  }
  return r;
}

interface Floor {
  readonly outline: readonly Vec2[];
  /** Otvory desky (vlastní i vyříznuté). */
  readonly holes: readonly (readonly Vec2[])[];
  readonly top: number;
}

/** Desky, které stojí spolu se zábradlím daného stavu (nové × bourané ne). */
function floorsOf(m: Model, status: Status): Floor[] {
  const cuts = Object.values(m.slabOpenings ?? {});
  return Object.values(m.elements).flatMap((e): Floor[] => {
    if (e.category !== 'slab' || e.variant.kind !== 'main' || !canJoinStatus(e.status, status)) return [];
    const s = e as Slab;
    const holes = [...(s.holes ?? []), ...cuts.flatMap((o) => (o.hostIds.includes(s.id) ? [o.outline] : []))];
    return [{ outline: s.outline, holes, top: slabLevels(m, s).top }];
  });
}

/** Nejvyšší horní líc desky pod bodem p, nejvýš v úrovni z (bez otvorů v desce); null = žádná. */
function floorBelow(floors: readonly Floor[], p: Vec2, z: number): number | null {
  let best: number | null = null;
  for (const f of floors) {
    if (f.top > z + 1 || (best !== null && f.top <= best)) continue;
    if (inside(p, f.outline) && !f.holes.some((h) => inside(p, h))) best = f.top;
  }
  return best;
}

/**
 * Body úseku a–b, ve kterých se hloubka měří (konce a místa po nejvýš 100 mm mezi nimi). Koncový bod se
 * v půdorysu bere 1 mm před koncem: výstup schodiště končí přesně na hraně otvoru, hloubka těsně před ní je celá.
 */
function samples(a: Vec3, b: Vec3): Vec3[] {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const n = Math.max(1, Math.ceil(len / STEP));
  const inset = Math.min(1 / len, 0.5);
  return Array.from({ length: n + 1 }, (_, i) => {
    const k = Math.min(1 - inset, Math.max(inset, i / n));
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + ((b.z - a.z) * i) / n };
  });
}

const ground = (m: Model, z: number): number =>
  z > 0 ? 0 : Math.min(0, ...Object.values(m.storeys).map((s) => s.elevation));

/** Největší volná hloubka pod trasou (mm). Zábradlí nezávisí na deskách samých, jen na téhle hloubce. */
export function freeDepth(m: Model, pieces: readonly RailPiece[], status: Status): number {
  const route = pieces.map((p) => ({ points: p.points, freeSide: p.freeSide }));
  return readValue(m, `freeDepth/${status}/${JSON.stringify(route)}`, (x) => depthUnder(x, route, status));
}

function depthUnder(
  m: Model,
  pieces: readonly Pick<RailPiece, 'points' | 'freeSide'>[],
  status: Status,
): number {
  let depth = 0;
  const floors = floorsOf(m, status);
  for (const pc of pieces) {
    const sides = pc.freeSide === 'both' ? [1, -1] : pc.freeSide === 'left' ? [1] : [-1];
    const pts = pc.points;
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1] as Vec3, pts[i] as Vec3];
      if (Math.hypot(b.x - a.x, b.y - a.y) < 1e-6) continue;
      const n = leftNormal(norm(sub(b, a)));
      for (const q of samples(a, b))
        for (const k of sides) {
          const below = floorBelow(floors, add(q, mul(n, k * AWAY)), q.z) ?? ground(m, q.z);
          depth = Math.max(depth, q.z - below);
        }
    }
  }
  return depth;
}

/** Výška zábradlí podle volné hloubky (ČSN 74 3305). */
export function requiredHeight(rules: RailingRules, depth: number): number {
  if (depth <= rules.depthLow) return rules.heightLow;
  return depth <= rules.depthHigh ? rules.height : rules.heightHigh;
}

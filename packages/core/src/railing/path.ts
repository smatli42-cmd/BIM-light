// Trasa zábradlí z úseků (katalog-schodiste 30): hostované úseky se počítají z hostitele (schodiště, deska),
// volné leží v podlaží. Výsledek = lomená čára spodku ve 3D (z = nášlap / přední hrany stupňů) a strana volné
// hloubky každého úseku (pro výšku podle ČSN 74 3305). Konce sousedních úseků se spojí přímkou.
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { slabLevels } from '../slab/geometry.ts';
import { stairGeometry, type StairGeometry } from '../stair/geometry.ts';
import { offsetPolyline } from './offset.ts';
import { stairSidePath } from './stair-side.ts';
import type { Railing, RailingSegment, RailingSide } from './types.ts';

/** Kde je volná hloubka vůči směru trasy: vlevo, vpravo, nebo nevíme (volný úsek – obě strany). */
export type FreeSide = 'left' | 'right' | 'both';

export interface RailPiece {
  readonly points: readonly Vec3[];
  readonly freeSide: FreeSide;
  /** Úsek je na schodišti (šikmé části → přesah madla na koncích). */
  readonly stair: boolean;
  /** Hostitel schodiště (sloupky na stupních, nášlap pod sloupkem). */
  readonly host?: { readonly g: StairGeometry; readonly width: number; readonly side: RailingSide };
}

/** Body obrysu desky od vrcholu from po vrchol to (proti směru hodinových ručiček); from = to → dokola. */
export function slabEdgePoints(outline: readonly Vec2[], from: number, to: number): Vec2[] {
  const n = outline.length;
  const f = ((from % n) + n) % n;
  const t = ((to % n) + n) % n;
  const count = t === f ? n : (t - f + n) % n;
  return Array.from({ length: count + 1 }, (_, k) => outline[(f + k) % n] as Vec2);
}

/** Mezera mezi bokem schodnice / čelem desky a sloupkem kotveným z boku (mm). */
export const SIDE_GAP = 10;

/**
 * Odsazení osy od okraje hostitele dovnitř: zadané u instance, u kotvení z boku vně okraje o polovinu sloupku
 * a mezeru (Revit „Baluster on stringer“, hlášení uživatele 2026-12-02: zábradlí zůstávalo na místě).
 */
export function railOffset(m: Model, r: Railing): number {
  const posts = m.railingTypes?.[r.typeId]?.posts;
  return posts?.mount === 'side' ? -(posts.depth / 2 + SIDE_GAP) : r.offset;
}

/**
 * Odsazení osy na schodišti: u kotvení z boku na schodišti s bočními schodnicemi od vnějšího líce schodnice
 * (okraj ramene posunutý dovnitř o odsazení schodnice; STAV-schodiste 39, S5a).
 */
export function stairRailOffset(m: Model, r: Railing, g: StairGeometry): number {
  const side = m.railingTypes?.[r.typeId]?.posts.mount === 'side' && g.type.structure === 'stringers';
  return railOffset(m, r) + (side ? g.type.stringers.inset : 0);
}

function piece(m: Model, r: Railing, s: RailingSegment): RailPiece | string {
  if (s.kind === 'stair') {
    const st = m.stairs?.[s.stairId];
    if (!st) return `Schodiště ${s.stairId} neexistuje`;
    const g = stairGeometry(m, st);
    if (typeof g === 'string') return g;
    const host = { g, width: st.width, side: s.side };
    return {
      points: stairSidePath(g, st.width, s.side, stairRailOffset(m, r, g)),
      freeSide: s.side,
      stair: true,
      host,
    };
  }
  if (s.kind === 'slab-edge') {
    const slab = m.elements[s.slabId];
    if (!slab || slab.category !== 'slab') return `Deska ${s.slabId} neexistuje`;
    const z = slabLevels(m, slab).top;
    const pts = offsetPolyline(slabEdgePoints(slab.outline, s.from, s.to), railOffset(m, r));
    return { points: pts.map((p) => ({ x: p.x, y: p.y, z })), freeSide: 'right', stair: false };
  }
  const st = m.storeys[r.storeyId];
  if (!st) return `Podlaží ${r.storeyId} neexistuje`;
  const z = st.elevation + r.baseOffset;
  return { points: s.points.map((p) => ({ x: p.x, y: p.y, z })), freeSide: 'both', stair: false };
}

/** Úseky trasy (nebo text chyby: chybějící hostitel, krátká trasa). */
export function railingPieces(m: Model, r: Railing): RailPiece[] | string {
  if (!r.segments.length) return 'Zábradlí nemá žádný úsek trasy';
  const out: RailPiece[] = [];
  for (const s of r.segments) {
    const p = piece(m, r, s);
    if (typeof p === 'string') return p;
    if (p.points.length >= 2) out.push(p);
  }
  if (!out.length) return 'Trasa zábradlí je kratší než jeden úsek';
  return out;
}

/** Spodek celé trasy: úseky za sebou, bez opakovaných bodů. */
export function railingPath(pieces: readonly RailPiece[]): Vec3[] {
  const out: Vec3[] = [];
  for (const p of pieces)
    for (const q of p.points) {
      const last = out[out.length - 1];
      const same = last && Math.hypot(last.x - q.x, last.y - q.y) < 0.01 && Math.abs(last.z - q.z) < 0.01;
      if (!same) out.push(q);
    }
  return out;
}

/** Délka trasy v půdorysu a skutečná (po sklonu), mm. */
export function pathLengths(path: readonly Vec3[]): { plan: number; real: number } {
  let plan = 0;
  let real = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1] as Vec3;
    const b = path[i] as Vec3;
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    plan += d;
    real += Math.hypot(d, b.z - a.z);
  }
  return { plan, real };
}

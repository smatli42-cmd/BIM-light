// Pracovní desky v editoru sestavy (navrh-skupina-sestava 3.6, S3): deska patří sestavě, leží-li všechny její
// skříňky v sestavě. Pro kresbu editoru se kusy desky a značky spojů převedou do soustavy sestavy (osa x po
// čele prvního člena, y dozadu); tlačítko Pracovní deska bere vybrané kusy, bez výběru spodní řadu.
import { cabinetFrame, toLocal } from '../cabinet/frame.ts';
import type { Cabinet } from '../cabinet/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { worktopGeometry } from '../worktop/geometry.ts';
import { worktopJunctionMarks, type JunctionMark } from '../worktop/marks.ts';
import { boxIn, runs } from '../worktop/runs.ts';
import type { Worktop } from '../worktop/types.ts';
import { boxUnion, type AxisBox } from './assembly-view.ts';
import { assemblyAxis, rowMembers } from './shared-range.ts';
import type { FurnitureAssembly } from './types.ts';

/** Kus desky v soustavě sestavy: obrys (bez děr) a obálka. */
export interface AxisWorktopPiece {
  readonly index: number;
  readonly ring: readonly Vec2[];
  readonly box: AxisBox;
}

export interface AssemblyWorktop {
  readonly worktop: Worktop;
  readonly pieces: readonly AxisWorktopPiece[];
  readonly box: AxisBox;
  /** Značky spojů (E4f) s polohou v soustavě sestavy. */
  readonly marks: readonly (JunctionMark & { readonly at: Vec2 })[];
}

/** Desky, jejichž všechny skříňky jsou členy sestavy. */
export function worktopsOfAssembly(m: Model, a: FurnitureAssembly): Worktop[] {
  const set = new Set(a.memberIds);
  return Object.values(m.worktops ?? {}).filter(
    (w) => w.cabinetIds.length > 0 && w.cabinetIds.every((id) => set.has(id)),
  );
}

/** Desky sestavy v její soustavě (kresba editoru). */
export function assemblyWorktops(m: Model, a: FurnitureAssembly): AssemblyWorktop[] {
  const axis = assemblyAxis(m, a);
  if (!axis) return [];
  const base = m.storeys[a.storeyId]?.elevation ?? 0;
  return worktopsOfAssembly(m, a).flatMap((w) => {
    const g = worktopGeometry(m, w);
    if (!g) return [];
    const [z0, z1] = [g.z0 - base, g.z1 - base];
    const pieces = g.pieces.flatMap((pc) =>
      pc.outline.map((poly) => {
        const ring = poly.outer.map((p) => toLocal(axis, p));
        const xs = ring.map((p) => p.x);
        const ys = ring.map((p) => p.y);
        const box = {
          x0: Math.min(...xs),
          x1: Math.max(...xs),
          y0: Math.min(...ys),
          y1: Math.max(...ys),
          z0,
          z1,
        };
        return { index: pc.index, ring, box };
      }),
    );
    const box = boxUnion(pieces.map((p) => p.box));
    if (!box) return [];
    const marks = worktopJunctionMarks(m, w).map((k) => ({ ...k, at: toLocal(axis, k.point) }));
    return [{ worktop: w, pieces, box, marks }];
  });
}

/**
 * Skříňky pro novou desku v editoru: vybrané kusy (z nich jen spodní řada, je-li vybraná i horní – Ctrl+A),
 * jinak spodní řada sestavy.
 */
export function worktopCabinetsFor(m: Model, a: FurnitureAssembly, picked: readonly Id[]): Id[] {
  const lower = rowMembers(m, a, 'lower').map((c) => c.id);
  const own = picked.filter((id) => a.memberIds.includes(id));
  const low = own.filter((id) => lower.includes(id));
  return low.length ? low : own.length ? own : lower;
}

/**
 * Nevybrané skříňky spodní řady, které by deska přes `ids` přikryla: deska jde v řadě od krajní skříňky ke
 * krajní (E4e), takže výběr s „dírou“ by desku položil i na nevybraný kus. Editor pak desku nezaloží a řekne proč.
 */
export function worktopSkipped(m: Model, a: FurnitureAssembly, ids: readonly Id[]): Cabinet[] {
  const lower = rowMembers(m, a, 'lower');
  // Deska nad horními skříňkami (bez spodní ve výběru) řadu spodních nepřikrývá.
  if (!ids.some((id) => lower.some((c) => c.id === id))) return [];
  const rs = runs(
    m,
    ids.flatMap((id) => m.cabinets?.[id] ?? []),
  );
  return lower.filter((c) => {
    if (ids.includes(c.id)) return false;
    const f = cabinetFrame(m, c);
    return rs.some((r) => {
      if (f.ex.x * r.frame.ex.x + f.ex.y * r.frame.ex.y < 0.999) return false;
      const b = boxIn(m, c, r.frame);
      return b.y0 < r.y1 - 1 && b.y1 > r.y0 + 1 && b.x0 > r.x0 - 1 && b.x1 < r.x1 + 1;
    });
  });
}

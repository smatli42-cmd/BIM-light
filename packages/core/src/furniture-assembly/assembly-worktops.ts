// Pracovní desky v editoru sestavy (navrh-skupina-sestava 3.6, S3): deska patří sestavě, leží-li všechny její
// skříňky v sestavě. Pro kresbu editoru se kusy desky a značky spojů převedou do soustavy sestavy (osa x po
// čele prvního člena, y dozadu); tlačítko Pracovní deska bere vybrané kusy, bez výběru spodní řadu.
import { toLocal } from '../cabinet/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { worktopGeometry } from '../worktop/geometry.ts';
import { worktopJunctionMarks, type JunctionMark } from '../worktop/marks.ts';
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

/** Skříňky pro novou desku v editoru: vybrané kusy, jinak spodní řada sestavy. */
export function worktopCabinetsFor(m: Model, a: FurnitureAssembly, picked: readonly Id[]): Id[] {
  const own = picked.filter((id) => a.memberIds.includes(id));
  return own.length ? own : rowMembers(m, a, 'lower').map((c) => c.id);
}

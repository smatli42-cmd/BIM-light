// Rozsah předmětu nebo pracovní desky na výkrese kusu (kóty k jejich hranám; dílce skříní má cabinet/board-refs.ts).
import { at } from '../cabinet/section-place.ts';
import type { Vec3 } from '../covering/frame.ts';
import type { Id } from '../ids/index.ts';
import { itemSolids } from '../item/solids.ts';
import type { Model } from '../model/types.ts';
import { effectiveFrame, type SectionFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { viewShows } from '../view/hidden.ts';
import { worktopSolids } from '../worktop/solids.ts';
import { sheetSolids } from './turn.ts';

export interface SheetSpan {
  readonly u0: number;
  readonly u1: number;
  readonly z0: number;
  readonly z1: number;
}

const tenth = (v: number) => Math.round(v * 10) / 10;

/** Body plochy na výkrese, jen část před pozorovatelem: co řez odřízl, do rozsahu nepatří (zkušební stavby 5-14). */
function shown(f: SectionFrame, face: readonly Vec3[]): { x: number; y: number }[] {
  const ps = face.map((p) => ({ ...at(f, p), z: p.z }));
  return ps.flatMap((p, i) => {
    const q = ps[(i + 1) % ps.length] ?? p;
    const own = p.d >= -0.5 ? [{ x: p.u, y: p.z }] : [];
    if (p.d >= -0.5 === q.d >= -0.5 || Math.abs(p.d - q.d) < 1e-6) return own;
    const k = Math.min(1, Math.max(0, p.d / (p.d - q.d)));
    return [...own, { x: p.u + (q.u - p.u) * k, y: p.z + (q.z - p.z) * k }];
  });
}

/** Obálka předmětu nebo desky na výkrese řezu; null = není to předmět ani deska, nebo ho pohled neukazuje. */
export function furnitureSpan(m: Model, s: Section, id: Id): SheetSpan | null {
  const [it, w] = [m.items?.[id], m.worktops?.[id]];
  if ((!it && !w) || !viewShows(m, s, id)) return null;
  const f = effectiveFrame(m.sectionPresets, s);
  const faces = it
    ? sheetSolids(f, itemSolids(m, it)).flatMap((x) => x.faces)
    : w
      ? sheetSolids(f, worktopSolids(m, w)).flatMap((x) => x.faces)
      : [];
  const ps = faces.flatMap((x) => shown(f, x));
  if (!ps.length) return null;
  const [xs, ys] = [ps.map((p) => p.x), ps.map((p) => p.y)];
  return {
    ...{ u0: tenth(Math.min(...xs)), u1: tenth(Math.max(...xs)) },
    ...{ z0: tenth(Math.min(...ys)), z1: tenth(Math.max(...ys)) },
  };
}

/** Předměty a desky výkresu kusu s rozsahem na výkrese. */
export function furnitureSpans(m: Model, s: Section): { readonly id: Id; readonly span: SheetSpan }[] {
  return [...Object.keys(m.items ?? {}), ...Object.keys(m.worktops ?? {})].flatMap((id) => {
    const span = furnitureSpan(m, s, id);
    return span ? [{ id, span }] : [];
  });
}

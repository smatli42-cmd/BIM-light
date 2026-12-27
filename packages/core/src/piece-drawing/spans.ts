// Rozsah předmětu nebo pracovní desky na výkrese kusu (kóty k jejich hranám; dílce skříní má cabinet/board-refs.ts).
import type { Id } from '../ids/index.ts';
import { itemSolids } from '../item/solids.ts';
import type { Model } from '../model/types.ts';
import { effectiveFrame, toFrame } from '../section/frame.ts';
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
  const ps = faces.flat().map((p) => ({ x: toFrame(f, p).u, y: p.z }));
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

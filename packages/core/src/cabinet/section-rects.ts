// Co ze skříně řez nebo pohled ukazuje jako obdélníky na výkrese – společný podklad automatických kót jedné skříně
// (section-dims.ts) i společných řad kót sestavy (assembly-dims.ts).
import type { Model } from '../model/types.ts';
import type { SectionFrame } from '../section/frame.ts';
import { BENT_PREFIX } from './bent-board.ts';
import { drawnSolids } from './drawn-solids.ts';
import { cabinetFrame, toPlan } from './frame.ts';
import { partPickId } from './part-pick.ts';
import type { ChainSide, SheetRect } from './section-chains.ts';
import { at, onSheet } from './section-place.ts';
import type { CabinetSolid } from './solids.ts';
import type { Board, Cabinet } from './types.ts';

/** Odstup řad kót od skříně nebo sestavy (mm na papíře): u jedné skříně 1 dílce, 2 čela, 3 celkové. */
export const CABINET_DIM_ROW_MM = 9;

/** Kolik mm na výkrese zabere 1000 mm šířky skříně: 1000 = rovnoběžně s výkresem, 0 = kolmo. */
function widthOnSheet(model: Model, c: Cabinet, f: SectionFrame): number {
  const cf = cabinetFrame(model, c);
  return Math.abs(at(f, toPlan(cf, 1000, 0)).u - at(f, toPlan(cf, 0, 0)).u);
}

/**
 * Odkud výkres skříň ukazuje a jestli jde její šířka po výkrese; null = stojí k výkresu šikmo (kóty by měla
 * z obálek dílců – Rozhodl Code).
 */
export function cabinetFacing(
  model: Model,
  c: Cabinet,
  f: SectionFrame,
): { readonly side: ChainSide; readonly along: boolean } | null {
  const du = widthOnSheet(model, c, f);
  const along = du > 1;
  if (along && Math.abs(du - 1000) > 1) return null;
  return { side: f.turn !== undefined ? 'shora' : along ? 'čelo' : 'bok', along };
}

export interface BoardRect {
  readonly board: Board | undefined;
  readonly r: ReturnType<typeof onSheet>;
}

export const rectAround = (rs: readonly SheetRect[]): SheetRect => ({
  u0: Math.min(...rs.map((r) => r.u0)),
  u1: Math.max(...rs.map((r) => r.u1)),
  z0: Math.min(...rs.map((r) => r.z0)),
  z1: Math.max(...rs.map((r) => r.z1)),
});

/**
 * Dílce za rovinou řezu v dohledu a jejich obálka; null = řez skříň neukazuje. Kování a zaklopení nejsou dílce
 * (obálka skříně z dílců); dolištování ne – kóta = rozměr korpusu, který jde přepsat (připomínka uživatele
 * 2026-12-11 / 6).
 */
export function boardRects(
  model: Model,
  c: Cabinet,
  f: SectionFrame,
): { readonly boards: readonly BoardRect[]; readonly box: SheetRect } | null {
  const by = new Map(c.boards.map((b) => [b.id, b]));
  const solids = drawnSolids(model, c, f);
  const boards = solids
    .map((x) => ({ id: x.boardId, board: by.get(x.boardId), r: onSheet(f, x) }))
    .filter(({ r }) => r.far >= -0.5 && r.near <= f.depth)
    .filter((x) => !x.id.includes(':') && x.id !== 'cover' && x.board?.role !== 'filler');
  if (!boards.length) return null;
  const all = !c.corpus ? [...boards, ...freeParts(solids, f)] : boards;
  return { boards: all, box: rectAround(all.map((x) => x.r)) };
}

/** Ohýbané desky, nohy, luby a podnož stolu, pultu nebo volné desky (kus bez korpusu): každý díl jedním obdélníkem (šířka, výška, přesah desky). */
function freeParts(solids: readonly CabinetSolid[], f: SectionFrame): BoardRect[] {
  const by = new Map<string, BoardRect['r'][]>();
  for (const x of solids) {
    const bent = x.boardId.startsWith(BENT_PREFIX);
    const id = bent ? x.boardId.split(':').slice(0, 2).join(':') : partPickId(x.boardId);
    const r = id && onSheet(f, x);
    if (id && r && r.far >= -0.5 && r.near <= f.depth) by.set(id, [...(by.get(id) ?? []), r]);
  }
  return [...by.values()].map((rs) => ({
    board: undefined,
    r: {
      ...rectAround(rs),
      near: Math.min(...rs.map((r) => r.near)),
      far: Math.max(...rs.map((r) => r.far)),
    },
  }));
}

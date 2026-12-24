// Hostitel výřezu (E4e, základ 19): pracovní deska, nebo dílec skříně. Čtení a zápis výřezů jedním místem –
// ruční výřezy (cutout.add / remove, výřez pro sifon) i výřezy od předmětů (follow) jdou přes totéž.
import { frameCutoutProblem } from '../../cabinet/front-cutouts.ts';
import type { Board, Cabinet } from '../../cabinet/types.ts';
import type { Cutout } from '../../cutout/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { cabinetOf, putCabinet } from '../cabinet/shared.ts';
import { S } from '../schema.ts';
import { fail } from '../types.ts';
import { putWorktop, worktopOf } from '../worktop/shared.ts';

/** Hostitel: `worktopId`, nebo `cabinetId` + `boardId`. */
export interface CutoutHost {
  worktopId?: Id;
  cabinetId?: Id;
  boardId?: string;
}

export const HOST_FIELDS = {
  worktopId: { ...S.id, description: 'pracovní deska s výřezem' },
  cabinetId: { ...S.id, description: 'skříň s dílcem (s boardId)' },
  boardId: { type: 'string', description: 'dílec skříně (d1, d2… z cabinet.get)' },
} as const;

function boardOf(c: Cabinet, boardId: string | undefined): Board {
  const b = c.boards.find((x) => x.id === boardId);
  return b ?? fail('not-found', `Skříň ${c.mark || c.id} nemá dílec ${boardId ?? '(chybí boardId)'}`);
}

/** Výřezy hostitele. */
export function hostCutouts(m: Model, h: CutoutHost): readonly Cutout[] {
  if (h.worktopId) return worktopOf(m, h.worktopId).cutouts ?? [];
  if (h.cabinetId) return boardOf(cabinetOf(m, h.cabinetId), h.boardId).cutouts ?? [];
  return fail('invalid-params', 'Výřez potřebuje hostitele: worktopId, nebo cabinetId a boardId');
}

const withCutouts = <T extends { cutouts?: readonly Cutout[] }>(x: T, cs: readonly Cutout[]): T => {
  const { cutouts: _, ...rest } = x;
  return (cs.length ? { ...rest, cutouts: cs } : rest) as T;
};

/** Model s novými výřezy hostitele (prázdný seznam pole odebere). */
export function putHostCutouts(m: Model, h: CutoutHost, cs: readonly Cutout[]): Model {
  if (h.worktopId) return putWorktop(m, withCutouts(worktopOf(m, h.worktopId), cs));
  const c = cabinetOf(m, h.cabinetId as Id);
  const b = boardOf(c, h.boardId);
  // Nový nebo změněný výřez rámového čela se musí vejít do výplně (RN-79).
  const why = frameCutoutProblem(
    m,
    c,
    b,
    cs.filter((x) => !b.cutouts?.includes(x)),
  );
  if (why) fail('invalid', why);
  return putCabinet(m, { ...c, boards: c.boards.map((x) => (x === b ? withCutouts(b, cs) : x)) });
}

/** Rozměr dílce v jeho rovině (u, v) nebo null u pracovní desky. */
export function hostBoardSize(m: Model, h: CutoutHost): { u: number; v: number } | null {
  if (!h.cabinetId) return null;
  const b = boardOf(cabinetOf(m, h.cabinetId), h.boardId);
  return { u: b.length, v: b.width };
}

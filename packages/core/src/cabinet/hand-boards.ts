// Smí rychlé skládání (pokyn uživatele 2026-12-27) desky srovnat? Posunutou ano, zamčenou zámečkem ani desku
// s ručně změněným tvarem ne: přestavba by úpravu tiše zahodila.
import { uncutBoard } from './plinth-cut.ts';
import { ownBoards } from './spaces.ts';
import type { Board, Cabinet } from './types.ts';

const SHAPE = ['x', 'y', 'z', 'length', 'width', 'thickness'] as const;

/** Proč desky `boards` srovnat nejde; null = jde. `axis` = směr, ve kterém se deska smí posunout. */
export function handProblem(c: Cabinet, boards: readonly Board[], axis: 'x' | 'z'): string | null {
  if (boards.some((b) => b.hold)) return 'Je tu deska zamčená zámkem – nejdřív ji odemkni';
  const hand = boards.filter((b) => b.locked).map(uncutBoard);
  if (!hand.length) return null;
  const own = new Map(ownBoards(c).map((g) => [g.gen, g]));
  const shaped = (b: Board) => {
    const g = own.get(b.gen);
    const edited = !!b.outline || !!b.miter || Object.keys(b.edgeProfiles ?? {}).length > 0;
    return edited || (!!g && SHAPE.some((k) => k !== axis && Math.abs(g[k] - b[k]) >= 0.01));
  };
  return hand.some(shaped)
    ? 'Je tu deska s ručně upraveným tvarem, srovnáním by se ztratil – další věc přidej přes Umístit myší'
    : null;
}

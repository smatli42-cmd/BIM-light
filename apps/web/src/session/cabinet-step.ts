// Rychlé skládání (pokyn uživatele 2026-12-27): ikona, kterou se naposled přidávalo nebo ubíralo. Paleta u ní ukáže
// počet s „−“ a kresba po ikoně vnitřku skříň bez dvířek. Platí, dokud se nezmění výběr, záložka nebo stránka.
import type { Cabinet } from '@bim-light/core';
import { menuOf } from './cabinet-menu.ts';

interface Last {
  readonly at: string;
  readonly fn: string;
  /** Věc je uvnitř skříně, za dvířky by nebyla vidět. */
  readonly inside: boolean;
}

let last: Last | null = null;

const stamp = (c: Cabinet) => {
  const { pick, tab, page } = menuOf(c);
  return [c.id, pick, tab, page].join('|');
};

export const setLastStep = (c: Cabinet | undefined, fn: string | null, inside = false) => {
  last = c && fn ? { at: stamp(c), fn, inside } : null;
};
export const lastStepOf = (c: Cabinet): Last | null => (last?.at === stamp(c) ? last : null);

// Funkce desky v nabídkách: Plochá střecha jen se zapnutým přepínačem `plocha-strecha` (P1).
import { SLAB_FUNCTIONS, type SlabFunction } from '@bim-light/core';
import { flag } from '../flags.ts';

export const slabFunctions = (): readonly SlabFunction[] =>
  SLAB_FUNCTIONS.filter((f) => f !== 'roof' || flag('plocha-strecha'));

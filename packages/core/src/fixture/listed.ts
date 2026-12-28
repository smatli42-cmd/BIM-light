// Které předměty patří do výpisu, legendy a štítků zařizovacích předmětů: funkce typu, navíc pračka a sušička.
import type { Item } from '../item/types.ts';
import type { Model } from '../model/types.ts';
import { isWallFixture } from './kind.ts';

export const isListed = (m: Model, it: Item): boolean =>
  m.itemTypes?.[it.typeId]?.function === 'fixture' || isWallFixture(m, it);

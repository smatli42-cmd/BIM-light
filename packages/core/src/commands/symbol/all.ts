// Příkazy značek 2D (návrh Značky 2D, Z1).
import { symbolCategoryCreate, symbolCategoryDelete, symbolCategoryUpdate } from './category.ts';
import { symbolExplode } from './explode.ts';
import { symbolCopyTo, symbolPlace, symbolReplace, symbolUpdate } from './symbol.ts';

export const SYMBOL_COMMANDS = [
  symbolPlace,
  symbolUpdate,
  symbolReplace,
  symbolExplode,
  symbolCopyTo,
  symbolCategoryCreate,
  symbolCategoryUpdate,
  symbolCategoryDelete,
] as const;

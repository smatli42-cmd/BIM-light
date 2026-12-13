// Příkazy předmětů – volný nábytek (návrh volného nábytku P1, značka typu P2).
import { itemDelete, itemPlace, itemUpdate } from './place.ts';
import { itemTypeSetCutout } from './cutout.ts';
import { itemRotate90 } from './rotate.ts';
import { itemTypeResetSymbol, itemTypeSetSymbol } from './symbol.ts';
import { itemTypeCreate, itemTypeDelete, itemTypeDuplicate, itemTypeUpdate } from './types.ts';

export const ITEM_COMMANDS = [
  itemTypeCreate,
  itemTypeUpdate,
  itemTypeDuplicate,
  itemTypeDelete,
  itemTypeSetSymbol,
  itemTypeResetSymbol,
  itemTypeSetCutout,
  itemPlace,
  itemUpdate,
  itemDelete,
  itemRotate90,
];

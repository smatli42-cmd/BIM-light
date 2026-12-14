// Příkazy předmětů – volný nábytek (návrh volného nábytku P1, značka typu P2), spotřebiče (S1–S3).
import { applianceLibrary, appliancePlaceHood, applianceSetType } from '../appliance/appliance.ts';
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
  applianceSetType,
  applianceLibrary,
  appliancePlaceHood,
];

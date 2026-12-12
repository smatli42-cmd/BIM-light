// Příkazy předmětů – volný nábytek (návrh volného nábytku P1).
import { itemDelete, itemPlace, itemUpdate } from './place.ts';
import { itemTypeCreate, itemTypeDelete, itemTypeDuplicate, itemTypeUpdate } from './types.ts';

export const ITEM_COMMANDS = [
  itemTypeCreate,
  itemTypeUpdate,
  itemTypeDuplicate,
  itemTypeDelete,
  itemPlace,
  itemUpdate,
  itemDelete,
];

// Všechny obrázky funkcí nábytku pod jedním jménem; `Pic` vykreslí obrázek do panelu i palety.
import { T, type PicSet } from './base.ts';
import { BASES } from './bases.ts';
import { BOARDS } from './boards.ts';
import { BUILTINS } from './builtins.ts';
import { FITTINGS } from './fittings.ts';
import { FRONTS } from './fronts.ts';
import { GRAPHICS } from './graphics.ts';
import { INSIDE } from './inside.ts';
import { KINDS } from './kinds.ts';
import { PLACE } from './place.ts';
import { SETTINGS } from './settings.ts';
import { SHEETS } from './sheets.ts';
import { TABLES } from './tables.ts';

const ALL: PicSet = {
  ...INSIDE,
  ...FRONTS,
  ...BOARDS,
  ...FITTINGS,
  ...GRAPHICS,
  ...BASES,
  ...BUILTINS,
  ...SHEETS,
  ...TABLES,
  ...KINDS,
  ...PLACE,
  ...SETTINGS,
};

export const hasPic = (name: string) => name in ALL;
/** Obsah obrázku jako řetězec SVG; neznámé jméno = otazník (hlídá test katalogu). */
export const picBody = (name: string): string => ALL[name]?.() ?? T(38, 32, '?');

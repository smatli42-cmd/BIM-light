// Paleta dekorů skříně (připomínka uživatele 2026-12-11 / 7, E3): materiály ve 3D zjednodušeně – dekor = jedna
// barva materiálu z knihovny (LTD …). Klíč palety = klíč materiálu v knihovně; název dekoru jde do role.
import { MATERIAL_LIBRARY } from '../material/library.ts';
import type { BoardRole } from './types.ts';

export interface PaletteDecor {
  readonly key: string;
  readonly decor: string;
}

export const CABINET_PALETTE: readonly PaletteDecor[] = [
  { key: 'ltd-white', decor: 'bílá' },
  { key: 'ltd-grey', decor: 'šedá' },
  { key: 'ltd-anthracite', decor: 'antracit' },
  { key: 'ltd-black', decor: 'černá' },
  { key: 'ltd-beech', decor: 'buk' },
  { key: 'ltd-oak', decor: 'dub' },
  { key: 'ltd-walnut', decor: 'ořech' },
];

/** Barva dekoru (z knihovny materiálů) pro políčko palety. */
export const paletteColor = (key: string): string =>
  MATERIAL_LIBRARY.find((m) => m.key === key)?.color ?? '#cccccc';

/** Na co dekor působí: celá skříň, čela (dvířka, čela zásuvek), jedna role, vybrané dílce. */
export type PaintTarget = 'cabinet' | 'fronts' | 'role' | 'boards';
export const PAINT_TARGETS: readonly PaintTarget[] = ['cabinet', 'fronts', 'role', 'boards'];

export const FRONT_ROLES: readonly BoardRole[] = ['door', 'drawerFront'];

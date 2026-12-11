// Role dílců skříně: české názvy a výchozí nastavení (materiál z knihovny, tloušťka, dekor, hrana). Vzor
// legendy výkresu uživatele (návrh kap. 3a): korpusy a záda, dveře, sokly, dolištování, police – LTD tl. 18.
import type { BoardRole, RoleSpec } from './types.ts';

export const ROLE_NAMES: Readonly<Record<BoardRole, string>> = {
  carcass: 'korpus',
  back: 'záda',
  door: 'dvířka',
  plinth: 'sokl',
  filler: 'dolištování',
  shelfFixed: 'police fixní',
  shelfAdjustable: 'police nastavitelná',
  cover: 'zaklopení',
};

/** Klíč materiálu v knihovně (material.library) pro výchozí roli. */
export const ROLE_MATERIAL_KEYS: Readonly<Record<BoardRole, string>> = {
  carcass: 'ltd-white',
  back: 'ltd-white',
  door: 'ltd-oak',
  plinth: 'ltd-white',
  filler: 'ltd-white',
  shelfFixed: 'ltd-white',
  shelfAdjustable: 'ltd-white',
  cover: 'ltd-white',
};

const WHITE = { thickness: 18, decor: 'bílá', edge: 'ABS 1 mm bílá' } as const;

/** Výchozí nastavení rolí bez materiálu (id doplní příkaz po načtení materiálu z knihovny). */
export const ROLE_DEFAULTS: Readonly<Record<BoardRole, Omit<RoleSpec, 'materialId'>>> = {
  carcass: WHITE,
  back: WHITE,
  door: { thickness: 18, decor: 'dub', edge: 'ABS 2 mm dub' },
  plinth: WHITE,
  filler: WHITE,
  shelfFixed: WHITE,
  shelfAdjustable: WHITE,
  cover: WHITE,
};

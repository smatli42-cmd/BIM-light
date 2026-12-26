// Role dílců skříně: české názvy a výchozí nastavení (materiál z knihovny, tloušťka, dekor, hrana). Vzor
// legendy výkresu uživatele (návrh kap. 3a): korpusy a záda, dveře, sokly, dolištování, police – LTD tl. 18.
import type { BoardRole, DoorHinge, RoleSpec } from './types.ts';

export const ROLE_NAMES: Readonly<Record<BoardRole, string>> = {
  carcass: 'korpus',
  back: 'záda',
  door: 'dvířka',
  plinth: 'sokl',
  filler: 'dolištování',
  shelfFixed: 'police pevná',
  shelfAdjustable: 'police nastavitelná',
  cover: 'zaklopení',
  drawerFront: 'čelo zásuvky',
  drawerBox: 'korpus zásuvky',
  panel: 'obkladová deska',
  mirror: 'zrcadlo',
  glass: 'sklo',
  tableTop: 'deska stolu',
  base: 'podnož',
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
  drawerFront: 'ltd-oak',
  drawerBox: 'ltd-white',
  panel: 'ltd-oak',
  mirror: 'mirror',
  glass: 'glass',
  tableTop: 'ltd-oak',
  base: 'steel',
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
  drawerFront: { thickness: 18, decor: 'dub', edge: 'ABS 2 mm dub' },
  drawerBox: { thickness: 16, decor: 'bílá', edge: 'ABS 0,5 mm bílá' },
  panel: { thickness: 18, decor: 'dub', edge: 'ABS 2 mm dub' },
  mirror: { thickness: 4, decor: 'zrcadlo stříbrné', edge: 'broušená hrana' },
  glass: { thickness: 8, decor: 'čiré kalené', edge: 'leštěná hrana' },
  // Stůl (A4, Rozhodl Code): deska LTD dub 25 s hranou ABS 2 mm, podnož ocel práškově lakovaná (patka tl. 10).
  tableTop: { thickness: 25, decor: 'dub', edge: 'ABS 2 mm dub' },
  base: { thickness: 10, decor: 'práškový lak černý mat', edge: '' },
};

/** Tloušťka role; skříň uložená před přidáním role vezme výchozí (vývojová fáze bez migrace). */
export const roleThickness = (roles: Partial<Record<BoardRole, RoleSpec>>, r: BoardRole): number =>
  roles[r]?.thickness ?? ROLE_DEFAULTS[r].thickness;

/** Pohyblivé čelo (dvířka, čelo zásuvky): v půdorysu zvlášť od korpusu, střecha ho ořízne celým tvarem. */
export const isFront = (b: { readonly role: BoardRole }) => b.role === 'door' || b.role === 'drawerFront';

/**
 * Strana pantu dvířek – jediné místo pro půdorys, pohled, řez i editor (připomínka uživatele 2026-12-11):
 * lokální x skříně roste doprava, jak to vidí člověk stojící před čelem, takže „vpravo“ = hrana x + délka.
 * Vrací lokální x hrany s panty a x protější hrany (úchytka). Výklop a sklopná dvířka (flapOf) mají závěs na
 * vodorovné hraně a volající je řeší dřív.
 */
export function hingeEdges(b: { readonly hinge?: DoorHinge; readonly x: number; readonly length: number }) {
  const left = b.hinge !== 'right';
  const [x0, x1] = [b.x, b.x + b.length];
  return { hinge: left ? x0 : x1, handle: left ? x1 : x0, left };
}

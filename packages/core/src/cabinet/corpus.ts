// Pomůcka „korpus“ (návrh N1): z rozměrů š × v × h, soklu, počtu polic a dvířek vygeneruje dílce. Konstrukce
// (Rozhodl Code 2, běžná vestavěná skříň): boky na celou výšku až na podlahu, dno nad soklem a strop mezi boky,
// záda vložená mezi boky za dno a strop, sokl mezi boky pod dnem, police mezi boky stejně rozložené (20 mm za
// čelem korpusu), dvířka na korpusu přes boky (spára 3 mm mezi křídly), výška dvířek od soklu po strop.
import { buildBoards, spacesFromCorpus } from './spaces.ts';
import type { Board, BoardRole, CorpusParams, RoleSpec } from './types.ts';

/** Spára mezi dvěma křídly dvířek (mm). */
export const DOOR_GAP = 3;
/** Odsazení polic od čela korpusu (mm). */
export const SHELF_SETBACK = 20;

export type Thick = (role: BoardRole) => number;

export interface Ctx {
  readonly p: CorpusParams;
  readonly t: Thick;
  /** Čelo korpusu (za dvířky) a zadní líc. */
  readonly y0: number;
  readonly D: number;
}

/** Boky, dno, strop a záda (klíče gen pevné). */
export function carcass({ p, t, y0, D }: Ctx): Omit<Board, 'id'>[] {
  const s = t('carcass');
  const inner = p.width - 2 * s;
  const deep = D - y0;
  const backT = t('back');
  const flat = (name: string, z: number): Omit<Board, 'id'> => ({
    role: 'carcass',
    name,
    gen: name === 'dno' ? 'bottom' : 'top',
    orientation: 'flat',
    x: s,
    y: y0,
    z,
    length: inner,
    width: deep - backT,
    thickness: s,
  });
  const side = (name: string, x: number): Omit<Board, 'id'> => ({
    role: 'carcass',
    name,
    gen: name === 'bok levý' ? 'side-l' : 'side-r',
    orientation: 'side',
    x,
    y: y0,
    z: 0,
    length: deep,
    width: p.height,
    thickness: s,
  });
  return [
    side('bok levý', 0),
    side('bok pravý', p.width - s),
    flat('dno', p.plinth),
    flat('strop', p.height - s),
    {
      role: 'back',
      name: 'záda',
      gen: 'back',
      orientation: 'front',
      x: s,
      y: D - backT,
      z: p.plinth,
      length: inner,
      width: p.height - p.plinth,
      thickness: backT,
    },
  ];
}

/**
 * Sokl (připomínka uživatele – sokl 6): zapuštěný = mezi boky v rovině za čely; předsazený = líc v rovině
 * líce čel (bez čel o tloušťku soklu před korpusem), přes celou šířku skříně – zakryje spodek boků.
 */
export function plinth({ p, t, y0 }: Ctx): Omit<Board, 'id'>[] {
  if (p.plinth <= 0) return [];
  const s = t('carcass');
  const tp = t('plinth');
  if (p.plinthStyle === 'flush')
    return [
      {
        role: 'plinth',
        name: 'sokl předsazený',
        gen: 'plinth',
        orientation: 'front',
        ...{ x: 0, y: y0 >= tp ? 0 : y0 - tp, z: 0, length: p.width, width: p.plinth, thickness: tp },
      },
    ];
  return [
    {
      role: 'plinth',
      name: 'sokl',
      gen: 'plinth',
      orientation: 'front',
      x: s,
      y: y0,
      z: 0,
      length: p.width - 2 * s,
      width: p.plinth,
      thickness: t('plinth'),
    },
  ];
}

/** Dílce korpusu podle parametrů a tlouštěk rolí; id d1, d2… v pořadí (přihrádka jedna, podle korpusu). */
export function corpusBoards(p: CorpusParams, roles: Readonly<Record<BoardRole, RoleSpec>>): Board[] {
  return buildBoards(p, spacesFromCorpus(p), roles, []);
}

/** Chyba parametrů korpusu (rozměry, které by daly záporné dílce); null = v pořádku. */
export function corpusProblem(p: CorpusParams, roles: Readonly<Record<BoardRole, RoleSpec>>): string | null {
  const s = roles.carcass.thickness;
  if (p.width <= 2 * s) return `Šířka ${p.width} mm je menší než dva boky (${2 * s} mm)`;
  const y0 = p.doors ? roles.door.thickness : 0;
  if (p.depth <= y0 + roles.back.thickness) return `Hloubka ${p.depth} mm nestačí na dvířka a záda`;
  if (p.height <= p.plinth + 2 * s) return `Výška ${p.height} mm nestačí na sokl, dno a strop`;
  const clear = p.height - p.plinth - 2 * s;
  if (p.shelves * roles.shelfAdjustable.thickness >= clear) return `${p.shelves} polic se do výšky nevejde`;
  return null;
}

// Pomůcka „korpus“ (návrh N1): z rozměrů š × v × h, soklu, počtu polic a dvířek vygeneruje dílce. Konstrukce
// (Rozhodl Code 2, běžná vestavěná skříň): boky na celou výšku až na podlahu, dno nad soklem a strop mezi boky,
// záda vložená mezi boky za dno a strop, sokl mezi boky pod dnem, police mezi boky stejně rozložené (20 mm za
// čelem korpusu), dvířka na korpusu přes boky (spára 3 mm mezi křídly), výška dvířek od soklu po strop.
import type { Board, BoardRole, CorpusParams, RoleSpec } from './types.ts';

/** Spára mezi dvěma křídly dvířek (mm). */
export const DOOR_GAP = 3;
/** Odsazení polic od čela korpusu (mm). */
export const SHELF_SETBACK = 20;

type Thick = (role: BoardRole) => number;

interface Ctx {
  readonly p: CorpusParams;
  readonly t: Thick;
  /** Čelo korpusu (za dvířky) a zadní líc. */
  readonly y0: number;
  readonly D: number;
}

function carcass({ p, t, y0, D }: Ctx): Omit<Board, 'id'>[] {
  const s = t('carcass');
  const inner = p.width - 2 * s;
  const deep = D - y0;
  const backT = t('back');
  const flat = (name: string, z: number): Omit<Board, 'id'> => ({
    role: 'carcass',
    name,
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

function plinth({ p, t, y0 }: Ctx): Omit<Board, 'id'>[] {
  if (p.plinth <= 0) return [];
  const s = t('carcass');
  return [
    {
      role: 'plinth',
      name: 'sokl',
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

function shelves({ p, t, y0, D }: Ctx): Omit<Board, 'id'>[] {
  const s = t('carcass');
  const st = t('shelfAdjustable');
  const bottom = p.plinth + s;
  const clear = p.height - s - bottom;
  const gap = (clear - p.shelves * st) / (p.shelves + 1);
  if (gap <= 0) return [];
  return Array.from({ length: p.shelves }, (_, i) => ({
    role: 'shelfAdjustable' as const,
    name: `police ${i + 1}`,
    orientation: 'flat' as const,
    x: s,
    y: y0 + SHELF_SETBACK,
    z: bottom + gap * (i + 1) + st * i,
    length: p.width - 2 * s,
    width: D - t('back') - y0 - SHELF_SETBACK,
    thickness: st,
  }));
}

function doors({ p, t }: Ctx): Omit<Board, 'id'>[] {
  if (!p.doors) return [];
  const td = t('door');
  const h = p.height - p.plinth;
  const leaf = (name: string, x: number, w: number, hinge: 'left' | 'right'): Omit<Board, 'id'> => ({
    role: 'door',
    name,
    orientation: 'front',
    x,
    y: 0,
    z: p.plinth,
    length: w,
    width: h,
    thickness: td,
    hinge,
  });
  if (p.doors === 1) return [leaf('dvířka', 0, p.width, p.hinge ?? 'left')];
  const w = (p.width - DOOR_GAP) / 2;
  return [leaf('dvířka levá', 0, w, 'left'), leaf('dvířka pravá', w + DOOR_GAP, w, 'right')];
}

/** Dílce korpusu podle parametrů a tlouštěk rolí; id d1, d2… v pořadí. */
export function corpusBoards(p: CorpusParams, roles: Readonly<Record<BoardRole, RoleSpec>>): Board[] {
  const t: Thick = (r) => roles[r].thickness;
  const y0 = p.doors ? t('door') : 0;
  const ctx: Ctx = { p, t, y0, D: p.depth };
  const all = [...carcass(ctx), ...plinth(ctx), ...shelves(ctx), ...doors(ctx)];
  return all.map((b, i) => ({ id: `d${i + 1}`, ...b }));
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

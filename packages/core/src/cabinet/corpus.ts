// Pomůcka „korpus“ (návrh N1): z rozměrů š × v × h, soklu, počtu polic a dvířek vygeneruje dílce. Konstrukce
// (Rozhodl Code 2, běžná vestavěná skříň): boky na celou výšku až na podlahu, dno nad soklem a strop mezi boky,
// záda vložená mezi boky za dno a strop, sokl mezi boky pod dnem, police mezi boky stejně rozložené (20 mm za
// čelem korpusu), dvířka na korpusu přes boky (spára 3 mm mezi křídly), výška dvířek od soklu po strop.
import { isLegs, legsOf } from './legs.ts';
import type { SlideMeasures } from './sliding-measures.ts';
import { buildBoards, spacesFromCorpus } from './spaces.ts';
import type { Board, BoardRole, CorpusParams, RoleSpec } from './types.ts';

/** Spára mezi dvěma křídly dvířek (mm). */
export const DOOR_GAP = 3;
/** Odsazení polic od čela korpusu (mm). */
export const SHELF_SETBACK = 20;
/** Šířka nosné lišty místo stropu (skříňka pod dřez). */
export const TOP_RAIL = 100;

export type Thick = (role: BoardRole) => number;

export interface Ctx {
  readonly p: CorpusParams;
  readonly t: Thick;
  /** Čelo korpusu (za dvířky) a zadní líc. */
  readonly y0: number;
  readonly D: number;
  /** Líc předsazeného soklu (plinthFace); jen u předsazeného soklu. */
  readonly plinthY?: number;
  /** Líc stropu, když před ním jede pojezd posuvných dveří (sliding-measures.ts); chybí = líc korpusu. */
  readonly topY?: number;
}

/** Předsazený sokl zasahuje do boků (líc korpusu) – boky pak stojí na soklu. */
const onPlinth = ({ p, t, y0, plinthY }: Ctx) =>
  isLegs(p) ||
  (p.plinthStyle === 'flush' && p.plinth > 0 && plinthY !== undefined && plinthY + t('plinth') > y0 + 0.01);

/**
 * Líc předsazeného soklu (Rozhodl Code, STAV-nabytek 83): podle čel nad soklem – naložené nebo polonaložené
 * čelo → líc čela (nejvíc předsazeného), jinak (vložená, bez čel) líc korpusu.
 */
export function plinthFace(ctx: Ctx, fronts: readonly Omit<Board, 'id'>[]): number {
  const low = ctx.p.plinth + ctx.t('carcass') + 1;
  const ys = fronts
    .filter((b) => (b.role === 'door' || b.role === 'drawerFront') && b.z <= low && b.overlay !== 'inset')
    .map((b) => b.y);
  return ys.length ? Math.min(...ys) : ctx.y0;
}

/**
 * Líc soklové lišty na nožkách: líc čel nad soklem (vložená nebo žádná čela = líc korpusu), u posuvných dveří
 * před korpusem líc předního křídla (RN-89), + zapuštění.
 */
export const legsFace = (
  ctx: Ctx,
  fronts: readonly Omit<Board, 'id'>[],
  wings: readonly Omit<Board, 'id'>[],
): number => Math.min(plinthFace(ctx, fronts), ...wings.map((b) => b.y)) + legsOf(ctx.p).setback;

/**
 * Kontext s lícem soklu. Předsazený: líc podle čel nad soklem (STAV-nabytek 83), boky pak případně stojí na soklu.
 * Na nožkách: lišta za lícem čel o zapuštění (navrh-nozky S2), líc čel = plinthFace; stejně ustoupený sokl se zadaným
 * odsazením (maketa-menu-nabytku, Sokl a nohy › Ustoupení).
 */
export function withPlinthFace(
  base: Ctx,
  front: readonly Omit<Board, 'id'>[],
  wings: readonly Omit<Board, 'id'>[] = [],
  slide?: SlideMeasures | null,
): Ctx {
  const { p } = base;
  if (p.plinthStyle === 'flush') return { ...base, plinthY: plinthFace(base, front) };
  if (p.plinthStyle === 'legs' || p.legs?.setback !== undefined)
    return { ...base, plinthY: Math.max(legsFace(base, front, wings), slide?.plinthFace ?? 0) };
  return slide ? { ...base, plinthY: slide.plinthFace } : base;
}

/** Strop, nebo dvě nosné lišty místo něj (skříňka pod dřez; lišta vzadu u zad). */
function topBoards(p: CorpusParams, top: Omit<Board, 'id'>): Omit<Board, 'id'>[] {
  if (p.top !== 'rails') return [top];
  const back = { ...top, name: 'nosná lišta zadní', gen: 'top-rail-b', width: TOP_RAIL };
  return [
    { ...top, name: 'nosná lišta přední', gen: 'top-rail-f', width: TOP_RAIL },
    { ...back, y: top.y + top.width - TOP_RAIL },
  ];
}

/** Boky, dno, strop a záda (klíče gen pevné). */
export function carcass(ctx: Ctx): Omit<Board, 'id'>[] {
  const { p, t, y0, D } = ctx;
  const s = t('carcass');
  const z0 = onPlinth(ctx) ? p.plinth : 0;
  const inner = p.width - 2 * s;
  const deep = D - y0;
  const backT = t('back');
  const flat = (name: string, z: number, y = y0): Omit<Board, 'id'> => ({
    role: 'carcass',
    name,
    gen: name === 'dno' ? 'bottom' : 'top',
    orientation: 'flat',
    x: s,
    y,
    z,
    length: inner,
    width: D - y - backT - (name === 'dno' ? (p.backGap ?? 0) : 0),
    thickness: s,
  });
  const side = (name: string, x: number): Omit<Board, 'id'> => ({
    role: 'carcass',
    name,
    gen: name === 'bok levý' ? 'side-l' : 'side-r',
    orientation: 'side',
    x,
    y: y0,
    z: z0,
    length: deep,
    width: p.height - z0,
    thickness: s,
  });
  return [
    side('bok levý', 0),
    side('bok pravý', p.width - s),
    flat('dno', p.plinth),
    ...topBoards(p, flat('strop', p.height - s, ctx.topY)),
    // Korpus bez zad (E4a): tloušťka zad 0 = dno a strop do plné hloubky, záda nevzniknou.
    ...(backT > 0 ? [back(ctx)] : []),
  ];
}

function back({ p, t, D }: Ctx): Omit<Board, 'id'> {
  const s = t('carcass');
  const backT = t('back');
  return {
    role: 'back',
    name: 'záda',
    gen: 'back',
    orientation: 'front',
    x: s,
    y: D - backT,
    z: p.plinth,
    length: p.width - 2 * s,
    width: p.height - p.plinth,
    thickness: backT,
  };
}

/**
 * Sokl (připomínka uživatele – sokl 6): zapuštěný = mezi boky v rovině za čely; předsazený = přes celou
 * šířku skříně, líc podle čel nad soklem (plinthFace – líc naložených dvířek, jinak líc korpusu).
 */
export function plinth({ p, t, y0, plinthY }: Ctx): Omit<Board, 'id'>[] {
  if (p.plinth <= 0) return [];
  const s = t('carcass');
  const tp = t('plinth');
  // Na nožkách (navrh-nozky S2, S3): soklová lišta přes celou šířku, líc 50 mm za lícem čel (plinthY).
  if (p.plinthStyle === 'legs')
    return [
      {
        role: 'plinth',
        name: 'soklová lišta',
        gen: 'plinth',
        orientation: 'front',
        ...{ x: 0, y: plinthY ?? y0, z: 0, length: p.width, width: p.plinth, thickness: legsOf(p).thickness },
      },
    ];
  if (p.plinthStyle === 'flush')
    return [
      {
        role: 'plinth',
        name: 'sokl předsazený',
        gen: 'plinth',
        orientation: 'front',
        ...{ x: 0, y: plinthY ?? y0, z: 0, length: p.width, width: p.plinth, thickness: tp },
      },
    ];
  return [
    {
      role: 'plinth',
      name: 'sokl',
      gen: 'plinth',
      orientation: 'front',
      x: s,
      y: Math.max(y0, plinthY ?? y0),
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

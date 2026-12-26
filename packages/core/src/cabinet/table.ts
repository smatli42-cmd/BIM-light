// Stůl na míru (atyp A4, navrh-atyp-nabytek-2 kap. 5 A4, STAV-nabytek-atyp A4 Rozhodl Code): atyp druhu
// „stůl“ s vlastním generátorem místo korpusu. Deska = vodorovný dílec role deska stolu (kulatá s obrysem
// kruhu), podnož = profilové dílce z knihovny profilů (A3b) – rám (4 nohy + 4 luby na tupo), 4 nohy, nebo
// centrální noha s patkou z plechu. Vygenerované dílce nesou klíč `table:…`; ručně upravený (zamčený) dílec
// přestavba nechá, jak je (základ 16). Lokální soustava jako u skříně: x šířka, y hloubka od čela, z nahoru.
import type { Vec3 } from '../covering/frame.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { profileSize } from '../profile/profile.ts';
import type { Contour } from '../profile/types.ts';
import { customBaseProblem } from './custom-base.ts';
import type { CabinetProfilePart } from './profile-part.ts';
import { roleThickness } from './roles.ts';
import { insideFactor } from './table-outline.ts';
import type { Board, Cabinet } from './types.ts';

export const TABLE_SHAPES = ['rect', 'round'] as const;
export type TableShape = (typeof TABLE_SHAPES)[number];
export const TABLE_BASES = ['frame', 'legs', 'pedestal', 'custom'] as const;
export type TableBase = (typeof TABLE_BASES)[number];
export const TABLE_BASE_NAMES: Readonly<Record<TableBase, string>> = {
  frame: 'rám z profilu (4 nohy a luby)',
  legs: '4 nohy',
  pedestal: 'centrální noha s patkou',
  custom: 'vlastní podnož',
};

export interface TableParams {
  readonly shape: TableShape;
  readonly base: TableBase;
  /** Šířka desky (kulatý stůl: průměr). */
  readonly width: number;
  /** Hloubka desky (kulatý stůl: průměr – rovná se šířce). */
  readonly depth: number;
  /** Horní líc desky nad spodkem stolu (podlahou). */
  readonly height: number;
  /** Profil nohou, lubů a sloupu z knihovny projektu; vlastní podnož ho nemá. */
  readonly profileId?: Id;
  /** Vlastní podnož (`base` custom): typ předmětu ze šablony podnože stolu (custom-base.ts). */
  readonly baseTypeId?: Id;
  /** Počet stejných vlastních podnoží; chybí = 1. */
  readonly baseCount?: 1 | 2;
  /** Odsazení vnějšího líce nohou od hrany desky (mm); chybí = 50. */
  readonly inset?: number;
  /** Průměr patky centrální nohy (mm); chybí = podle desky. */
  readonly foot?: number;
}

export const TABLE_INSET = 50;
export const TABLE_GEN = 'table:';
export const TABLE_TOP = 'table:top';
export const isTableGen = (gen?: string): boolean => !!gen?.startsWith(TABLE_GEN);
export const isTable = (c: Pick<Cabinet, 'kind' | 'table'>): boolean => c.kind === 'table' && !!c.table;
/** Deska stolu (dílec `table:top`). */
export const tableTop = (c: Pick<Cabinet, 'boards'>): Board | undefined =>
  c.boards.find((b) => b.gen === TABLE_TOP);

/** Průměr patky: zadaný, jinak 55 % menšího rozměru desky po 10 mm v mezích 400–800. */
export const footOf = (p: TableParams): number =>
  p.foot ?? Math.min(800, Math.max(400, Math.round((0.55 * Math.min(p.width, p.depth)) / 10) * 10));

/** Kruh vepsaný do obdélníku `d` × `d` (obrys dílce od rohu, dva půlkruhy proti směru hodin). */
export const circleContour = (d: number): Contour => ({
  points: [
    { x: 0, y: d / 2 },
    { x: d, y: d / 2 },
  ],
  bulges: [1, 1],
});

type GenBoard = Omit<Board, 'id'>;
type GenPart = Omit<CabinetProfilePart, 'id'>;
export interface TableShapes {
  readonly boards: readonly GenBoard[];
  readonly parts: readonly GenPart[];
}

type Roles = Cabinet['roles'];
/** Stůl s obrysem desky (zaoblená, oválná, vlastní tvar); kruh a obdélník obrys nemají. */
export type ShapedTable = TableParams & { readonly outline?: Contour | undefined };
/** Stůl s podnoží z profilu knihovny. */
type ProfileTable = ShapedTable & { readonly profileId: Id };

function topBoard(p: TableParams, roles: Roles, outline?: Contour): GenBoard {
  const t = roleThickness(roles, 'tableTop');
  return {
    gen: TABLE_TOP,
    role: 'tableTop',
    name: 'deska stolu',
    orientation: 'flat',
    ...{ x: 0, y: 0, z: p.height - t, length: p.width, width: p.depth, thickness: t },
    ...(p.shape === 'round' ? { outline: circleContour(p.width) } : outline && { outline }),
  };
}

const part = (gen: string, name: string, path: Vec3[], profileId: Id, roll = 0): GenPart => ({
  gen,
  name,
  role: 'base',
  profileId,
  path,
  ...(roll && { roll }),
});

/**
 * Osy nohou (x, y): u obdélníku odsazené od rohů, u kulaté desky v rozích vepsaného čtverce; u zaoblené a oválné
 * desky přisunuté ke středu, aby noha nečněla ven (table-outline.ts).
 */
function legAxes(p: ShapedTable, pw: number, ph: number): { xs: [number, number]; ys: [number, number] } {
  const inset = p.inset ?? TABLE_INSET;
  if (p.shape === 'round') {
    const r = p.width / 2;
    const a = Math.max(0, (r - inset) / Math.SQRT2 - Math.max(pw, ph) / 2);
    return { xs: [r - a, r + a], ys: [r - a, r + a] };
  }
  const half = { x: p.width / 2 - inset, y: p.depth / 2 - inset };
  const s = insideFactor(p.outline, p.width, p.depth, half, inset);
  const [dx, dy] = [half.x * (1 - s), half.y * (1 - s)];
  return {
    xs: [inset + pw / 2 + dx, p.width - inset - pw / 2 - dx],
    ys: [inset + ph / 2 + dy, p.depth - inset - ph / 2 - dy],
  };
}

/** Čtyři nohy; u rámu k nim luby (railParts). */
function legParts(p: ProfileTable, pw: number, ph: number, under: number): GenPart[] {
  const { xs, ys } = legAxes(p, pw, ph);
  const corner = (k: string, x: number, y: number) =>
    part(
      `table:leg:${k}`,
      'noha',
      [
        { x, y, z: 0 },
        { x, y, z: under },
      ],
      p.profileId,
    );
  const legs = [
    corner('fl', xs[0], ys[0]),
    corner('fr', xs[1], ys[0]),
    corner('bl', xs[0], ys[1]),
    corner('br', xs[1], ys[1]),
  ];
  return p.base === 'frame' ? [...legs, ...railParts(p, pw, ph, under)] : legs;
}

/** Luby rámu pod deskou (delší stranou profilu na výšku, na tupo mezi nohy). */
function railParts(p: ProfileTable, pw: number, ph: number, under: number): GenPart[] {
  const { xs, ys } = legAxes(p, pw, ph);
  const roll = pw > ph ? 90 : 0;
  const z = under - Math.max(pw, ph) / 2;
  const along = (k: string, y: number) =>
    part(
      `table:rail:${k}`,
      'lub podélný',
      [
        { x: xs[0] + pw / 2, y, z },
        { x: xs[1] - pw / 2, y, z },
      ],
      p.profileId,
      roll,
    );
  const across = (k: string, x: number) =>
    part(
      `table:rail:${k}`,
      'lub příčný',
      [
        { x, y: ys[0] + ph / 2, z },
        { x, y: ys[1] - ph / 2, z },
      ],
      p.profileId,
      roll,
    );
  return [along('front', ys[0]), along('back', ys[1]), across('left', xs[0]), across('right', xs[1])];
}

function pedestal(p: ProfileTable, roles: Roles, under: number): TableShapes {
  const f = footOf(p);
  const t = roleThickness(roles, 'base');
  const [cx, cy] = [p.width / 2, p.depth / 2];
  const foot: GenBoard = {
    gen: 'table:foot',
    role: 'base',
    name: 'patka',
    orientation: 'flat',
    ...{ x: cx - f / 2, y: cy - f / 2, z: 0, length: f, width: f, thickness: t },
    outline: circleContour(f),
  };
  const path = [
    { x: cx, y: cy, z: t },
    { x: cx, y: cy, z: under },
  ];
  return { boards: [foot], parts: [part('table:column', 'sloup', path, p.profileId)] };
}

/** Vygenerované dílce stolu: deska a podnož (bez id; prázdná podnož, když profil v projektu není). */
export function tableShapes(model: Model, roles: Roles, t: ShapedTable): TableShapes {
  const top = topBoard(t, roles, t.outline);
  const under = top.z;
  const prof = t.base !== 'custom' && t.profileId ? model.profiles[t.profileId] : undefined;
  if (!prof) return { boards: [top], parts: [] };
  const p: ProfileTable = { ...t, profileId: prof.id };
  if (p.base === 'pedestal') {
    const s = pedestal(p, roles, under);
    return { boards: [top, ...s.boards], parts: s.parts };
  }
  const { width: pw, height: ph } = profileSize(prof);
  return { boards: [top], parts: legParts(p, pw, ph, under) };
}

/** Proč stůl nejde postavit (hláška příkazu); null = v pořádku. */
export function tableProblem(model: Model, roles: Roles, p: ShapedTable): string | null {
  const t = roleThickness(roles, 'tableTop');
  if (p.width < 300 || p.depth < 300) return 'Deska stolu musí mít aspoň 300 × 300 mm';
  if (p.height < t + 200) return `Výška stolu musí být aspoň ${t + 200} mm (deska ${t} mm a podnož)`;
  if (p.base === 'custom') return customBaseProblem(model, roles, p);
  const prof = p.profileId ? model.profiles[p.profileId] : undefined;
  if (!prof) return `Profil ${p.profileId} v projektu není`;
  const { width: pw, height: ph } = profileSize(prof);
  if (p.base === 'pedestal') {
    const f = footOf(p);
    return f > Math.min(p.width, p.depth) ? `Patka ø ${f} je větší než deska` : null;
  }
  const { xs, ys } = legAxes(p, pw, ph);
  if (xs[1] - xs[0] < pw + 20 || ys[1] - ys[0] < ph + 20)
    return 'Nohy se pod desku nevejdou – zmenši odsazení nohou nebo profil';
  return null;
}

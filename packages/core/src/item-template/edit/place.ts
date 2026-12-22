// Nabídka „Umístit“ (PS6, maketa S1): volba zapíše vzorce do polohy a rozměru dílu v jedné ose. Stejné volby
// používá příkaz itemTemplate.placePart i dotaz itemTemplate.placements (AI), editor jen kreslí seznam.
import type { CustomTemplateDef, Formula, PartDef } from '../custom-types.ts';
import { neededSizes } from '../parts.ts';
import { half, minus, plus, sameFormula, twice } from './expr.ts';
import { farEdge, isPlain, SIZE_OF, sizeExpr, type Axis } from './size-expr.ts';

export const PLACE_MODES = [
  'start',
  'center',
  'end',
  'fill',
  'equal',
  'after',
  'stretchStart',
  'stretchTo',
] as const;
export type PlaceMode = (typeof PLACE_MODES)[number];

/** Volby, které potřebují druhý díl. */
export const NEEDS_OTHER: ReadonlySet<PlaceMode> = new Set(['after', 'stretchTo']);

/** Volby osy v pořadí nabídky (makety S1). */
export const MODES_OF: Readonly<Record<Axis, readonly PlaceMode[]>> = {
  x: ['start', 'center', 'end', 'fill', 'equal', 'after'],
  y: ['start', 'center', 'end', 'fill', 'equal', 'after'],
  z: ['start', 'stretchStart', 'stretchTo', 'after', 'center'],
};

/** Názvy voleb podle osy (makety S1). */
export const PLACE_LABELS: Readonly<Record<Axis, Readonly<Partial<Record<PlaceMode, string>>>>> = {
  x: {
    start: 'K levému kraji',
    center: 'Na střed šířky',
    end: 'K pravému kraji',
    fill: 'Přes celou šířku kusu',
    equal: 'Stejný okraj z obou stran',
    after: 'Hned za díl',
  },
  y: {
    start: 'K zadní hraně',
    center: 'Na střed hloubky',
    end: 'K přední hraně',
    fill: 'Přes celou hloubku kusu',
    equal: 'Stejný okraj z obou stran',
    after: 'Hned za díl',
  },
  z: {
    start: 'Postavit na podlahu',
    stretchStart: 'Protáhnout dolů k podlaze',
    stretchTo: 'Protáhnout nahoru až pod díl',
    after: 'Položit na díl',
    center: 'Na střed výšky kusu',
  },
};

/** Vzorce, které volba zapíše (jen změněná pole); null = u tohoto dílu nejde. */
export type PlacePatch = Partial<Pick<PartDef, 'x' | 'y' | 'z' | 'dx' | 'dy' | 'dz'>>;

const atPatch = (axis: Axis, at: Formula, size?: Formula): PlacePatch => ({
  [axis]: at,
  ...(size !== undefined && { [SIZE_OF[axis]]: size }),
});

/** Volby jen s vlastním rozměrem dílu a celkovou velikostí kusu. */
function ownPatch(axis: Axis, mode: PlaceMode, at: Formula, size: Formula, total: string): PlacePatch | null {
  if (mode === 'start') return atPatch(axis, '0');
  if (mode === 'center') return atPatch(axis, half(minus(total, size)));
  if (mode === 'end') return atPatch(axis, minus(total, size));
  if (mode === 'fill') return atPatch(axis, '0', total);
  if (mode === 'equal') return atPatch(axis, at, minus(total, twice(at)));
  if (mode === 'stretchStart') return atPatch(axis, '0', plus(at, size));
  return null;
}

/** Vzorce volby umístění dílu `partId` v ose; `otherId` = díl u voleb „za díl“ a „až pod díl“. */
export function placePatch(
  d: CustomTemplateDef,
  partId: string,
  axis: Axis,
  mode: PlaceMode,
  otherId?: string,
): PlacePatch | null {
  const p = d.parts.find((x) => x.id === partId);
  if (!p || !MODES_OF[axis].includes(mode)) return null;
  const at = p[axis];
  if (NEEDS_OTHER.has(mode)) {
    const o = d.parts.find((x) => x.id === otherId && x.id !== partId);
    if (!o) return null;
    if (mode === 'stretchTo') return isPlain(o[axis]) ? atPatch(axis, at, minus(o[axis], at)) : null;
    const edge = farEdge(o, axis);
    return edge === null ? null : atPatch(axis, edge);
  }
  if (mode === 'start') return atPatch(axis, '0');
  const size = p[SIZE_OF[axis]];
  if (size === undefined || !neededSizes(p).includes(SIZE_OF[axis])) return null;
  return ownPatch(axis, mode, at, size, sizeExpr(d, axis, partId));
}

const applied = (p: PartDef, patch: PlacePatch): boolean =>
  Object.entries(patch).every(([k, f]) => sameFormula(p[k as keyof PlacePatch], f));

/** Krok kopie dílu až k protější straně kusu („hloubka - noha“) – dvě kopie pak stojí u obou krajů. */
export function repeatStep(d: CustomTemplateDef, partId: string, axis: Axis): string {
  const size = d.parts.find((p) => p.id === partId)?.[SIZE_OF[axis]];
  const total = sizeExpr(d, axis, partId);
  return size === undefined ? total : minus(total, size);
}

export interface Placement {
  readonly mode: PlaceMode;
  readonly label: string;
  /** Vzorce volby bez druhého dílu; chybí = volba chce `others`. */
  readonly patch?: PlacePatch;
  /** Díly, ke kterým volba umí umístit, se vzorci. */
  readonly others?: readonly { readonly partId: string; readonly name: string; readonly patch: PlacePatch }[];
  /** Díl je tak umístěný právě teď. */
  readonly current: boolean;
}

function placement(d: CustomTemplateDef, p: PartDef, axis: Axis, mode: PlaceMode): Placement | null {
  const label = PLACE_LABELS[axis][mode] ?? mode;
  if (!NEEDS_OTHER.has(mode)) {
    const patch = placePatch(d, p.id, axis, mode);
    return patch && { mode, label, patch, current: applied(p, patch) };
  }
  const others = d.parts.flatMap((o) => {
    const patch = o.id === p.id ? null : placePatch(d, p.id, axis, mode, o.id);
    return patch ? [{ partId: o.id, name: o.name, patch }] : [];
  });
  if (!others.length) return null;
  return { mode, label, others, current: others.some((o) => applied(p, o.patch)) };
}

/** Volby nabídky Umístit pro díl a osu; platí jen první, která odpovídá dnešním vzorcům. */
export function placementsOf(d: CustomTemplateDef, partId: string, axis: Axis): Placement[] {
  const p = d.parts.find((x) => x.id === partId);
  if (!p) return [];
  const all = MODES_OF[axis].flatMap((m) => placement(d, p, axis, m) ?? []);
  const now = all.findIndex((x) => x.current);
  return all.map((x, i) => ({ ...x, current: i === now }));
}

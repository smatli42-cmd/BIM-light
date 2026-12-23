// Díly typu schodiště jako řádky seznamu a úprava dílu jako příkaz (docs/maketa-editor-typu-ostatni.md 2.6). Typ se
// skladbou mění díl příkazem setPart; typ bez skladby má řádky z dosavadní konstrukce a mění její pole (update).
import {
  hasAssembly,
  isLandingOnly,
  typeParts,
  type Id,
  type StairPart,
  type StairPartKind,
  type StairStructure,
  type StairType,
} from '@bim-light/core';
import { comma1 } from '../../beam-picture/index.ts';
import { partKey } from '../../stair-picture/index.ts';

/** Řádek „Podesta“ typu bez skladby: deska podesty u konstrukce, která nemá těleso. */
export const LANDING = 'podesta';

export type Command = readonly [name: string, params: Record<string, unknown>];

export interface PartRow {
  readonly id: string;
  readonly k: string;
  readonly name: string;
  readonly kind: StairPartKind | 'landing';
  readonly part: StairPart | null;
  readonly materialId: Id | null;
  /** Tloušťka (u prutu průměr). */
  readonly thickness: number;
  /** Pole tloušťky ve skladbě; null = pevná (jen ke čtení). */
  readonly field: 'thickness' | 'width' | 'diameter' | null;
}

const FIELD = {
  body: 'thickness',
  stringer: 'width',
  tread: 'thickness',
  riser: 'thickness',
  member: 'diameter',
};

const thicknessOf = (p: StairPart): number =>
  p.kind === 'stringer' ? p.width : p.kind === 'member' ? p.diameter : p.thickness;

export function partRows(t: StairType): PartRow[] {
  const plain = !hasAssembly(t);
  const rows = typeParts(t).map((part, i): PartRow => {
    const fixed = plain && part.kind === 'riser';
    return {
      ...{ id: part.id, k: partKey(i), name: part.name, part },
      kind: isLandingOnly(part) ? 'landing' : part.kind,
      ...{ materialId: part.materialId, thickness: thicknessOf(part) },
      field: fixed ? null : (FIELD[part.kind] as PartRow['field']),
    };
  });
  if (!plain || t.structure === 'slab') return rows;
  const landing: PartRow = {
    ...{ id: LANDING, k: 'land', name: 'Podesta', kind: 'landing', part: null },
    ...{ materialId: t.materialId, thickness: t.slabThickness, field: 'thickness' },
  };
  return [...rows, landing];
}

type Patch = Readonly<Record<string, unknown>>;

/** Pole dosavadní konstrukce za polem dílu; null = pole má jen typ se skladbou. */
function plainPatch(t: StairType, kind: PartRow['kind'], field: string, v: unknown): Patch | null {
  const maps: Record<string, Record<string, () => Patch>> = {
    body: {
      thickness: () => ({ slabThickness: v }),
      materialId: () => ({ materialId: v }),
    },
    landing: {
      form: () => ({ landing: v }),
      thickness: () => ({ slabThickness: v }),
      materialId: () => ({ materialId: v }),
    },
    stringer: {
      width: () => ({ stringers: { width: v } }),
      depth: () => ({ stringers: { depth: v } }),
      offset: () => ({ stringers: { inset: v } }),
      materialId: () => ({ stringers: { materialId: v } }),
      ...(t.structure === 'carriage'
        ? {
            shape: () => ({ stringers: { shape: v } }),
            count: () => ({ stringers: { layout: Number(v) === 1 ? 'center' : 'sides' } }),
          }
        : {}),
    },
    tread: {
      thickness: () => ({ treads: { thickness: v } }),
      nosing: () => ({ treads: { nosing: v } }),
      materialId: () => ({ treads: { materialId: v } }),
    },
    riser: { materialId: () => ({ treads: { materialId: v } }) },
  };
  return maps[kind]?.[field]?.() ?? null;
}

/** Příkaz, který u dílu nastaví pole; null = typ bez skladby takové pole nemá. */
export function setField(t: StairType, row: PartRow, field: string, v: unknown): Command | null {
  if (hasAssembly(t)) return ['stairType.setPart', { typeId: t.id, part: row.id, [field]: v }];
  if (row.kind === 'stringer' && field === 'position') {
    const structure: StairStructure = v === 'side' ? 'stringers' : 'carriage';
    return ['stairType.setStructure', { typeId: t.id, structure }];
  }
  const patch = plainPatch(t, row.kind, field, v);
  return patch && ['stairType.update', { typeId: t.id, ...patch }];
}

export const canSet = (t: StairType, row: PartRow, field: string): boolean => !!setField(t, row, field, null);

/** Smazání dílu; null = nejde (důvod v `whyKept`). */
export function removePart(t: StairType, rows: readonly PartRow[], row: PartRow): Command | null {
  if (hasAssembly(t))
    return rows.length > 1 ? ['stairType.setPart', { typeId: t.id, part: row.id, delete: true }] : null;
  return row.kind === 'riser' ? ['stairType.update', { typeId: t.id, treads: { open: true } }] : null;
}
export const whyKept = (t: StairType): string =>
  hasAssembly(t)
    ? 'Skladba musí mít aspoň jeden díl'
    : 'Typ bez skladby: nejdřív ho rozlož na díly, nebo změň nosnou konstrukci';

/** Přidání dílu: typ bez skladby se přitom rozloží na díly; podstupnice se u něj jen zapne. */
export function addPart(t: StairType, kind: StairPartKind, id: string): Command {
  if (hasAssembly(t)) return ['stairType.setPart', { typeId: t.id, part: id, kind }];
  if (kind === 'riser' && t.structure !== 'slab')
    return ['stairType.update', { typeId: t.id, treads: { open: false } }];
  return ['stairType.splitParts', { typeId: t.id, add: kind }];
}

/** Nosná konstrukce, kterou typ má; '' = vřetenové (nese ho vřeteno). */
export function structureOf(t: StairType): StairStructure | '' {
  const parts = typeParts(t);
  return parts.some((p) => p.kind === 'member') && !parts.some((p) => p.kind === 'body' && !isLandingOnly(p))
    ? ''
    : t.structure;
}

export const partSize = (p: StairPart): string =>
  p.kind === 'stringer' ? `${comma1(p.width)} × ${comma1(p.depth)}` : comma1(thicknessOf(p));

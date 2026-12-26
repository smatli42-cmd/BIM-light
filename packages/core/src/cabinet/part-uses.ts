// Kde se typy vlastních dílů používají (STAV-tvary-3d D 7): úchytky čel, podnože, podpěry polic a čalounění skříní, stolů
// i typů v knihovně. Podle toho jdou smazat a přepočítat.
import type { Id } from '../ids/index.ts';
import { PART_MOUNT_NAMES, type PartMount } from '../item-template/furniture-part.ts';
import type { Model } from '../model/types.ts';
import type { FittingKind } from './fittings.ts';
import { handleTypeIds } from './handle-type.ts';
import type { CabinetBody } from './types.ts';

export interface PartUse {
  /** Skříň nebo stůl v projektu; typ skříně v knihovně. */
  readonly ownerId: Id;
  readonly inLibrary: boolean;
  readonly name: string;
  readonly mount: PartMount;
}

const MOUNT_OF: Partial<Record<FittingKind, PartMount>> = {
  bracket: 'shelfSupport',
  upholstery: 'upholstery',
  foot: 'leg',
  base: 'tableBase',
};

/** Typy podnože a nohou stolu (i nohy zamčené ruční úpravou). */
const tableTypes = ({ table: t, profileParts }: CabinetBody, mount: PartMount) =>
  mount === 'tableBase'
    ? [t?.baseTypeId]
    : mount === 'leg'
      ? [t?.legTypeId, ...(t?.bars ?? []).map((b) => b.typeId), ...(profileParts ?? []).map((p) => p.typeId)]
      : [];

const uses = (c: CabinetBody, ids: ReadonlySet<Id>): PartMount[] => [
  ...([...handleTypeIds(c.spaces), ...handleTypeIds(c.fronts)].some((id) => ids.has(id))
    ? (['front'] as const)
    : []),
  ...(['tableBase', 'shelfSupport', 'upholstery', 'leg'] as const).filter(
    (mount) =>
      c.fittings?.some((f) => f.typeId && ids.has(f.typeId) && MOUNT_OF[f.kind] === mount) ||
      tableTypes(c, mount).some((id) => !!id && ids.has(id)),
  ),
];

export function partUses(m: Model, typeIds: Iterable<Id>): PartUse[] {
  const ids = new Set(typeIds);
  if (!ids.size) return [];
  const cabinets = Object.values(m.cabinets ?? {}).flatMap((c) =>
    uses(c, ids).map((mount) => ({
      ownerId: c.id,
      inLibrary: false,
      name: [c.mark, c.name].filter(Boolean).join(' '),
      mount,
    })),
  );
  const types = Object.values(m.cabinetTypes ?? {}).flatMap((t) =>
    uses(t.body, ids).map((mount) => ({
      ownerId: t.id,
      inLibrary: true,
      name: `${t.name} (knihovna projektu)`,
      mount,
    })),
  );
  return [...cabinets, ...types];
}

/** Místa použití česky: „A1 Stůl (podnož stolu), A2 Police (podpěra police) a další 3“. */
export function usesText(list: readonly PartUse[], max = 6): string {
  const names = list.slice(0, max).map((u) => `${u.name} (${PART_MOUNT_NAMES[u.mount]})`);
  return names.join(', ') + (list.length > max ? ` a další ${list.length - max}` : '');
}

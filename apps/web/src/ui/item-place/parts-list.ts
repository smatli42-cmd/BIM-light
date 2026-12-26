// Knihovna dílů pro ruční umístění (maketa menu nábytku 5): vlastní šablony projektu, úchytky programu a vzory knihovny
// s druhem, podle kterého se filtruje.
import {
  ITEM_TEMPLATES,
  libraryParts,
  partMountOf,
  PART_LIBRARY,
  PART_MOUNTS,
  templateOf,
  type CustomTemplate,
  type Model,
  type PartMount,
} from '@bim-light/core';
import type { Kind } from '../cabinet-menu/catalog.ts';

export type PartKind = 'ozdoba' | 'noha' | 'úchytka' | 'čalounění' | 'podpěra' | 'podnož';
const CABINET_PARTS: readonly PartKind[] = ['ozdoba', 'noha', 'úchytka', 'čalounění', 'podpěra'];
/** Vzory podnoží vysokých jako stůl; pod dno skříně nejdou. */
export const TABLE_ONLY = ['x-frame', 'trapezoid-frame'];
export const FILTERS: Readonly<Record<Kind, readonly PartKind[]>> = {
  skrin: [...CABINET_PARTS, 'podnož'],
  lavice: [...CABINET_PARTS, 'podnož'],
  pult: CABINET_PARTS,
  deska: CABINET_PARTS,
  police: CABINET_PARTS,
  stul: ['podnož', 'noha', 'čalounění', 'ozdoba'],
};

export interface PartEntry {
  /** Parametr `template` příkazu item.place. */
  readonly key: string;
  readonly name: string;
  readonly kind: PartKind;
  readonly own: boolean;
  /** Názorný obrázek dílu programu; vlastní díl ukazuje svůj tvar. */
  readonly pic?: string;
}

/** Obrázky dílů programu (docs/navrh-menu-nabytku/kresby.js). */
const PICS: Readonly<Record<string, string>> = {
  handleBar: 'uch_madlo',
  handleKnob: 'uch_knoflik',
  handleEdge: 'uch_lista',
  'bent-bracket': 'konzoleV',
  'x-frame': 'podX',
};

const OF_MOUNT: Readonly<Record<PartMount, PartKind>> = {
  front: 'úchytka',
  tableBase: 'podnož',
  shelfSupport: 'podpěra',
  upholstery: 'čalounění',
  leg: 'noha',
};

/** Druh vlastní šablony: díl nábytku podle uložení, jinak noha podle názvu, nebo ozdobný díl. */
export function kindOfTemplate(t: CustomTemplate): PartKind {
  const mount = partMountOf(t);
  if (mount) return OF_MOUNT[mount];
  return /(^|\s)(noh|nož)/i.test(t.name) ? 'noha' : 'ozdoba';
}

/** Drží šablona sama pod deskou stolu nebo dnem kusu (podnož, noha)? Ostatní díly ukáže myš. */
export function standsAs(m: Model, key: string): 'tableBase' | 'leg' | null {
  const t = m.itemTemplates[key] ?? PART_LIBRARY[key]?.def;
  const mount = t && partMountOf(t);
  return mount === 'tableBase' || mount === 'leg' ? mount : null;
}

export function partsFor(m: Model, kind: Kind): readonly PartEntry[] {
  const own = Object.values(m.itemTemplates)
    .map((t): PartEntry => ({ key: t.id, name: t.name, kind: kindOfTemplate(t), own: true }))
    .sort((a, b) => a.name.localeCompare(b.name, 'cs'));
  const built = (key: string, name: string, of: PartKind): PartEntry => ({
    ...{ key, name, kind: of, own: false },
    ...(PICS[key] && { pic: PICS[key] }),
  });
  const handles = ITEM_TEMPLATES.filter((t) => templateOf(t).front);
  const library = PART_MOUNTS.flatMap((mount) =>
    libraryParts(m, mount).map((t) => built(t.id, t.name, OF_MOUNT[mount])),
  );
  return [...own, ...handles.map((t) => built(t, templateOf(t).name, 'úchytka')), ...library].filter(
    (p) => FILTERS[kind].includes(p.kind) && (kind === 'stul' || !TABLE_ONLY.includes(p.key)),
  );
}

// Knihovna typů základů (návrh 3.3, kap. 4). Projekt dostane kopii typu s odkazem na původ, až když ho poprvé
// použije (základ 21) – projekt bez základů tak zůstane beze změny.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { FootingAxis, FootingPart, FootingType, FootingTypeTop, FootingWidth } from './types.ts';

export const FOOTING_LIBRARY_ID = 'bim-light-footing-types';

type LibraryPart = Omit<FootingPart, 'id' | 'materialId'> & { readonly material: string };

export interface LibraryFootingType {
  readonly key: string;
  readonly mark: string;
  readonly name: string;
  readonly parts: readonly LibraryPart[];
}

const host = (over: number, min: number): FootingWidth => ({ from: 'host', left: over, right: over, min });

/** Ztracené bednění v šířce nosné vrstvy, po tvárnicích 250; je součást pasu (rozhodnutí 2026-12-23). */
const BLOCKS: LibraryPart = {
  name: 'Ztracené bednění',
  material: 'lost-formwork',
  profile: 'rect',
  width: host(0, 0),
  height: 'rest',
  module: 250,
  formwork: true,
};

const strip = (width: FootingWidth, height: number | 'rest'): LibraryPart => ({
  name: 'Pas',
  material: 'concrete',
  profile: 'rect',
  width,
  height,
});

export const FOOTING_LIBRARY: readonly LibraryFootingType[] = [
  {
    key: 'strip-600-blocks',
    mark: 'Z1',
    name: 'Pas 600 s bedněním',
    parts: [BLOCKS, strip(host(150, 500), 500)],
  },
  { key: 'strip-400', mark: 'Z2', name: 'Pas 400 bez nadezdívky', parts: [strip(host(50, 400), 'rest')] },
  {
    key: 'strip-800-step',
    mark: 'Z3',
    name: 'Pas stupňovitý 800',
    parts: [BLOCKS, { ...strip(host(250, 800), 500), profile: 'step', topWidth: host(100, 500) }],
  },
];

/** Osa a přesah volného konce typů z knihovny. */
const LIBRARY_PLACE = { axis: 'center' as FootingAxis, endExtension: 150 };

export const DEFAULT_FOOTING_KEY = 'strip-600-blocks';

export const libraryFootingType = (key: string): LibraryFootingType | undefined =>
  FOOTING_LIBRARY.find((t) => t.key === key);

/** Typ podle vzoru knihovny; `materialId` překládá klíč materiálu knihovny na id v projektu. */
export function footingTypeFromLibrary(
  item: LibraryFootingType,
  materialId: (key: string) => Id,
  newId: () => Id,
): FootingType {
  return {
    id: newId(),
    mark: item.mark,
    name: item.name,
    shape: 'strip',
    parts: item.parts.map(({ material, ...p }) => ({ ...p, id: newId(), materialId: materialId(material) })),
    ...LIBRARY_PLACE,
    stepOverlap: 600,
    concreteClass: 'C16/20 – XC2',
    pour: 'formwork',
    source: { libraryId: FOOTING_LIBRARY_ID, itemId: item.key, version: 1 },
  };
}

/** Typ na výběr v info boxu a okně zakládání: typy projektu a z knihovny ty, které v projektu ještě nejsou. */
export interface FootingTypeOption {
  /** Id typu v projektu, nebo klíč knihovny (příkazy berou obojí). */
  readonly ref: string;
  readonly mark: string;
  readonly name: string;
  readonly axis: FootingAxis;
  readonly endExtension: number;
  /** Výchozí horní líc nových pasů. */
  readonly top: FootingTypeTop;
}

export function footingTypeOptions(m: Model): FootingTypeOption[] {
  const own = Object.values(m.footingTypes);
  const used = new Set(own.map((t) => t.source?.itemId));
  const fresh = FOOTING_LIBRARY.filter((t) => !used.has(t.key));
  return [
    ...own.map(({ id, mark, name, axis, endExtension, top }) => ({
      ...{ ref: id, mark, name, axis, endExtension },
      top: top ?? 'slab',
    })),
    ...fresh.map(({ key, mark, name }) => ({ ref: key, mark, name, ...LIBRARY_PLACE, top: 'slab' as const })),
  ];
}

/** Volba podle odkazu; klíč knihovny, který už v projektu je, vrátí typ projektu. */
export function footingTypeOption(m: Model, ref: string): FootingTypeOption | undefined {
  const list = footingTypeOptions(m);
  const own = Object.values(m.footingTypes).find((t) => t.source?.itemId === ref);
  return list.find((o) => o.ref === (own?.id ?? ref)) ?? list[0];
}

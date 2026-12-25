// Knihovna typů základů (návrh 3.3, kap. 4). Projekt dostane kopii typu s odkazem na původ, až když ho poprvé
// použije (základ 21) – projekt bez základů tak zůstane beze změny.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type {
  FootingAxis,
  FootingPart,
  FootingShape,
  FootingType,
  FootingTypeTop,
  FootingWidth,
} from './types.ts';

export const FOOTING_LIBRARY_ID = 'bim-light-footing-types';

type LibraryPart = Omit<FootingPart, 'id' | 'materialId'> & { readonly material: string };

export interface LibraryFootingType {
  readonly key: string;
  readonly mark: string;
  readonly name: string;
  /** Chybí = pas. */
  readonly shape?: FootingShape;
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

const pad = (side: number, height: number): LibraryPart => ({
  name: 'Patka',
  material: 'concrete',
  profile: 'rect',
  width: { fixed: side },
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
  {
    key: 'strip-800-taper',
    mark: 'Z4',
    name: 'Pas zkosený 800',
    parts: [
      BLOCKS,
      { ...strip(host(250, 800), 500), profile: 'taper', topWidth: host(50, 400), taperHeight: 250 },
    ],
  },
  { key: 'pad-500', mark: 'P1', name: 'Patka 500 × 500', shape: 'pad', parts: [pad(500, 800)] },
  {
    key: 'pad-900-step',
    mark: 'P2',
    name: 'Patka stupňovitá 900',
    shape: 'pad',
    parts: [{ ...pad(900, 800), profile: 'step', topWidth: { fixed: 500 } }],
  },
];

/** Osa a přesah volného konce typů z knihovny. */
const LIBRARY_PLACE = { axis: 'center' as FootingAxis, endExtension: 150 };

export const DEFAULT_FOOTING_KEY = 'strip-600-blocks';
export const DEFAULT_PAD_KEY = 'pad-500';
/** Výchozí šířka zdi nad pasem kresleným čarou (zídka, plot; mm). */
export const DEFAULT_LINE_WIDTH = 300;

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
    shape: item.shape ?? 'strip',
    parts: item.parts.map(({ material, ...p }) => ({ ...p, id: newId(), materialId: materialId(material) })),
    ...LIBRARY_PLACE,
    stepOverlap: 600,
    concreteClass: 'C16/20 – XC2',
    // Patka se betonuje přímo do výkopu, pas do bednění.
    pour: item.shape === 'pad' ? 'pit' : 'formwork',
    source: { libraryId: FOOTING_LIBRARY_ID, itemId: item.key, version: 1 },
  };
}

/** Typ na výběr v info boxu a okně zakládání: typy projektu a z knihovny ty, které v projektu ještě nejsou. */
export interface FootingTypeOption {
  /** Id typu v projektu, nebo klíč knihovny (příkazy berou obojí). */
  readonly ref: string;
  readonly mark: string;
  readonly name: string;
  readonly shape: FootingShape;
  readonly axis: FootingAxis;
  readonly endExtension: number;
  /** Výchozí horní líc nových pasů. */
  readonly top: FootingTypeTop;
}

export function footingTypeOptions(m: Model, only: FootingShape = 'strip'): FootingTypeOption[] {
  const all = Object.values(m.footingTypes);
  const used = new Set(all.map((t) => t.source?.itemId));
  const own = all.filter((t) => t.shape === only);
  const fresh = FOOTING_LIBRARY.filter((t) => (t.shape ?? 'strip') === only && !used.has(t.key));
  return [
    ...own.map(({ id, mark, name, shape, axis, endExtension, top }) => ({
      ...{ ref: id, mark, name, shape, axis, endExtension },
      top: top ?? 'slab',
    })),
    ...fresh.map(({ key, mark, name, shape = 'strip' }) => ({
      ...{ ref: key, mark, name, shape, ...LIBRARY_PLACE },
      top: 'slab' as const,
    })),
  ];
}

/** Volba podle odkazu; klíč knihovny, který už v projektu je, vrátí typ projektu. */
export function footingTypeOption(
  m: Model,
  ref: string,
  shape: FootingShape = 'strip',
): FootingTypeOption | undefined {
  const list = footingTypeOptions(m, shape);
  const own = Object.values(m.footingTypes).find((t) => t.source?.itemId === ref);
  return list.find((o) => o.ref === (own?.id ?? ref)) ?? list[0];
}

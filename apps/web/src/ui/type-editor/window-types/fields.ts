// Tabulka „pole × klíč míry × pohled“ okna, dveří a střešního okna (docs/maketa-editor-typu.md, oddíl 1 a 6):
// jedno místo pro číselná pole v sekcích, přepis kóty v náhledu a rozepsané hodnoty. Zapisuje se příkazem
// windowType.update (základ 6).
import {
  DEFAULT_INSULATION_OVERLAP,
  DEFAULT_LINTEL,
  liningOf,
  ROOF_SEAT,
  sillSideOf,
  type Reveal,
  type WindowType,
} from '@bim-light/core';
import { hasTop, overlapOf, revealThickness } from '../../window-picture/parts.ts';
import type { Unit } from '../../field-picture/number-step.ts';

/** Část parametrů windowType.update (bez typeId). */
export type Patch = Readonly<Record<string, unknown>>;

export interface NumDef {
  readonly label: string | ((t: WindowType) => string);
  /** Klíče míry na obrázku; poslední je kóta, která patří právě tomuto poli. */
  readonly k: string;
  readonly v: string;
  /** Pohled u střešního okna (nemá půdorys). */
  readonly roofView?: string;
  readonly unit?: Unit;
  readonly get: (t: WindowType) => number;
  readonly patch: (v: number, t: WindowType) => Patch;
}

const DEFAULT_FLASHING = 50;
/** Kulaté okno má jednu míru po obvodu, ostatní zvlášť strany a nahoře. */
const sided = (t: WindowType, name: string) => (hasTop(t) ? `${name} na stranách` : name);
const steel = (t: WindowType) => t.kind === 'door' && t.frame.materialName !== 'plast';

const reveal = (side: 'exterior' | 'interior', key: 'width' | 'depth'): NumDef => {
  const k = side === 'exterior' ? 'revex' : 'revin';
  const width = (r: Reveal) => (r.kind === 'splay' ? 'Rozšíření na stranu' : 'Ozub na stranu');
  return {
    label: (t) => (key === 'width' ? width(t.reveals[side]) : 'Hloubka od líce (0 = k rámu)'),
    k: `${k} ${k}${key === 'width' ? 'w' : 'd'}`,
    v: 'pl',
    get: (t) => t.reveals[side][key],
    patch: (v) => ({ reveals: { [side]: { [key]: v } } }),
  };
};

const sill = (side: 'inner' | 'outer', key: 'overhang' | 'side', label: string): NumDef => ({
  label,
  k: `${side === 'inner' ? 'sin' : 'sout'}${key === 'side' ? 'side' : 'over'}`,
  v: key === 'side' ? 'pl' : 'sc',
  get: (t) => (key === 'side' ? sillSideOf(t, side) : t.sills[side].overhang),
  patch: (v) => ({ sills: { [side]: { [key]: v } } }),
});

const lintel = (t: WindowType) => t.lintel ?? DEFAULT_LINTEL;
const rise = (t: WindowType) => ('rise' in t.shape ? t.shape.rise : 0);

const SIZE = {
  width: { label: 'Šířka otvoru', k: 'w', v: 'el', get: (t) => t.width, patch: (width) => ({ width }) },
  height: { label: 'Výška otvoru', k: 'h', v: 'el', get: (t) => t.height, patch: (height) => ({ height }) },
  sill: { label: 'Výchozí parapet', k: 'sill', v: 'sc', get: (t) => t.sill, patch: (v) => ({ sill: v }) },
  joint: {
    label: 'Připojovací spára',
    k: 'joint',
    v: 'pl',
    roofView: 'el',
    get: (t) => t.joint,
    patch: (joint) => ({ joint }),
  },
  rise: {
    label: 'Vzepětí',
    k: 'rise',
    v: 'el',
    get: rise,
    patch: (v, t) => ({ shape: { ...t.shape, rise: v } }),
  },
} satisfies Record<string, NumDef>;

const FRAME = {
  frameW: {
    label: (t) => (steel(t) ? 'Šířka zárubně' : 'Šířka rámu'),
    k: 'fw',
    v: 'el',
    get: (t) => t.frame.width,
    patch: (width) => ({ frame: { width } }),
  },
  frameD: {
    label: (t) => (steel(t) ? 'Hloubka zárubně' : 'Hloubka rámu'),
    k: 'fd',
    v: 'pl',
    roofView: 'sc',
    get: (t) => t.frame.depth,
    patch: (depth) => ({ frame: { depth } }),
  },
  sash: {
    label: (t) => (steel(t) ? 'Šířka rámu křídla' : 'Šířka křídla'),
    k: 'sash',
    v: 'el',
    get: (t) => t.frame.sash,
    patch: (sash) => ({ frame: { sash } }),
  },
  leaf: {
    label: 'Tloušťka křídla',
    k: 'leaf',
    v: 'pl',
    get: (t) => t.door.leaf,
    patch: (leaf) => ({ door: { leaf } }),
  },
  threshold: {
    label: 'Výška prahu',
    k: 'thr',
    v: 'sc',
    get: (t) => t.door.threshold,
    patch: (threshold) => ({ door: { threshold } }),
  },
} satisfies Record<string, NumDef>;

const WALL = {
  offset: {
    label: 'Odsazení',
    k: 'place off',
    v: 'pl',
    get: (t) => t.placement.offset,
    patch: (offset) => ({ placement: { offset } }),
  },
  overlap: {
    label: (t) => sided(t, 'Zateplení přes rám'),
    k: 'overlap',
    v: 'pl',
    get: (t) => t.insulationOverlap ?? DEFAULT_INSULATION_OVERLAP,
    patch: (insulationOverlap) => ({ insulationOverlap }),
  },
  overlapTop: {
    label: 'Zateplení přes rám nahoře',
    k: 'overlaptop',
    v: 'sc',
    get: (t) => overlapOf(t, true),
    patch: (insulationOverlapTop) => ({ insulationOverlapTop }),
  },
  insReveal: {
    label: (t) => sided(t, 'Zateplení v ostění'),
    k: 'overlap insreveal',
    v: 'pl',
    get: (t) => revealThickness(t),
    patch: (insulationReveal) => ({ insulationReveal }),
  },
  insRevealTop: {
    label: 'Zateplení v ostění nahoře',
    k: 'overlaptop insrevealtop',
    v: 'sc',
    get: (t) => revealThickness(t, true),
    patch: (insulationRevealTop) => ({ insulationRevealTop }),
  },
  revExW: reveal('exterior', 'width'),
  revExD: reveal('exterior', 'depth'),
  revInW: reveal('interior', 'width'),
  revInD: reveal('interior', 'depth'),
  sillInOver: sill('inner', 'overhang', 'Přesah přes líc'),
  sillInSide: sill('inner', 'side', 'Přesah do stran'),
  sillInTh: {
    label: 'Tloušťka',
    k: 'sinth',
    v: 'sc',
    get: (t) => t.sills.inner.thickness,
    patch: (thickness) => ({ sills: { inner: { thickness } } }),
  },
  sillOutOver: sill('outer', 'overhang', 'Přesah přes líc'),
  sillOutSide: sill('outer', 'side', 'Přesah do stran'),
  railing: {
    label: 'Výška zábradlí',
    k: 'rail',
    v: 'sc',
    get: (t) => t.railing,
    patch: (railing) => ({ railing }),
  },
  lintelH: {
    label: 'Výška',
    k: 'linh',
    v: 'sc',
    get: (t) => lintel(t).height,
    patch: (height) => ({ lintel: { height } }),
  },
  lintelBear: {
    label: 'Uložení na stranu',
    k: 'linbear',
    v: 'el',
    get: (t) => lintel(t).bearing,
    patch: (bearing) => ({ lintel: { bearing } }),
  },
} satisfies Record<string, NumDef>;

const HARDWARE = {
  handleH: {
    label: 'Výška kliky (0 = střed)',
    k: 'hh',
    v: 'el',
    get: (t) => t.hardware.handleHeight,
    patch: (handleHeight) => ({ hardware: { handleHeight } }),
  },
  hinges: {
    label: 'Počet závěsů',
    k: 'hinges',
    v: 'el',
    unit: '×',
    get: (t) => t.hardware.hinges,
    patch: (hinges) => ({ hardware: { hinges } }),
  },
} satisfies Record<string, NumDef>;

const ROOF = {
  seat: {
    label: 'Rám pod horním lícem latí (ryska)',
    k: 'seat',
    v: 'sc',
    get: (t) => t.roof?.seat ?? ROOF_SEAT,
    patch: (seat) => ({ roof: { seat } }),
  },
  flashingW: {
    label: 'Šířka lemování',
    k: 'flw',
    v: 'el',
    get: (t) => t.roof?.flashingWidth ?? DEFAULT_FLASHING,
    patch: (flashingWidth) => ({ roof: { flashingWidth } }),
  },
  slopeMin: {
    label: 'Sklon od',
    k: 'slope',
    v: 'sc',
    unit: '°',
    get: (t) => t.roof?.slopeMin ?? 0,
    patch: (slopeMin) => ({ roof: { slopeMin } }),
  },
  slopeMax: {
    label: 'Sklon do',
    k: 'slope',
    v: 'sc',
    unit: '°',
    get: (t) => t.roof?.slopeMax ?? 0,
    patch: (slopeMax) => ({ roof: { slopeMax } }),
  },
  liningT: {
    label: 'Tloušťka obložení',
    k: 'linth',
    v: 'sc',
    get: (t) => liningOf(t).thickness,
    patch: (thickness) => ({ roof: { lining: { thickness } } }),
  },
} satisfies Record<string, NumDef>;

export const NUMS = { ...SIZE, ...FRAME, ...WALL, ...HARDWARE, ...ROOF };
export type NumId = keyof typeof NUMS;
export const NUM_IDS = Object.keys(NUMS) as NumId[];
export const numDef = (id: NumId): NumDef => NUMS[id];

export const labelOf = (id: NumId, t: WindowType): string => {
  const { label } = numDef(id);
  return typeof label === 'string' ? label : label(t);
};
export const viewOf = (id: NumId, t: WindowType): string => {
  const f = numDef(id);
  return t.roof && f.roofView ? f.roofView : f.v;
};

/** Testid pole – pod ním panel drží i rozepsanou hodnotu. */
export const fieldName = (id: NumId): string => `tf-${id}`;

/** Pole kóty s klíči `d`: rozhoduje poslední klíč („revin revinw“); sklon ukázkové střechy se nepřepisuje. */
export function numOfDim(d: string): NumId | null {
  const last = (k: string) => k.split(' ').at(-1);
  const dim = d === 'seat mount' ? 'seat' : last(d);
  if (dim === 'slope') return null;
  return NUM_IDS.find((id) => last(numDef(id).k) === dim) ?? null;
}

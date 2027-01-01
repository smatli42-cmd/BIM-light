// Výchozí nastavení nového vikýře (nástroj Vikýř, prvky stavby 15): pole z popisu parametrů jádra
// (DORMER_FIELDS) a okna v čele. Stav rozhraní mimo model, jeden na session (jako výchozí střechy).
import { DEFAULT_DORMER, type DormerEave, type DormerFront, type DormerRoofTo } from '@bim-light/core';
import type { Session } from './session.ts';

export interface DormerDefaults {
  /** Typ vikýře ('' = výchozí typ, zkopíruje se s prvním vikýřem). */
  typeId: string;
  front: DormerFront;
  frontBase: number;
  width: number;
  frontHeight: number;
  roofTo: DormerRoofTo;
  ridgeDrop: number;
  slope: number;
  overhangFront: number;
  overhangSide: number;
  eave: DormerEave;
  eaveHeight: number;
  eaveBoard: number;
  eaveMaterialId: string | null;
  flatCeiling: boolean;
  clearHeight: number;
  /** Okna v čele: počet (0 = bez okna) a šablona ('' = podle čela: francouzské v líci fasády, jinak dvoukřídlé). */
  windows: number;
  template: string;
}

const states = new WeakMap<Session, DormerDefaults>();

export function dormerDefaults(s: Session): DormerDefaults {
  let d = states.get(s);
  if (!d) {
    const { eaveDistance: _e, ...rest } = DEFAULT_DORMER;
    d = { typeId: '', ...rest, windows: 1, template: '' };
    states.set(s, d);
  }
  return d;
}

/** Parametry dormer.create pro bod v půdorysu (střed vnějšího líce čela) na střeše roofId. */
export function dormerCreateParams(s: Session, roofId: string, point: { x: number; y: number }) {
  const { windows, template, typeId, ...d } = dormerDefaults(s);
  return {
    roofId,
    point,
    ...d,
    ...(s.model.dormerTypes[typeId] && { typeId }),
    ...(d.front === 'facade' && { eaveDistance: 0 }),
    status: s.options.newStatus,
    window: windows > 0 ? { count: windows, ...(template && { template }) } : (false as const),
  };
}

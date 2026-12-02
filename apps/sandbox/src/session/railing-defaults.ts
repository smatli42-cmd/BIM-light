// Výchozí nastavení nového zábradlí (nástroj Zábradlí, katalog-schodiste S3; Ardit „Výchozí nastavení nových
// prvků“): metoda (volně / na schodiště / po hraně desky), typ, výška madla (prázdné = podle ČSN 74 3305),
// odsazení osy a spodek volné trasy. Stav rozhraní mimo model, jeden na session.
import type { Session } from './session.ts';

export type RailingMethod = 'free' | 'stair' | 'slab';

export interface RailingDefaults {
  method: RailingMethod;
  /** Typ zábradlí ('' = výchozí „Ocel – svislé pruty“, zkopíruje se s prvním zábradlím). */
  typeId: string;
  height: number | null;
  offset: number;
  baseOffset: number;
}

const states = new WeakMap<Session, RailingDefaults>();

export function railingDefaults(s: Session): RailingDefaults {
  let d = states.get(s);
  if (!d) {
    d = { method: 'free', typeId: '', height: null, offset: 50, baseOffset: 0 };
    states.set(s, d);
  }
  return d;
}

/** Společné parametry railing.create / railing.createOnStair. */
export function railingParams(s: Session) {
  const d = railingDefaults(s);
  return {
    height: d.height,
    offset: d.offset,
    baseOffset: d.baseOffset,
    status: s.options.newStatus,
    ...(s.model.railingTypes[d.typeId] && { typeId: d.typeId }),
  };
}

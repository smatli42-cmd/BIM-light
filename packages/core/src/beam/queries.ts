// Dotazy nad trámy v modelu (bez změn dat).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Beam } from './types.ts';

export const allBeams = (model: Model): Beam[] =>
  Object.values(model.elements).filter((e): e is Beam => e.category === 'beam');

export function findBeam(model: Model, id: Id | null | undefined): Beam | undefined {
  const el = id ? model.elements[id] : undefined;
  return el?.category === 'beam' ? el : undefined;
}

/** Počet trámů a sloupků schodišť (S5a) s typem (editor typů: smazat jde jen nepoužitý typ). */
export const beamTypeUsage = (model: Model, typeId: Id): number =>
  allBeams(model).filter((b) => b.typeId === typeId).length +
  Object.values(model.stairs ?? {}).reduce(
    (n, s) => n + s.supports.filter((x) => x.beamTypeId === typeId).length,
    0,
  );

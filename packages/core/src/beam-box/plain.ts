// Stavba bez kaslíků: z ní se kaslík počítá (podhled a střecha tak, jak by vyšly samy), aby se výpočet nezacyklil –
// kaslík pak podhled i střechu upraví.
import { NOT_BUILT, sameParts, withParts } from '../memo/model-parts.ts';
import type { Model } from '../model/types.ts';
import { isLevelled } from '../wall/band-model.ts';

export function hasBoxes(m: Model): boolean {
  for (const _ in m.beamBoxes) return true;
  return false;
}

/** Dřívější model se stejnou stavbou včetně místností a podhledů: na nich kaslík závisí. */
export const boxedBuild = sameParts(NOT_BUILT, isLevelled);

const known = new WeakMap<Model, Model>();

export function plainModel(m: Model): Model {
  if (!hasBoxes(m)) return m;
  const base = boxedBuild(m);
  let plain = known.get(base);
  if (!plain) known.set(base, (plain = withParts(base, { beamBoxes: {} })));
  return plain;
}

// Výběr sestavy nábytku (A5, Rozhodl Code A5-1): klik na člena nebo společný díl vybere celou sestavu (členy
// + krycí desku) jako skupinu v Revitu; Tab nabídne jednotlivý kus.
import {
  assemblyOfPart,
  assemblyPickIds,
  type FurnitureAssembly,
  type Id,
  type Model,
} from '@bim-light/core';

/** Sestava prvku (člen nebo společný díl). */
export const pickAssemblyOf = (m: Model, id: Id): FurnitureAssembly | null => assemblyOfPart(m, id);

/** Všechno, co se vybere s prvkem sestavy; prvek mimo sestavu → null. */
export function assemblyWhole(m: Model, id: Id): Id[] | null {
  const a = pickAssemblyOf(m, id);
  return a ? assemblyPickIds(m, a) : null;
}

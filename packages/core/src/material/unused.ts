// Nepoužité materiály pro úklid (material.purgeUnused i počet v nabídce okna). Použitý je i materiál, který
// nikde zapsaný není, ale jádro si ho v projektu najde samo: železobeton překladu, sádrokarton obložení
// střešního okna a dřevo krokví ve vrstvě s izolací. Bez nich by se po úklidu změnila kresba i výkazy.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { rafterMaterial } from '../roof-overhang/rafters.ts';
import { liningMaterial, liningOf } from '../roof-window/lining.ts';
import { lintelMaterial, lintelOf } from '../window/lintel.ts';
import { materialHolders } from './holders.ts';

function foundByCore(m: Model): Set<Id | null> {
  const windows = Object.values(m.windowTypes).flatMap((t) => {
    const l = lintelOf(t);
    return [l && lintelMaterial(m, l, ''), t.roof ? liningMaterial(m, liningOf(t)) : null];
  });
  const rafters = Object.values(m.roofTypes).flatMap((t) =>
    (m.compositions[t.compositionId]?.layers ?? []).map((l) => rafterMaterial(m, l)),
  );
  return new Set([...windows, ...rafters]);
}

/** Materiály, které nedrží žádná skladba, typ ani prvek a ani jádro si je nehledá samo. */
export function unusedMaterials(m: Model): Id[] {
  const found = foundByCore(m);
  return Object.keys(m.materials).filter((id) => !found.has(id) && !materialHolders(m, id).length);
}

// Nepoužité materiály pro úklid (material.purgeUnused i počet v nabídce okna). Použitý je i materiál, který
// nikde zapsaný není, ale jádro si ho v projektu najde samo: železobeton překladu a věnce, sádrokarton obložení
// střešního okna, dřevo krokví ve vrstvě s izolací, beton patky pod schodištěm a ocel šatní tyče. Bez nich by se
// po úklidu změnila kresba i výkazy.
import { cabinetRails } from '../cabinet/rails.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { ringConcrete } from '../ring-beam/level.ts';
import { rafterMaterial } from '../roof-overhang/rafters.ts';
import { liningMaterial, liningOf } from '../roof-window/lining.ts';
import { concreteId } from '../stair/supports.ts';
import { lintelMaterial, lintelOf } from '../window/lintel.ts';
import { materialHolders } from './holders.ts';
import { metalMaterialId } from './metal.ts';

/** Materiály, které si jádro najde samo, a k čemu (text do hlášky). */
export function foundByCore(m: Model): Map<Id, string> {
  const out = new Map<Id, string>();
  const add = (id: Id | null | undefined, what: string) => {
    if (id && !out.has(id)) out.set(id, what);
  };
  for (const t of Object.values(m.windowTypes)) {
    const l = lintelOf(t);
    if (l && !m.materials[l.materialId ?? '']) add(lintelMaterial(m, l, ''), 'překlady oken a dveří');
    const lining = t.roof ? liningOf(t) : null;
    if (lining && !m.materials[lining.materialId ?? ''])
      add(liningMaterial(m, lining), 'obložení střešních oken');
  }
  for (const t of Object.values(m.roofTypes))
    for (const l of m.compositions[t.compositionId]?.layers ?? []) {
      const id = rafterMaterial(m, l);
      if (id !== l.materialId && id !== l.overhangMaterialId) add(id, 'krokve v přesahu střechy');
    }
  const rings = Object.values(m.elements).some(
    (e) => e.category === 'wall' && e.ringBeam && !m.materials[e.ringBeam.materialId ?? ''],
  );
  if (rings) add(ringConcrete(m), 'věnce na zdech');
  if (Object.values(m.stairs).some((s) => s.supports.length)) add(concreteId(m), 'patky pod schodištěm');
  if (Object.values(m.cabinets).some((c) => cabinetRails(c).length))
    add(metalMaterialId(m), 'šatní tyče ve skříních');
  return out;
}

/** Materiály, které nedrží žádná skladba, typ ani prvek a ani jádro si je nehledá samo. */
export function unusedMaterials(m: Model): Id[] {
  const found = foundByCore(m);
  return Object.keys(m.materials).filter((id) => !found.has(id) && !materialHolders(m, id).length);
}

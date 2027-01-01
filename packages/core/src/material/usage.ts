// „Použití“ materiálu se počítá z modelu, neukládá se (katalog šraf a materiálů).
import { cabinetMaterialIds } from '../cabinet/materials.ts';
import { ceilingTypeIds } from '../ceiling/types.ts';
import type { Id } from '../ids/index.ts';
import { elementLayers } from '../model/layers.ts';
import type { Model } from '../model/types.ts';
import { materialHolders } from './holders.ts';

export interface MaterialUsage {
  /** Počet prvků (stěn, desek, střech, trámů, schodišť, zábradlí, skříní, pracovních desek), které materiál používají. */
  readonly elements: number;
  /**
   * Počet skladeb a typů, které materiál drží (skladby, typy stěn, trámů, povrchů, schodišť, zábradlí,
   * podbití přesahu u typu střechy – revize 13-1). Nad nulou jde materiál smazat jen s náhradou. Skříň nemá
   * typ a drží materiál sama (role, dílce – nábytek N1), proto se počítá v obou číslech.
   */
  readonly types: number;
}

/** Materiál u prvku samotného: oplechování koruny stěny (STAV-plocha-strecha P2), věnec, pás desky (P4), prkna dutého okapu. */
const copingOf = (e: Model['elements'][string]) =>
  e.category === 'wall'
    ? [e.coping?.materialId, e.ringBeam?.materialId]
    : e.category === 'slab'
      ? [e.edgeStrip?.materialId]
      : e.category === 'roof'
        ? [e.hollowEave?.materialId]
        : [];

export function materialUsage(model: Model, materialId: Id): MaterialUsage {
  const holders = materialHolders(model, materialId);
  const held = new Set(holders.map((h) => h.id));
  // Vrstvy pásu stěny jsou kopie jeho skladby: skladbu typu stěny, který se už počítá, nepočítat podruhé.
  const twice = Object.values(model.wallTypes)
    .filter((t) => held.has(t.id))
    .flatMap((t) =>
      t.bands.flatMap((b) => (b.compositionId && held.has(b.compositionId) ? [b.compositionId] : [])),
    );
  const has = (ls: readonly { materialId: Id }[]) => ls.some((l) => l.materialId === materialId);
  const elements =
    Object.values(model.elements).filter(
      (e) => has(elementLayers(model, e)) || held.has(e.typeId) || copingOf(e).includes(materialId),
    ).length +
    Object.values(model.stairs).filter((s) => held.has(s.typeId)).length +
    Object.values(model.railings).filter((r) => held.has(r.typeId)).length +
    Object.values(model.cabinets ?? {}).filter((c) => cabinetMaterialIds(c, model).includes(materialId))
      .length +
    Object.values(model.worktops ?? {}).filter((w) => w.materialId === materialId).length +
    Object.values(model.openings).filter((o) => held.has(o.id)).length +
    Object.values(model.footings).filter((x) => held.has(x.typeId)).length +
    Object.values(model.ceilings).filter((x) => ceilingTypeIds(x).some((id) => held.has(id))).length +
    Object.values(model.beamBoxes).filter((x) => held.has(x.id) || (x.typeId && held.has(x.typeId))).length +
    Object.values(model.items ?? {}).filter((i) => held.has(i.typeId)).length;
  const types = holders.filter((h) => h.part !== 'elements').length;
  return { elements, types: types - new Set(twice).size };
}

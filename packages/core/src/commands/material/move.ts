// Přechod vybraných typů na jiný materiál (material.duplicate › typeIds). Skladbu, kterou sdílí i nevybraný
// typ, dostanou vybrané typy jako vlastní kopii (stejně jako composition.makeOwn), jinak by se změnil i on.
import { syncTypes } from '../../composition/store.ts';
import type { Composition } from '../../composition/types.ts';
import { compositionSharers } from '../../composition/user-count.ts';
import type { Id, IdGenerator } from '../../ids/index.ts';
import { mapMaterials } from '../../material/holders.ts';
import type { Model } from '../../model/types.ts';
import { uniqueName } from '../../model/unique-name.ts';
import { pointedTo } from '../composition/layer-tools.ts';

/** Skladby typu: u stěny podle pásů, u desky a střechy jedna, jiné typy žádnou nemají. */
const compositionsOf = (m: Model, id: Id): (Id | undefined)[] =>
  m.wallTypes[id]?.bands.map((b) => b.compositionId) ?? [(m.slabTypes[id] ?? m.roofTypes[id])?.compositionId];

/** Vybrané typy oddělí od skladeb s materiálem `from`, které sdílí i někdo jiný. */
function forked(model: Model, from: Id, typeIds: readonly Id[], newId: IdGenerator): Model {
  const own = new Map<Id, Id>();
  let m = model;
  for (const id of typeIds)
    compositionsOf(model, id).forEach((cid, band) => {
      const c = cid ? model.compositions[cid] : undefined;
      if (!c || typeIds.includes(c.id) || !c.layers.some((l) => l.materialId === from)) return;
      if (compositionSharers(model, c.id).every((t) => typeIds.includes(t.id))) return;
      let to = own.get(c.id);
      if (!to) {
        to = newId();
        own.set(c.id, to);
        const names = Object.values(m.compositions).map((x) => x.name);
        const copy: Composition = { ...c, id: to, name: uniqueName(names, c.name) };
        m = { ...m, compositions: { ...m.compositions, [to]: copy } };
      }
      m = pointedTo(m, id, band, to);
    });
  return m;
}

/** Typy a skladby `typeIds` přejdou z materiálu `from` na `to`; null = žádný z nich ho nepoužívá. */
export function movedMaterial(
  model: Model,
  from: Id,
  to: Id,
  typeIds: readonly Id[],
  newId: IdGenerator,
): Model | null {
  const m = forked(model, from, typeIds, newId);
  const only = new Set(typeIds.flatMap((id) => [id, ...compositionsOf(m, id).flatMap((c) => c ?? [])]));
  const moved = mapMaterials(m, (id) => (id === from ? to : id), only);
  return moved === m ? null : syncTypes(moved);
}

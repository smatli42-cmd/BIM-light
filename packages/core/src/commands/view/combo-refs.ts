// Odkazy pohledů na kombinaci vrstev (H1b): když kombinace zanikne, pohledy všech druhů (půdorysy, 3D, řezy,
// pohledy místnosti) se vrátí k výchozí kombinaci svého stylu (layerCombinationId = null).
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';

/** Pohledy s kombinací z `gone` přejdou na výchozí kombinaci stylu; ostatní zůstanou tytéž objekty. */
export function dropComboRefs(model: Model, gone: ReadonlySet<Id>): Model {
  if (!gone.size) return model;
  const fix = <T extends { layerCombinationId?: Id | null }>(rec: Readonly<Record<Id, T>>): Record<Id, T> =>
    Object.fromEntries(
      Object.entries(rec).map(([id, v]) => [
        id,
        v.layerCombinationId && gone.has(v.layerCombinationId) ? { ...v, layerCombinationId: null } : v,
      ]),
    );
  return {
    ...model,
    views: fix(model.views),
    views3d: fix(model.views3d),
    sections: fix(model.sections),
    roomElevations: fix(model.roomElevations),
  };
}

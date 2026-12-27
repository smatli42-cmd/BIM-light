// Pohled na strop (návrh podhledů, kap. 5): založí se sám s prvním podhledem na podlaží, jako půdorys základů s prvním základem.
import type { Id, IdGenerator } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { putView } from '../../model/update.ts';
import { DEFAULT_CUT_HEIGHT } from '../../wall/layers.ts';
import type { View } from '../../view/types.ts';
import { freeViewName, workingViewOf } from '../../view/working.ts';

/** Styl pohledu na strop: Projekt, jinak styl pracovního okna podlaží. */
function planStyle(m: Model, storeyId: Id): Id {
  const own = Object.values(m.display.styles).find((s) => s.name === 'Projekt');
  return own?.id ?? workingViewOf(m, storeyId)?.styleId ?? Object.keys(m.display.styles)[0] ?? '';
}

export function withCeilingView(m: Model, storeyId: Id, newId: IdGenerator): Model {
  if (Object.values(m.views).some((v) => v.kind === 'ceiling' && v.storeyId === storeyId)) return m;
  const styleId = planStyle(m, storeyId);
  const view: View = {
    id: newId(),
    name: freeViewName(m, `Podhledy ${m.storeys[storeyId]?.name ?? ''}`.trim()),
    storeyId,
    kind: 'ceiling',
    crop: null,
    scale: m.display.styles[styleId]?.defaultScale ?? 50,
    styleId,
    local: {},
    activeAnnotationLayerId: null,
    cutPlane: DEFAULT_CUT_HEIGHT,
    elementOverrides: {},
    phaseFilterId: null,
    saved: true,
  };
  return putView(m, view);
}

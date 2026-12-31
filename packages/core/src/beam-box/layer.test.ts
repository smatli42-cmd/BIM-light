// Vrstva Podhledy v projektu, který má jen kaslíky na trám (připomínka koordinátora 31. 12. 2026).
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample } from '../samples/index.ts';
import { BEAM_BOX_SCENE } from '../samples/scenes-kaslik.ts';
import { CEILING_LAYER_ID } from '../style/presets/ceiling-layer.ts';
import { layerCounts } from '../view/layer-counts.ts';
import { shownBoxes } from './facts.ts';

const P = 'připomínka 31. 12. / vrstva Podhledy';

function editor(change: (m: Model) => Model = (m) => m) {
  const newId = sequentialIds();
  const e = new Editor(change(buildSample(BEAM_BOX_SCENE, newId)), { registry: createCoreRegistry(), newId });
  const run = (name: string, params: unknown) => {
    const r = e.execute(name, params);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
  };
  return { e, run };
}
/** Soubor z vydání 4: kaslíky už má, vrstvu ne. */
const older = (m: Model): Model => {
  const { [CEILING_LAYER_ID]: _gone, ...layers } = m.display.layers;
  return { ...m, display: { ...m.display, layers } };
};

describe(P, () => {
  it('vznikne s prvním kaslíkem, počítá ho a skrytá skryje všechny kaslíky v pohledu', () => {
    const { e, run } = editor();
    expect(Object.keys(e.model.ceilings)).toEqual([]);
    expect(e.model.display.layers[CEILING_LAYER_ID]?.name).toBe('Podhledy');
    const boxes = Object.keys(e.model.beamBoxes).length;
    expect(boxes).toBeGreaterThan(0);
    expect(layerCounts(e.model, null).get(CEILING_LAYER_ID)).toBe(boxes);
    const view = () => Object.values(e.model.views)[0]!;
    expect(shownBoxes(e.model, view()).length).toBeGreaterThan(0);
    run('view.setLayerStates', { viewId: view().id, states: { [CEILING_LAYER_ID]: { mode: 'hidden' } } });
    expect(shownBoxes(e.model, view())).toEqual([]);
  });

  it('v souboru z vydání 4 se doplní při první úpravě', () => {
    const { e, run } = editor(older);
    expect(e.model.display.layers[CEILING_LAYER_ID]).toBeUndefined();
    run('storey.update', { storeyId: Object.keys(e.model.storeys)[0], name: 'Jiný název' });
    expect(e.model.display.layers[CEILING_LAYER_ID]?.name).toBe('Podhledy');
  });
});

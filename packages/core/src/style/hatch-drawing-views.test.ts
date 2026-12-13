import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample } from '../samples/build.ts';
import { POVRCHOVE_SRAFY_SCENE } from '../samples/scenes-povrchove-srafy.ts';
import { drawSection } from '../section/draw.ts';
import { treeLayerId } from './presets/layer-tree.ts';

// Pokyn uživatele 13. 12. (H1c, připomínka k náhledu): „Povrchové šrafy Skrytá – nic se nestane“. Na fasádě
// (pohled) a v řezu řídí šrafy stav vrstvy toho pohledu; panel Vrstvy ho mění příkazem section.setLayerState.
const P = 'navrh-hladiny-kategorie H1c / připomínka uživatele 13. 12.';

function editor() {
  const newId = sequentialIds();
  const ed = new Editor(buildSample(POVRCHOVE_SRAFY_SCENE, newId), { registry: createCoreRegistry(), newId });
  const run = (name: string, params: Record<string, unknown>) => {
    const r = ed.execute(name, params);
    if (!r.ok) throw new Error(JSON.stringify(r));
  };
  const facade = Object.values(ed.model.sections).find((s) => s.kind === 'elevation');
  if (!facade) throw new Error('scéna nemá pohled');
  const surface = () =>
    drawSection(ed.model, facade.id).primitives.filter(
      (p) => p.kind === 'line' && p.source.role === 'povrchová šrafa',
    );
  return { ed, run, facade, surface };
}

describe(`${P}: šrafy na fasádě a v řezu`, () => {
  it(`${P}: Povrchové šrafy Skrytá na fasádě → obklad i tašky bez šraf`, () => {
    const e = editor();
    expect(e.surface().length).toBeGreaterThan(0);
    e.run('section.setLayerState', {
      sectionId: e.facade.id,
      layerId: treeLayerId('hatches.surface'),
      mode: 'hidden',
    });
    expect(e.surface()).toEqual([]);
  });

  it(`${P}: Šedá na fasádě → šrafy zůstanou, jiná barva; resetLayers vrátí styl`, () => {
    const e = editor();
    const colors = (): string[] => e.surface().map((p) => (p.kind === 'line' ? String(p.stroke.color) : ''));
    const before = colors();
    e.run('section.setLayerState', {
      sectionId: e.facade.id,
      layerId: treeLayerId('hatches'),
      mode: 'halftone',
    });
    expect(colors()).toHaveLength(before.length);
    expect(colors()).not.toEqual(before);
    e.run('section.resetLayers', { sectionId: e.facade.id });
    expect(colors()).toEqual(before);
    expect(e.ed.model.sections[e.facade.id]?.local.layerStates).toBeUndefined();
  });
});

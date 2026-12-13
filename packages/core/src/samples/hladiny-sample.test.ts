// Scéna hladiny (navrh-hladiny-kategorie H1, pokyn uživatele 2026-12-13): stavební řezy a řezy nábytku,
// v půdorysu kóta, výšková kóta a text – každá anotace má svou podkategorii stromu.
import { expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { layerCounts } from '../view/layer-counts.ts';
import { treeLayerId } from '../style/presets/layer-tree.ts';
import { buildSample, findSample } from './index.ts';

it('navrh-hladiny-kategorie H1 / pokyn uživatele 2026-12-13: ukázka kuchyně – 2 stavební řezy, 2 řezy nábytku, kóta, výšková kóta, text, 2 skříně', () => {
  const m = buildSample(findSample('hladiny')!, sequentialIds());
  const purposes = Object.values(m.sections)
    .filter((s) => s.kind === 'section')
    .map((s) => s.purpose ?? 'building')
    .sort();
  expect(purposes).toEqual(['building', 'building', 'furniture', 'furniture']);
  const storey = Object.values(m.views)[0]!.storeyId;
  const n = (key: string) => layerCounts(m, storey).get(treeLayerId(key)) ?? 0;
  expect([n('ann.dimensions'), n('ann.levels'), n('ann.texts'), n('furniture.cabinets')]).toEqual([
    1, 1, 1, 2,
  ]);
  expect([n('ann.sectionMarks.building'), n('ann.sectionMarks.furniture')]).toEqual([2, 2]);
});

it('navrh-hladiny-kategorie H1b: ukázka šedé – Desky šedě a Sloupy skryté jen v pohledu', () => {
  const m = buildSample(findSample('hladiny-sede')!, sequentialIds());
  const v = Object.values(m.views)[0]!;
  expect(v.local.layerStates?.[treeLayerId('walls.columns')]?.visible).toBe(false);
  const slabs = Object.values(m.display.layers).find((l) => l.key === 'slabs')!;
  expect(v.local.layerStates?.[slabs.id]?.halftone).toBe(true);
});

it('navrh-hladiny-kategorie H1b / pokyn uživatele 13. 12.: ukázka šedé – dvě uložené kombinace vrstev, pohled na výchozí stylu', () => {
  const m = buildSample(findSample('hladiny-sede')!, sequentialIds());
  const combos = Object.values(m.display.layerCombinations);
  const byName = (n: string) => combos.find((c) => c.name === n)!;
  const key = (k: string) => Object.values(m.display.layers).find((l) => l.key === k)!.id;
  expect(byName('Nábytek – stavba šedě').states[key('walls')]?.halftone).toBe(true);
  expect(byName('Nábytek – stavba šedě').states[key('doors')]?.halftone).toBe(true);
  expect(byName('Jen konstrukce').states[key('furniture')]?.visible).toBe(false);
  expect(byName('Jen konstrukce').states[key('ann')]?.visible).toBe(false);
  expect(Object.values(m.views)[0]!.layerCombinationId ?? null).toBeNull();
});

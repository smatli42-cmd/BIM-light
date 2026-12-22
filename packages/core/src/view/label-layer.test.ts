// Větev Popisky › Popisky nábytku (docs/navrh-editor-popisek.md 9/3, P4/5).
import { expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from './draw-view.ts';
import { treeLayerIdOf } from './item-layer.ts';

it('navrh-editor-popisek P4/5: vypnutá větev Popisky nábytku schová popisky nábytku, volné texty zůstanou', () => {
  const f = fixture();
  const storeyId = f.model.views[f.viewId]!.storeyId;
  const cabinet = f.run('cabinet.create', {
    ...{ storeyId, point: vec(1000, 2000), width: 600, height: 720, depth: 560, doors: 1 },
  })[0];
  const [label] = f.run('label.add', { elementIds: [cabinet] }) as [Id];
  const put = (shape: object) => f.run('draft.create', { storeyId, shape })[0] as Id;
  const text = put({ kind: 'text', at: vec(3000, 0), text: 'Volný text', height: 2.5 });
  const free = put({
    kind: 'label',
    tip: vec(0, 0),
    elbow: vec(500, 500),
    text: 'Volná popiska',
    height: 2.5,
  });
  const branch = Object.values(f.model.display.layers).find((l) => l.name === 'Popisky nábytku')!;
  expect(f.model.display.layers[branch.parentId!]?.name).toBe('Popisky');
  expect(treeLayerIdOf(f.model, label)).toBe(branch.id);
  expect(f.model.display.layers[treeLayerIdOf(f.model, free)!]?.name).toBe('Texty');
  const shown = () => {
    const ids = new Set(drawView(f.model, f.viewId).primitives.map((p) => p.source.elementId));
    return [label, text, free].map((id) => ids.has(id));
  };
  expect(shown()).toEqual([true, true, true]);
  f.run('view.setLayerState', { viewId: f.viewId, layerId: branch.id, visible: false });
  expect(shown()).toEqual([false, true, true]);
});

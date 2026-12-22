// Vrstvy Okna a Dveře ve 3D (STAV-okna-dvere 41): skrytá vrstva skryje jen tělesa svých výplní.
import { describe, expect, it } from 'vitest';
import { itemsOfKind, type Id } from '@bim-light/core';
import { kindsScene } from '../../../../packages/core/src/testing/kinds-scene.ts';
import { firstView3d } from '../testing/scene-3d.ts';
import { modelSolids } from './scene-model.ts';

describe('STAV-okna-dvere 41: vrstvy Okna a Dveře ve 3D', () => {
  it.each(['Okna', 'Dveře'])('STAV-okna-dvere 41: skrytá vrstva %s skryje ve 3D jen své výplně', (name) => {
    const f = kindsScene();
    const wall = itemsOfKind(f.model, 'wall')[1]?.id;
    const put = (template: string, offset: number) =>
      f.run('window.place', { wallId: wall, template, offset })[0] as Id;
    const window = put('okno-1k', 1500);
    const door = put('dvere-1k', 3500);
    const shown = () => {
      const ids = new Set(modelSolids(f.model, firstView3d(f.model)).map((s) => s.elementId));
      return [ids.has(window), ids.has(door)];
    };
    expect(shown()).toEqual([true, true]);
    const viewId = firstView3d(f.model).id;
    f.run('view3d.setLayerState', { viewId, layerId: f.layer(name), visible: false });
    expect(shown()).toEqual(name === 'Okna' ? [false, true] : [true, false]);
  });
});

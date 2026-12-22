// 3D okno bez prohlížeče: obsah scény s pamětí a grafická karta za ním (nálezy 55-1, 56-1) pro testy.
import type { Model, View3d } from '@bim-light/core';
import { MeshLambertMaterial } from 'three';
import { GpuScene } from '../view3d/gpu-scene.ts';
import { SceneCache, type SceneInput } from '../view3d/scene-cache.ts';
import { drawList, drawnOf } from './scene-snapshot.ts';

export const firstView3d = (m: Model): View3d => Object.values(m.views3d)[0] as View3d;

/** Scéna, do které jde poslat model po každé změně – jako otevřené 3D okno. */
export function scene3d() {
  const cache = new SceneCache();
  const gpu = new GpuScene(new MeshLambertMaterial());
  return {
    gpu,
    show(model: Model, more: Partial<SceneInput> = {}) {
      const view = firstView3d(model);
      const c = cache.build({
        model,
        view,
        openCabinets: false,
        edited: null,
        grey: '#cccccc',
        reveal: null,
        ...more,
      });
      gpu.setContent(c.solids, c.sheets, c.joints);
      return c;
    },
    drawn: () => drawnOf(gpu),
    list: () => drawList(gpu),
  };
}

/** Totéž postavené od nuly. */
export function freshList(model: Model, more: Partial<SceneInput> = {}): string[] {
  const s = scene3d();
  s.show(model, more);
  return s.list();
}

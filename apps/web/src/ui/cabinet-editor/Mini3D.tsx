// Malý 3D pohled v dlaždici editoru skříně i sestavy (připomínka uživatele 2026-12-19): tytéž tělesa s materiály
// a týž režim zobrazení jako plné 3D, kamera zepředu zleva, mírně shora. Plátno nebere myš – klik na dlaždici
// ji prohodí s velkým oknem. Velké a malé 3D nejsou nikdy vidět zároveň, takže stačí jeden kontext WebGL.
import { useEffect, useMemo, useRef } from 'preact/hooks';
import { Vector3 } from 'three';
import type { Session } from '../../session/session.ts';
import type { Solid } from '@bim-light/core/solids-3d';
import type { Viewer } from '../../view3d/viewer.ts';
import { useEditorViewer, useLook } from './Editor3D.tsx';

type Dir = { readonly x: number; readonly y: number };

/** Kamera zepředu zleva, mírně shora: `ex` je osa šířky, `ey` míří dozadu (rámec skříně / sestavy). */
export function frontAlong(v: Viewer, ex: Dir, ey: Dir, up = 0.35) {
  v.fit();
  v.rig.lookAlong(new Vector3(ey.x + 0.5 * ex.x, ey.y + 0.5 * ex.y, 0));
  const cam = v.rig.camera;
  cam.position.z += cam.position.distanceTo(v.rig.controls.target) * up;
  v.rig.controls.update();
  v.render();
}

export function Mini3D(p: {
  s: Session;
  /** Tělesa; počítají se znovu jen při změně modelu nebo `id`. */
  solids: () => readonly Solid[];
  id: string;
  ex: Dir;
  ey: Dir;
  /** Výška kamery (násobek vzdálenosti); chybí = mírně shora. */
  up?: number;
  sel: readonly string[];
  testid: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { viewer } = useEditorViewer(ref);
  const model = p.s.model;
  const solids = useMemo(p.solids, [model, p.id]);
  useLook(p.s, viewer);
  useEffect(() => {
    if (!viewer) return;
    viewer.setSolids(solids);
    frontAlong(viewer, p.ex, p.ey, p.up);
  }, [viewer, solids]);
  useEffect(() => void viewer?.setSelection(p.sel), [viewer, solids, p.sel.join()]);
  return <canvas ref={ref} class="cab-mini-3d" data-testid={p.testid} aria-hidden="true" />;
}

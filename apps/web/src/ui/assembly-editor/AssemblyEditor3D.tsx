// 3D pohled editoru sestavy (A5d): všechny kusy a společné díly sestavy v prohlížeči jako editor skříně (vzhled
// podle aktivního 3D pohledu projektu, otáčení myší); vybraný kus / díl zvýrazněný, klik vybere.
import { assemblyPickIds, cabinetFrame, type FurnitureAssembly } from '@bim-light/core';
import { useEffect, useRef } from 'preact/hooks';
import { Vector3 } from 'three';
import { assemblyPick } from '../../session/assembly-editor.ts';
import type { Session } from '../../session/session.ts';
import { useEditorViewer, useLook } from '../cabinet-editor/Editor3D.tsx';
import { setMainView } from '../cabinet-editor/main-view.ts';
import { cabinetSolids3d } from '../../view3d/cabinet-solids.ts';
import type { Viewer } from '../../view3d/viewer.ts';

/** Kamera zepředu zleva, mírně shora (jako editor skříně). */
function frontView(v: Viewer, ex: { x: number; y: number }, ey: { x: number; y: number }) {
  v.fit();
  v.rig.lookAlong(new Vector3(ey.x + 0.5 * ex.x, ey.y + 0.5 * ex.y, 0));
  const cam = v.rig.camera;
  cam.position.z += cam.position.distanceTo(v.rig.controls.target) * 0.35;
  v.rig.controls.update();
  v.render();
}

export function AssemblyEditor3D(p: { s: Session; a: FurnitureAssembly; win: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { viewer, error } = useEditorViewer(ref);
  const { s, a } = p;
  const model = s.model;
  const sel = assemblyPick(a.id);
  useLook(s, viewer);
  useEffect(() => {
    if (!viewer) return;
    const cabs = assemblyPickIds(model, a).flatMap((id) => model.cabinets?.[id] ?? []);
    viewer.setSolids(cabs.flatMap((c) => cabinetSolids3d(model, c)));
  }, [viewer, model, a]);
  useEffect(() => void viewer?.setSelection(sel ? [sel] : []), [viewer, model, sel]);
  const first = model.cabinets?.[a.memberIds[0] ?? ''];
  const fit = () => {
    if (!viewer || !first) return;
    const f = cabinetFrame(model, first);
    frontView(viewer, f.ex, f.ey);
  };
  useEffect(() => {
    if (!viewer) return;
    const off = setMainView(p.win, { zoom: () => undefined, fit, percent: () => null });
    s.changed('cursor');
    return off;
  }, [viewer, p.win]);
  useEffect(fit, [viewer]);
  if (error) return <p class="hint">{error}</p>;
  return (
    <canvas
      ref={ref}
      class="cab-editor-main"
      data-testid="asm-stage-3d"
      onContextMenu={(e) => e.preventDefault()}
    />
  );
}

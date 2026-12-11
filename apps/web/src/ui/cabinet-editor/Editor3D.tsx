// 3D pohled v editoru skříně (navrh-editor-skrine 2.2, připomínka uživatele 6): jen tato skříň, otáčení
// myší (prohlížeč 3D okna projektu), přepínač otevřených dvířek. Malý se klikem na štítek prohodí s velkým.
import { cabinetFrame, type Cabinet, type Model } from '@bim-light/core';
import { Vector3 } from 'three';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { cabinetSolids3d } from '../../view3d/cabinet-solids.ts';
import { cssVar } from '../../view3d/use-viewer.ts';
import { Viewer } from '../../view3d/viewer.ts';

function frontView(v: Viewer, m: Model, c: Cabinet) {
  v.fit();
  const f = cabinetFrame(m, c);
  v.rig.lookAlong(new Vector3(f.ey.x + 0.5 * f.ex.x, f.ey.y + 0.5 * f.ex.y, 0));
  const cam = v.rig.camera;
  cam.position.z += cam.position.distanceTo(v.rig.controls.target) * 0.35;
  v.rig.controls.update();
  v.render();
}

/** Prohlížeč na plátně: vznik, velikost podle okna, úklid. */
function useEditorViewer(canvas: { current: HTMLCanvasElement | null }) {
  const [viewer, setViewer] = useState<Viewer | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let v: Viewer;
    try {
      v = new Viewer(el, { background: cssVar('--paper') || '#ffffff', selection: cssVar('--accent') });
    } catch {
      setError('3D potřebuje WebGL – v tomto prohlížeči není dostupné.');
      return;
    }
    const resize = () => v.resize(el.clientWidth, el.clientHeight);
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    setViewer(v);
    return () => {
      observer.disconnect();
      v.dispose();
    };
  }, []);
  return { viewer, error };
}

/**
 * Malé 3D jako ostatní malé pohledy (připomínka uživatele 2026-12-11 / 4): krátký klik (bez tažení, do
 * 4 px) ho prohodí s velkým oknem, tažení otáčí.
 */
function useClickSwap(onSwap?: () => void) {
  const at = useRef<{ x: number; y: number } | null>(null);
  return {
    onPointerDown: (e: PointerEvent) =>
      void (at.current = e.button === 0 ? { x: e.clientX, y: e.clientY } : null),
    onPointerUp: (e: PointerEvent) => {
      const a = at.current;
      at.current = null;
      if (a && onSwap && Math.hypot(e.clientX - a.x, e.clientY - a.y) <= 4) onSwap();
    },
  };
}

export function Editor3D(p: { s: Session; c: Cabinet; main: boolean; onSwap?: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const swap = useClickSwap(p.main ? undefined : p.onSwap);
  const { viewer, error } = useEditorViewer(ref);
  const [open, setOpen] = useState(false);
  const model = p.s.model;
  useEffect(() => {
    if (!viewer) return;
    viewer.setSolids(cabinetSolids3d(model, p.c, open));
  }, [viewer, model, p.c, open]);
  // Kamera na čelo skříně (zepředu zleva, mírně shora) při otevření a po prohození velikosti okna.
  useEffect(() => void (viewer && frontView(viewer, model, p.c)), [viewer, p.main]);
  if (error) return <p class="hint">{error}</p>;
  return (
    <>
      <canvas
        ref={ref}
        class={p.main ? 'cab-editor-main' : 'cab-editor-small cab-editor-3d-small'}
        data-testid={p.main ? 'cab-editor-main-3d' : 'cab-editor-small-3d'}
        onContextMenu={(e) => e.preventDefault()}
        title={p.main ? undefined : 'Klik = do velkého okna, tažení otáčí'}
        {...swap}
      />
      <label class="cab-editor-open check" title="Dvířka otevřená o 90° na straně pantu, zásuvky povysunuté">
        <input
          type="checkbox"
          data-testid={p.main ? 'cab-3d-open' : 'cab-3d-open-small'}
          checked={open}
          onChange={(e) => setOpen(e.currentTarget.checked)}
        />
        otevřít dvířka
      </label>
    </>
  );
}

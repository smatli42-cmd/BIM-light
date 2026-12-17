// 3D pohled v editoru skříně (navrh-editor-skrine 2.2, připomínka uživatele 6): jen tato skříň, otáčení
// myší (prohlížeč 3D okna projektu), přepínač otevřených dvířek. Malý se klikem na štítek prohodí s velkým.
// Režim zobrazení (Materiály, Bílý model, Čárový, Skryté hrany, Skica) je režim aktivního 3D pohledu projektu
// – týž přepínač a příkaz view3d.setRenderMode jako v liště 3D (připomínka uživatele 2026-12-11 / 11).
import { cabinetFrame, type Cabinet, type Model } from '@bim-light/core';
import { Vector3 } from 'three';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { attachEditorKeys } from './editor-keys.ts';
import { setMainView } from './main-view.ts';
import { usePick3d } from './editor-3d-pick.ts';
import { pickedBoardsOf } from '../../session/cabinet-board.ts';
import { cabinetSolids3d } from '../../view3d/cabinet-solids.ts';
import { itemSolids3d } from '../../view3d/item-solids.ts';
import { active3d } from '../../view3d/state.ts';
import { RenderMode } from '../../view3d/Toolbar3D.tsx';
import { cssVar } from '../../view3d/use-viewer.ts';
import { Viewer } from '../../view3d/viewer.ts';

const SUN = { x: -0.3, y: -0.6, z: 0.75 };
const has3d = (s: Session) => Object.keys(s.model.views3d).length > 0;

/** Vzhled jako 3D okno projektu: režim aktivního 3D pohledu, barvy papíru a čar. */
function useLook(s: Session, viewer: Viewer | null) {
  const mode = has3d(s) ? active3d(s).renderMode : 'materials';
  const background = cssVar('--paper') || '#ffffff';
  const ink = cssVar('--ink') || '#1e1e1e';
  useEffect(
    () => viewer?.setLook({ mode, background, ink, shadows: false, sunDir: SUN }),
    [viewer, mode, background, ink],
  );
}

function frontView(v: Viewer, m: Model, c: Cabinet) {
  v.fit();
  const f = cabinetFrame(m, c);
  v.rig.lookAlong(new Vector3(f.ey.x + 0.5 * f.ex.x, f.ey.y + 0.5 * f.ex.y, 0));
  const cam = v.rig.camera;
  cam.position.z += cam.position.distanceTo(v.rig.controls.target) * 0.35;
  v.rig.controls.update();
  v.render();
}

/** Přiblíží kameru k cíli (k > 1 = blíž). */
function dolly(v: Viewer, k: number) {
  const { camera, controls } = v.rig;
  camera.position.sub(controls.target).divideScalar(k).add(controls.target);
  controls.update();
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

export function Editor3D(p: {
  s: Session;
  c: Cabinet;
  main: boolean;
  onSwap?: () => void;
  /** Pořadí okna, kterému spodní lišta řídí přiblížení (R7). */
  win?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const swap = useClickSwap(p.main ? undefined : p.onSwap);
  const { viewer, error } = useEditorViewer(ref);
  const [open, setOpen] = useState(false);
  const model = p.s.model;
  // Výběr dílce klikem ve velkém 3D (přepínač atyp-a1): dílce jako samostatná tělesa, vybrané zvýrazněné.
  const per = p.main;
  const pick = usePick3d(p.s, p.c, viewer, per);
  const sel = per ? pickedBoardsOf(p.c.id) : [];
  useLook(p.s, viewer);
  // Velké 3D: Ctrl+Z / Ctrl+Y / Delete jako ve 2D pohledech editoru (připomínka uživatele 11 – test chytil,
  // že s 3D ve velkém okně klávesy nefungovaly).
  useEffect(() => {
    const el = ref.current;
    return p.main && el ? attachEditorKeys(el, p.s, p.c.id) : undefined;
  }, [p.main, p.s, p.c.id]);
  useEffect(() => {
    if (!viewer) return;
    // Spotřebiče v přihrádkách skříně (připomínka uživatele 2026-12-14) s tělesy jako ve 3D modelu.
    const hosted = Object.values(model.items ?? {}).filter((it) => it.host?.cabinetId === p.c.id);
    viewer.setSolids([
      ...cabinetSolids3d(model, p.c, open, per),
      ...hosted.flatMap((it) => itemSolids3d(model, it)),
    ]);
  }, [viewer, model, p.c, open, per]);
  useEffect(() => void (per && viewer?.setSelection(sel)), [viewer, model, p.c, open, per, sel.join()]);
  // Spodní lišta podle makety okna (R7): přiblížení a celá skříň i ve velkém 3D.
  useEffect(() => {
    if (!viewer || p.win === undefined) return;
    const off = setMainView(p.win, {
      zoom: (k) => dolly(viewer, k),
      fit: () => frontView(viewer, p.s.model, p.s.model.cabinets[p.c.id] ?? p.c),
      percent: () => null,
    });
    p.s.changed('cursor');
    return off;
  }, [viewer, p.win, p.s, p.c.id]);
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
        {...(per ? pick : swap)}
      />
      <div class="cab-editor-open">
        {p.main && has3d(p.s) && <RenderMode s={p.s} />}
        <label class="check" title="Dvířka otevřená o 90° na straně pantu, zásuvky povysunuté">
          <input
            type="checkbox"
            data-testid={p.main ? 'cab-3d-open' : 'cab-3d-open-small'}
            checked={open}
            onChange={(e) => setOpen(e.currentTarget.checked)}
          />
          otevřít dvířka
        </label>
      </div>
    </>
  );
}

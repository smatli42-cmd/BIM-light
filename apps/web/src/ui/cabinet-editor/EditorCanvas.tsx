// Plátno editoru skříně (navrh-editor-skrine 2.2, E1): čelo, svislý řez nebo půdorys skříně (vykreslení
// editor-paint.ts); zvolený dílec je zvýrazněný.
// Velké plátno: klik vybere část (session/cabinet-editor-pick.ts), kolečko přiblíží. Malé: klik ho prohodí
// s velkým.
import { EDITOR_SCALE } from '@bim-light/core';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Viewport } from '../../canvas/viewport.ts';
import { PX_PER_PAPER_MM } from '../../render/primitives.ts';
import { onDrawingFontLoaded } from '../../render/drawing-font.ts';
import { resetAutoDimPick } from '../../session/cabinet-auto-dims.ts';
import { resetDimTool } from '../../session/cabinet-dim-tool.ts';
import { resetFaceTool } from '../../session/cabinet-face-tool.ts';
import { flag } from '../../flags.ts';
import type { Session } from '../../session/session.ts';
import type { DimMove } from './dim-drive.ts';
import { DimInput } from './DimInput.tsx';
import { DimMoveMenu } from './DimMoveMenu.tsx';
import { fit, type EditorViewKind } from './editor-drawing.ts';
import { attachEditorInput } from './editor-host.ts';
import type { Ui } from './editor-input.ts';
import { attachEditorKeys } from './editor-keys.ts';
import { paintView } from './editor-paint.ts';
import type { DimLabel } from './front-overlay.ts';
import { setMainView } from './main-view.ts';

export type { EditorViewKind } from './editor-drawing.ts';

/** Jak se plátno kreslí a přibližuje; vstup (klik, tahy, kóty) je vždy stejný. */
export interface Look {
  viewport(): Viewport;
  /** Celá skříň i s kótami do okna. */
  fit(v: Viewport): void;
  /** Výřez se má po změně skříně znovu přizpůsobit (uživatel s ním nehýbal). */
  stale?(v: Viewport): boolean;
  /** Vykreslí pohled, vrátí čísla kót pro klik. */
  paint(canvas: HTMLCanvasElement, v: Viewport, ui: Ui): DimLabel[];
}

const coreLook = (s: Session, id: string, kind: EditorViewKind): Look => ({
  viewport: () => new Viewport(),
  fit: (v) => fit(v, s.model, id, kind),
  paint: (canvas, v, ui) => paintView(canvas, s, v, id, kind, ui),
});

function fitCanvas(canvas: HTMLCanvasElement, v: Viewport) {
  const ratio = window.devicePixelRatio || 1;
  const { width, height } = canvas.getBoundingClientRect();
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  v.resize(width, height);
}

/** Ohlásí velký pohled spodní liště: přiblížení a celá skříň (R7). */
const announce = (win: number, v: Viewport, redraw: () => void, refit: () => void) =>
  setMainView(win, {
    zoom: (k) => (v.zoomAt({ x: v.width / 2, y: v.height / 2 }, k), redraw()),
    fit: () => (refit(), redraw()),
    percent: () => (v.s * EDITOR_SCALE) / PX_PER_PAPER_MM,
  });

function attach(
  canvas: HTMLCanvasElement,
  s: Session,
  id: string,
  kind: EditorViewKind,
  main: boolean,
  ui: Ui,
  look: Look,
  win?: number,
) {
  const v = look.viewport();
  let frame = 0;
  let fitted = false;
  const schedule = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (!fitted || (!ui.drag && look.stale?.(v))) look.fit(v);
      fitted = true;
      ui.labels = look.paint(canvas, v, ui);
    });
  };
  const resize = () => (fitCanvas(canvas, v), (fitted = false), schedule());
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  // Pohyb kurzoru kresbu nemění (R7: číslo polohy ukazuje jen spodní lišta).
  const still = flag('rozhrani-editory');
  const off = s.subscribe((what) => !(still && what === 'cursor') && schedule());
  const offFont = onDrawingFontLoaded(schedule);
  const offKeys = main ? attachEditorKeys(canvas, s, id) : () => undefined;
  const offMouse = attachEditorInput(canvas, s, id, kind, main, v, ui, schedule);
  const offView = win !== undefined ? announce(win, v, schedule, () => (fitted = false)) : () => undefined;
  return () => {
    offView();
    cancelAnimationFrame(frame);
    offMouse();
    observer.disconnect();
    off();
    offFont();
    offKeys();
    if (main) {
      resetDimTool();
      resetFaceTool();
      resetAutoDimPick();
    }
  };
}

/** Plátno jednoho pohledu editoru; malé (main = false) se klikem prohodí s velkým (`onSwap`). */
export function EditorCanvas(p: {
  s: Session;
  id: string;
  kind: EditorViewKind;
  main: boolean;
  onSwap?: () => void;
  /** Jiné vykreslení téhož pohledu (velká kresba podle makety – stage-look.ts); chybí = kresba z jádra. */
  look?: Look;
  /** Pořadí okna, kterému spodní lišta řídí přiblížení (jen velká kresba podle makety, R7). */
  win?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [dim, setDim] = useState<DimLabel | null>(null);
  const [move, setMove] = useState<DimMove | null>(null);
  const ui = useRef<Ui>({ labels: [], onDim: setDim, onMove: setMove, cut: null, hover: null });
  useEffect(
    () =>
      ref.current
        ? attach(
            ref.current,
            p.s,
            p.id,
            p.kind,
            p.main,
            ui.current,
            p.look ?? coreLook(p.s, p.id, p.kind),
            p.win,
          )
        : undefined,
    [p.s, p.id, p.kind, p.main, p.look, p.win],
  );
  const canvas = (
    <canvas
      ref={ref}
      class={p.main ? 'drawing cab-editor-main' : 'drawing cab-editor-small'}
      data-testid={p.main ? 'cab-editor-main' : `cab-editor-small-${p.kind}`}
      title={p.main ? undefined : 'Klik: prohodit s velkým pohledem'}
      onClick={p.main ? undefined : p.onSwap}
      tabIndex={p.main ? 0 : -1}
      onContextMenu={(e) => e.preventDefault()}
    />
  );
  if (!p.main) return canvas;
  return (
    <>
      {canvas}
      {dim && <DimInput s={p.s} id={p.id} view={p.kind} l={dim} done={() => setDim(null)} />}
      {move && (
        <DimMoveMenu
          s={p.s}
          id={p.id}
          m={move}
          onPick={(l) => (setMove(null), setDim(l))}
          done={() => setMove(null)}
        />
      )}
    </>
  );
}

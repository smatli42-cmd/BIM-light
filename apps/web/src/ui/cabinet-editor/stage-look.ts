// Velká kresba editoru skříně podle schválené makety okna (R7 A): skříň sama se
// kreslí jako obrázek pod plátnem (EditorStage.tsx – stejné tvary jako v panelu), průhledné plátno nad ním drží
// vstup a to, co patří k práci: výběr dílce, vlastní kóty, zámky, čáru řezu a pomůcky nástrojů.
import { editorElementIds, userDims, viewMap, type Cabinet, type Model } from '@bim-light/core';
import { drawDrawing, type RenderContext } from '../../render/primitives.ts';
import { cutCabinet } from '../../session/cabinet-cut.ts';
import type { Session } from '../../session/session.ts';
import type { Place } from '../cabinet-panel/elevation-pic.tsx';
import type { Rect } from '../cabinet-panel/elevation.ts';
import { boardDragOn } from './board-drag.ts';
import { paintDimLocks } from './dim-drive.ts';
import { paintEditorAids } from './editor-aids.ts';
import { drawingOf, type EditorViewKind } from './editor-drawing.ts';
import type { Ui } from './editor-input.ts';
import { paintCutLine, paintPickedBoards, publishDims } from './editor-paint.ts';
import type { Look } from './EditorCanvas.tsx';
import { localMarks, type DimLabel } from './front-overlay.ts';
import { paintLegDims } from './leg-drag.ts';
import { LocalViewport, ptPx } from './local-viewport.ts';
import { paintUserDims } from './user-dim-overlay.ts';
import { dimLabels, viewDims } from './view-dims.ts';
import { boxOf } from './view-shapes.ts';

/** Co obrázek pod plátnem potřebuje vědět. */
export interface Stage {
  readonly at: Place;
  /** Velikost plátna v bodech. */
  readonly w: number;
  readonly h: number;
  /** Během tahu dílce bez kót. */
  readonly dims: boolean;
}

/** Obálka kresby v mm vlastní soustavy: skříň s lištami a vlastní kóty (celkové kóty jdou až za ně). */
export function stageBox(m: Model, c: Cabinet, kind: EditorViewKind): Rect {
  const map = viewMap(m, c, kind);
  const b = boxOf(c, kind);
  const pts = userDims(m, c, kind).flatMap((d) =>
    d.dir === 'h'
      ? [map.from({ x: d.a.x, y: d.at }), map.from({ x: d.b.x, y: d.at })]
      : [map.from({ x: d.at, y: d.a.y }), map.from({ x: d.at, y: d.b.y })],
  );
  const [xs, zs] = [pts.map((p) => p.x), pts.map((p) => p.y)];
  return {
    x0: Math.min(b.x0, ...xs),
    x1: Math.max(b.x1, ...xs),
    z0: Math.min(b.z0, ...zs),
    z1: Math.max(b.z1, ...zs),
  };
}

/** Spotřebiče v přihrádkách kreslí jádro (stejně jako v pohledu a řezu modelu). */
function paintHosted(
  ctx: CanvasRenderingContext2D,
  v: LocalViewport,
  s: Session,
  c: Cabinet,
  kind: EditorViewKind,
) {
  const ids = new Set(editorElementIds(s.model, c.id).filter((id) => id !== c.id));
  const d = drawingOf(s.model, c.id, kind);
  // Počet prvků kresby z jádra (testy podle něj poznají vykreslený pohled a přibylý spotřebič).
  ctx.canvas.dataset['primitives'] = String(d?.primitives.length ?? 0);
  if (!d || !ids.size) return;
  const r: RenderContext = { ctx, v, pens: s.model.display.penTable, scale: d.scale, paper: s.paper };
  drawDrawing(r, { ...d, primitives: d.primitives.filter((p) => ids.has(p.source.elementId ?? '')) });
}

function paintStage(
  canvas: HTMLCanvasElement,
  v: LocalViewport,
  s: Session,
  c: Cabinet,
  kind: EditorViewKind,
  ui: Ui,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];
  const ratio = globalThis.devicePixelRatio || 1;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, v.width, v.height);
  paintHosted(ctx, v, s, c, kind);
  const labels: DimLabel[] = [];
  if (!boardDragOn()) {
    const at = { x: v.ox, y: v.oy, k: v.s };
    labels.push(...dimLabels(viewDims(s.model, c, kind, stageBox(s.model, c, kind)), at, ptPx()));
    labels.push(...paintUserDims(ctx, v, s.model, c, kind, ui.hover));
    labels.push(...paintLegDims(ctx, v, s.model, c, kind));
    paintDimLocks(ctx, c, labels);
  }
  if (kind === 'plan') paintCutLine(canvas, ctx, v, s.model, cutCabinet(c), ui.cut);
  publishDims(canvas, labels);
  if (kind === 'front') canvas.dataset['local'] = JSON.stringify(localMarks(v, s.model, c));
  paintEditorAids(ctx, v, s, c, kind, ui);
  paintPickedBoards(ctx, v, s.model, c.id, kind);
  return labels;
}

/** Vykreslení velkého pohledu; `show` dostane umístění obrázku po každé změně výřezu. */
export function stageLook(s: Session, id: string, kind: EditorViewKind, show: (st: Stage) => void): Look {
  const cabinet = () => s.model.cabinets?.[id];
  return {
    viewport: () => new LocalViewport(),
    fit: (v) => {
      const c = cabinet();
      if (c) (v as LocalViewport).fitBox(stageBox(s.model, c, kind));
    },
    stale: (v) => (v as LocalViewport).untouched(),
    paint: (canvas, view, ui) => {
      const v = view as LocalViewport;
      const c = cabinet();
      if (!c) return [];
      v.follow(s.model, c, kind);
      const u = ptPx();
      show({ at: v.place(), w: v.width / u, h: v.height / u, dims: !boardDragOn() });
      return paintStage(canvas, v, s, c, kind, ui);
    },
  };
}

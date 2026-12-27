// Malý pohled kusu, který kreslí jádro (lamely, profily, stůl): celý kus do rámečku, vlasové čáry a čára podlahy přímo
// pod ním, bez kót – stejně jako malé pohledy podle makety (výkres kusu 27. 12. 2026 / 4 a 5).
import {
  boxOutline,
  cabinetBox,
  cabinetFrame,
  editorBoardRects,
  type Drawing,
  type Model,
  type Vec2,
} from '@bim-light/core';
import { Viewport } from '../../canvas/viewport.ts';
import { PAPER_BG } from '../../render/paper.ts';
import { drawDrawing } from '../../render/primitives.ts';
import { cutCabinet } from '../../session/cabinet-cut.ts';
import type { Session } from '../../session/session.ts';
import { drawingOf, type EditorViewKind } from './editor-drawing.ts';
import type { Look } from './EditorCanvas.tsx';

/** Okraj obrázku (px), stejný jako u malých pohledů z makety. */
const PAD = 8;
const FLOOR = '#8a94a6';

/** Kresba bez kót: v malém obrázku nejsou čitelné a zmenšily by kus. */
export const thumbDrawing = (d: Drawing): Drawing => ({
  ...d,
  primitives: d.primitives.filter((p) => !p.source.dimensionId),
});

/** Obrysy, které se musí do obrázku vejít. */
function outline(m: Model, id: string, kind: EditorViewKind): Vec2[] {
  const c = m.cabinets[id];
  if (!c) return [];
  return kind === 'plan'
    ? boxOutline(cabinetFrame(m, c), cabinetBox(c))
    : editorBoardRects(m, cutCabinet(c), kind).flatMap((r) => r.ring);
}

/** Výška podlahy v pohledu; null = kus visí nebo jde o půdorys. */
export function floorAt(m: Model, id: string, kind: EditorViewKind): number | null {
  const c = m.cabinets[id];
  return !c || kind === 'plan' || c.elevation > 0 ? null : cabinetFrame(m, c).z0 - c.elevation;
}

export const thumbLook = (s: Session, id: string, kind: EditorViewKind): Look => ({
  viewport: () => new Viewport(),
  fit: (v) => {
    const pts = outline(s.model, id, kind);
    const floor = floorAt(s.model, id, kind);
    const ys = [...pts.map((p) => p.y), ...(floor === null ? [] : [floor])];
    const xs = pts.map((p) => p.x);
    if (xs.length) v.zoomToBox(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), PAD);
  },
  stale: () => true,
  paint: (canvas, v) => {
    const ctx = canvas.getContext('2d');
    const d = drawingOf(s.model, id, kind);
    if (!ctx || !d) return [];
    canvas.dataset['primitives'] = String(d.primitives.length);
    const ratio = globalThis.devicePixelRatio || 1;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = PAPER_BG[s.paper];
    ctx.fillRect(0, 0, v.width, v.height);
    const floor = floorAt(s.model, id, kind);
    if (floor !== null) {
      const y = v.toScreen({ x: 0, y: floor }).y;
      ctx.strokeStyle = FLOOR;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(v.width, y);
      ctx.stroke();
    }
    const pens = s.model.display.penTable;
    drawDrawing({ ctx, v, pens, scale: d.scale, paper: s.paper, hairline: true }, thumbDrawing(d));
    return [];
  },
});

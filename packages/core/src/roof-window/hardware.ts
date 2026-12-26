// Kování střešního okna (pokyn uživatele 2026-12-26): kyvné okno s ovládáním nahoře má madlo přes šířku křídla, okno
// s ovládáním dole kličku na spodním profilu, výlez otvíraný do strany kličku proti závěsům. Tvary i místa jsou
// společné s oknem ve stěně (window/hardware-solids.ts).
import { turnsSideways } from '../panel-grid/types.ts';
import { topBar } from '../window/handle-mesh.ts';
import type { HandlePanel } from '../window/handle-spot.ts';
import { hardwareParts, hardwarePieces, type HardwarePiece } from '../window/hardware-solids.ts';
import { viewedType } from '../window/outline.ts';
import type { FillBody } from '../window/prisms.ts';
import { rectPolygon } from '../window/shape.ts';
import type { FillMap } from '../window/solid-geom.ts';
import type { FillPart } from '../window/solids.ts';
import type { WindowType } from '../window/types.ts';
import { SASH_DEPTH } from './parts.ts';

/** Kusy kování křídla `p`, jehož vnitřní líc je v hloubce `v`. */
export function roofHardwarePieces(
  t: WindowType,
  p: HandlePanel,
  mirror: boolean,
  v: number,
): HardwarePiece[] {
  const faces = { inner: v, outer: v };
  const list = hardwarePieces(t, [p], mirror, () => faces);
  const [first] = list;
  if (!first || t.roof?.control !== 'top' || turnsSideways(p.panel.op)) return list;
  // Madlo na horním profilu místo kličky: přes celou šířku skla.
  const length = Math.round(p.rect.x1 - p.rect.x0 - 2 * t.frame.sash);
  return topBar(length).map((mesh) => ({ ...first, mesh }));
}

export function roofHardware(body: FillBody, map: FillMap): FillPart[] {
  const { type: t, width: w, height: h } = body;
  const grid = viewedType(t, body.fill.mirror, w, h).grid;
  if (grid.kind !== 'panel') return [];
  const f = t.frame.width;
  const rect = { x0: f, z0: f, x1: w - f, z1: h - f };
  const p: HandlePanel = { rect, polygon: rectPolygon(rect), panel: grid };
  return hardwareParts(roofHardwarePieces(t, p, body.fill.mirror, SASH_DEPTH), map);
}

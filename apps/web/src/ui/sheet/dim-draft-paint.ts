// Rozdělaná kóta v editoru razítka a v okně Editoru 2D: od prvního bodu živá kóta ke kurzoru (pokyn uživatele
// 2026-12-31), od dvou bodů nová kóta nesená na myši; vybrané body plnou tečkou barvou výběru.
import { drawBlockDim, drawFramePreview, type DimFrame } from '@bim-light/core';
import { AUX, drawSnapMarker, SELECT } from '../../render/overlay.ts';
import { drawPrimitive, type RenderContext } from '../../render/primitives.ts';
import type { Session } from '../../session/session.ts';
import type { BlockDims } from './block-dims-input.ts';

export function paintDimDraft(r: RenderContext, s: Session, b: DimFrame, dims: BlockDims) {
  const [draft, live] = [dims.draft(), dims.live()];
  const prims = draft
    ? drawBlockDim(s.model, b, { ...draft, id: 'náhled' })
    : live
      ? drawFramePreview(s.model, live)
      : [];
  for (const p of prims) drawPrimitive(r, p, AUX);
  r.ctx.fillStyle = SELECT;
  for (const k of dims.picks) {
    const q = r.v.toScreen(k.at);
    r.ctx.beginPath();
    r.ctx.arc(q.x, q.y, 4, 0, Math.PI * 2);
    r.ctx.fill();
  }
  const mark = dims.hoverMark();
  if (mark) drawSnapMarker(r.ctx, r.v.toScreen(mark.point), mark.label);
}

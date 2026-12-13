// Vykreslení editoru razítka (V3): stůl, bílý papír razítka, jeho 2D kresba s vyplněnými poli (nebo názvy
// polí), logo, prázdná pole zvýrazněná (jen obrazovka), obdélník loga, pomocné kóty (modře – na výkres nejdou)
// a náhled kreslení. Kresba je z jádra.
import {
  blockOnSheet,
  blockRefPoint,
  type BlockDimRef,
  drawBlockDim,
  drawPaperDraft,
  infoValue,
  sheetLook,
  textBox,
  titleBlockLogo,
  type Primitive,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { PAPER_BG } from '../../render/paper.ts';
import { AUX, SELECT } from '../../render/overlay.ts';
import { drawDrawing, drawPrimitive, type RenderContext } from '../../render/primitives.ts';
import type { BlockInput } from './block-input.ts';
import { paintImages } from './paper-images.ts';
import { drawSnapMark } from '../section/snap-mark.ts';

/** Barvy obrazovky (ne výkresu): stůl, prázdné pole, obdélník loga. */
const SCREEN = {
  desk: '#8d949c',
  empty: 'rgba(255, 196, 0, 0.35)',
  logo: '#1a73e8',
  frame: '#9aa0a6',
} as const;

function screenRect(input: BlockInput, r: { x: number; y: number; w: number; h: number }) {
  const a = input.v.toScreen({ x: r.x, y: r.y + r.h });
  return { x: a.x, y: a.y, w: r.w * input.v.s, h: r.h * input.v.s };
}

/** Prázdná pole: žlutý podklad pod textem (jen na obrazovce, nikdy na výkrese). */
function paintEmpty(ctx: CanvasRenderingContext2D, input: BlockInput) {
  ctx.fillStyle = SCREEN.empty;
  for (const d of input.draft.items()) {
    const sh = d.shape;
    if (sh.kind !== 'text' || !input.empty(d)) continue;
    const box = textBox({ ...sh, text: input.text(d) || sh.text }, 1);
    const pts = box.map((q) => input.v.toScreen(q));
    ctx.beginPath();
    pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
    ctx.closePath();
    ctx.fill();
  }
}

function paintLogo(ctx: CanvasRenderingContext2D, s: Session, input: BlockInput) {
  const l = input.logo
    ? {
        x: Math.min(input.logo.from.x, input.logo.to.x),
        y: Math.min(input.logo.from.y, input.logo.to.y),
        w: Math.abs(input.logo.to.x - input.logo.from.x),
        h: Math.abs(input.logo.to.y - input.logo.from.y),
      }
    : titleBlockLogo(s.model, input.blockId);
  if (!l) return;
  const src = infoValue(s.model, 'officeLogo');
  if (src && !input.logo) paintImages(ctx, input.v, [{ rect: l, src }]);
  const r = screenRect(input, l);
  ctx.strokeStyle = SCREEN.logo;
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 3]);
  ctx.strokeRect(r.x, r.y, r.w, r.h);
  ctx.setLineDash([]);
  if (!src) {
    ctx.fillStyle = SCREEN.logo;
    ctx.font = '12px sans-serif';
    ctx.fillText('logo', r.x + 4, r.y + 14);
  }
}

/** Náhled razítka na listu (V3b): papír a obrys rámečku, razítko vpravo dole – jen obrazovka. */
function paintSheetPreview(ctx: CanvasRenderingContext2D, s: Session, input: BlockInput) {
  if (!input.preview) return;
  const r = blockOnSheet(input.preview, input.size());
  const paper = screenRect(input, r.paper);
  ctx.fillStyle = PAPER_BG[s.paper];
  ctx.fillRect(paper.x, paper.y, paper.w, paper.h);
  const f = screenRect(input, r.frame);
  ctx.strokeStyle = SCREEN.frame;
  ctx.lineWidth = 1;
  ctx.strokeRect(f.x, f.y, f.w, f.h);
}

const isText = (s: Session, r: BlockDimRef | undefined) =>
  r?.kind === 'draft' && s.model.drafts[r.draftId]?.shape.kind === 'text';

/** Pomocné kóty razítka, vybraná kóta, náhled nové kóty a vybrané body nástroje Kóta. */
function paintDims(r: RenderContext, s: Session, input: BlockInput) {
  const b = s.model.titleBlocks[input.blockId];
  if (!b) return;
  input.dims.check();
  for (const d of Object.values(b.dims ?? {}))
    for (const p of drawBlockDim(s.model, b, d))
      drawPrimitive(r, p, d.id === input.dims.selected ? SELECT : AUX);
  const preview = input.mode === 'dim' ? input.dims.draft() : null;
  if (preview)
    for (const p of drawBlockDim(s.model, b, { ...preview, id: 'náhled' })) drawPrimitive(r, p, AUX);
  r.ctx.fillStyle = AUX;
  for (const k of input.dims.picks) {
    const q = input.v.toScreen(k.at);
    r.ctx.beginPath();
    r.ctx.arc(q.x, q.y, 4, 0, Math.PI * 2);
    r.ctx.fill();
  }
  const h = input.mode === 'dim' ? input.dims.hover : null;
  if (!h) return;
  // Značka na bodě, na který se kóta doopravdy naváže (u čáry její bližší konec).
  const ref = h.refs[0];
  const at = (b && ref && blockRefPoint(s.model, b, ref)) ?? h.at;
  const snap = input.dims.snapRes;
  const same = snap?.snapped && Math.hypot(snap.point.x - at.x, snap.point.y - at.y) < 1e-6;
  const label = ref?.kind === 'edge' ? 'okraj razítka' : isText(s, ref) ? 'vložný bod textu' : 'konec čáry';
  drawSnapMark(r, input.v, at, same && snap ? snap : { point: at, label, snapped: true });
}

/** Celý editor razítka na plátno. */
export function paintBlock(ctx: CanvasRenderingContext2D, s: Session, input: BlockInput) {
  const v = input.v;
  ctx.fillStyle = SCREEN.desk;
  ctx.fillRect(0, 0, v.width, v.height);
  const z = input.size();
  if (input.preview) paintSheetPreview(ctx, s, input);
  const page = screenRect(input, { x: 0, y: 0, w: z.w, h: z.h });
  ctx.fillStyle = PAPER_BG[s.paper];
  ctx.fillRect(page.x, page.y, page.w, page.h);
  paintEmpty(ctx, input);
  const look = sheetLook(s.model.display);
  const prims: Primitive[] = input.draft
    .items()
    .flatMap((d) => drawPaperDraft(s.model, d, look, { x: 0, y: 0 }, input.text(d)));
  const r: RenderContext = {
    ctx,
    v,
    pens: s.model.display.penTable,
    paper: s.paper,
    hairline: !s.screen.trueWeight,
    scale: 1,
  };
  drawDrawing(r, { scale: 1, primitives: prims });
  paintLogo(ctx, s, input);
  paintDims(r, s, input);
  input.draft.overlay(r, (d) => input.text(d));
}

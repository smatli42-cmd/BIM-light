// Náhled 2D kresby na papíře (PaperDraft, paper-draft.ts): kreslení, úpravy, úchyty a zvýraznění výběru,
// pomocné čáry, značka přichycení a okno výběru – oddělené od obsluhy myši (základ 33, velikost souborů).
import { drawPaperDraft, sheetLook, translateShape, type DraftItem } from '@bim-light/core';
import { drawEditPreview } from '../../render/draft-edit-overlay.ts';
import { AUX, drawGuideLines, drawSelectBox, drawSnapMarker } from '../../render/overlay.ts';
import type { RenderContext } from '../../render/primitives.ts';
import { snapLabel } from '../../interaction/tools/wall-chain.ts';
import type { PaperDraft } from './paper-draft.ts';
import { drawSelection, drawToolPreview } from './paper-overlay.ts';

/** Náhled kreslení, značka přichycení, zvýraznění a úchyty vybrané kresby. */
export function drawPaperDraftOverlay(
  pd: PaperDraft,
  r: RenderContext,
  text: (d: DraftItem) => string | undefined,
) {
  const m = pd.s.model;
  const look = sheetLook(m.display);
  const mine = new Set(pd.items().map((d) => d.id));
  const sel = pd.s.selection.drafts.flatMap((id) => (mine.has(id) && m.drafts[id] ? [m.drafts[id]] : []));
  const pr = pd.press;
  const body = pr?.kind === 'body' && pr.moved ? pr : null;
  const at = (d: DraftItem): DraftItem => {
    const g = pd.grip;
    if (g && g.id === d.id)
      return (
        pd.s.editor.preview('draft.setVertex', { draftId: d.id, index: g.index, point: g.at })?.drafts[
          d.id
        ] ?? d
      );
    return body?.ids.includes(d.id) ? { ...d, shape: translateShape(d.shape, body.vector) } : d;
  };
  drawSelection(r, m, look, sel, {
    shown: at,
    text,
    grips: pd.s.tool.id === 'select',
    toScreen: (p) => pd.v.toScreen(p),
  });
  const t = pd.tool;
  if (t) drawToolPreview(r, m, look, t, pd.coreOwner);
  drawEditPreview(
    r,
    pd.edit,
    (q) => pd.v.toScreen(q),
    (d) => drawPaperDraft(m, d, look, { x: 0, y: 0 }, text(d)),
  );
  drawGuideLines(r.ctx, (p) => pd.v.toScreen(p), pd.visibleGuides());
  const bodyAt =
    pr?.kind === 'body' && pr.moved ? { x: pr.ref.x + pr.vector.x, y: pr.ref.y + pr.vector.y } : null;
  const mark = pd.grip?.at ?? bodyAt ?? t?.cur;
  const sn = pd.snapRes;
  if (mark && (t || pd.grip || bodyAt) && sn?.snap) drawSnapMarker(r.ctx, pd.v.toScreen(mark), snapLabel(sn));
  if (pr?.kind === 'box' && pr.moved) {
    r.ctx.strokeStyle = AUX;
    drawSelectBox(r.ctx, { a: pr.a, b: pr.b, crossing: pr.b.x < pr.a.x });
  }
}

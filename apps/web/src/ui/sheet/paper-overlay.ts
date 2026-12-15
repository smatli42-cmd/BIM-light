// Kreslení pomůcek 2D kresby na papíře (PaperDraft): zvýraznění a úchyty výběru, náhled kreslené položky.
// Stejné funkce jako půdorys (drawGrips, drawPrimitive se SELECT / AUX); jen přenesené z paper-draft.ts.
import { drawMarked } from '../../render/highlight.ts';
import {
  draftGrips,
  drawPaperDraft,
  type DraftItem,
  type DraftOwner,
  type Model,
  type Vec2,
} from '@bim-light/core';
import type { SheetLook } from '@bim-light/core';
import type { DraftEngine } from '../../interaction/tools/draft/draft-engine.ts';
import { AUX, drawGrips } from '../../render/overlay.ts';
import { drawPrimitive, type RenderContext } from '../../render/primitives.ts';

/** Vybrané položky zvýrazněné (v náhledu tahu `shown`), s úchyty při nástroji Výběr. */
export function drawSelection(
  r: RenderContext,
  m: Model,
  look: SheetLook,
  sel: readonly DraftItem[],
  o: {
    shown: (d: DraftItem) => DraftItem;
    text: (d: DraftItem) => string | undefined;
    grips: boolean;
    toScreen: (p: Vec2) => Vec2;
  },
) {
  for (const d of sel) {
    const shown = o.shown(d);
    for (const p of drawPaperDraft(m, shown, look, { x: 0, y: 0 }, o.text(shown))) drawMarked(r, p, 'select');
  }
  if (o.grips)
    drawGrips(
      r.ctx,
      sel.flatMap((d) => draftGrips(d).map((q) => ({ end: 'vertex', at: o.toScreen(q) }))),
    );
}

/** Náhled právě kreslené položky (pero a typ čáry nástroje). */
export function drawToolPreview(
  r: RenderContext,
  m: Model,
  look: SheetLook,
  t: DraftEngine,
  owner: DraftOwner,
) {
  const shape = t.previewShape();
  if (!shape) return;
  const item: DraftItem = {
    id: 'náhled',
    owner,
    shape,
    pen: t.d.pen,
    lineType: t.d.lineType,
    color: null,
    annotationLayerId: '',
    locked: false,
  };
  for (const p of drawPaperDraft(m, item, look, { x: 0, y: 0 })) drawPrimitive(r, p, AUX);
}

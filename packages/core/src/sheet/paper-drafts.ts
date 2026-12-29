// 2D kresba na papíře (výkresy V3): položky s vlastníkem výkres nebo razítko se kreslí v mm papíru (měřítko 1)
// stejnou funkcí jako v půdorysu a řezu (drawDraft, základ 22). Papír nemá pohled ani styl: pero, typ čáry
// a barva jsou položky (patro 1), barva bez vlastní = barva listu z grafiky výkresového listu (look.ts).
import type { Primitive } from '../drawing/primitives.ts';
import { drawDraft } from '../drafting/draw.ts';
import { draftInRect, drawnDraft } from '../drafting/pick.ts';
import type { Rect } from '../selection/rect.ts';
import { translateShape } from '../drafting/transform.ts';
import { draftLineOf } from '../drafting/layer-line.ts';
import { draftOwnerId, type DraftItem } from '../drafting/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { TEXT_DEFAULTS } from '../style/text-settings.ts';
import type { ResolvedEffect } from '../style/types.ts';
import type { SheetLook } from './look.ts';

/** Vlastník kresby bez pohledu: výkres, razítko, blok Editoru 2D. */
export type PaperKind = 'sheet' | 'titleBlock' | 'block';

/** Položky kresby vlastníka (výkres / razítko / blok), šrafy pod čarami. */
export function paperDrafts(m: Model, kind: PaperKind, id: Id): DraftItem[] {
  const order = (d: DraftItem) => (d.shape.kind === 'hatch' ? 0 : 1);
  return Object.values(m.drafts ?? {})
    .filter((d) => d.owner.kind === kind && draftOwnerId(d.owner) === id)
    .sort((a, b) => order(a) - order(b));
}

/** Výběr rámečkem na papíře (mm, text měřítko 1): zleva doprava celé položky, zprava doleva i protnuté. */
export function paperDraftsInRect(m: Model, kind: PaperKind, id: Id, r: Rect, crossing: boolean): Id[] {
  return paperDrafts(m, kind, id)
    .filter((d) => draftInRect(drawnDraft(m, d), r, crossing, 1))
    .map((d) => d.id);
}

/**
 * Grafika položky na papíře: výchozí grafika projektu (barva listu), nad ní vlastnosti čáry hladiny (ED2b, Dle
 * hladiny) a nad nimi pero, typ a barva položky. Papír styl nemá – co hladina nemá, dá výchozí grafika.
 */
export function paperEffect(m: Model, d: DraftItem, look: SheetLook): ResolvedEffect {
  return {
    ...m.display.baseGraphics,
    visible: true,
    lineColor: look.color,
    ...draftLineOf(m, d),
  } as ResolvedEffect;
}

/** Primitiva položky na papíře posunuté o `offset` (razítko v rámečku); `text` = vyplněný text pole. */
export function drawPaperDraft(
  m: Model,
  d: DraftItem,
  look: SheetLook,
  offset: Vec2,
  text?: string,
): Primitive[] {
  let shape = offset.x || offset.y ? translateShape(d.shape, offset) : d.shape;
  if (text !== undefined && (shape.kind === 'text' || shape.kind === 'label')) shape = { ...shape, text };
  if ((shape.kind === 'text' || shape.kind === 'label') && !shape.text) return [];
  return drawDraft(m, { ...d, shape }, paperEffect(m, d, look), 1, TEXT_DEFAULTS);
}

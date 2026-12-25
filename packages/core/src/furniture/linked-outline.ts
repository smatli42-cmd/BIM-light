// Obrys prvku, na který je vložená popiska navázaná: kus nábytku, nebo základ v půdorysu základů.
import type { DraftOwner, LabelLink } from '../drafting/types.ts';
import { footingLabelOutline, isFootingLink } from '../footing/label-place.ts';
import type { PieceOutline } from '../label/leader.ts';
import type { Model } from '../model/types.ts';
import { pieceOutline } from './piece-outline.ts';

export function linkedOutline(m: Model, link: LabelLink, owner: DraftOwner): PieceOutline | null {
  if (!isFootingLink(link)) return pieceOutline(m, link.elementId, owner);
  return owner.kind === 'storey' ? footingLabelOutline(m, link) : null;
}

/** Existuje prvek popisky v modelu? */
export const linkedExists = (m: Model, { elementId: id }: LabelLink): boolean =>
  !!(m.cabinets?.[id] ?? m.items?.[id] ?? m.footings?.[id]);

// Popiska nábytku (I1c, STAV-interier I1c 6; Revit Furniture Tag, Archicad Label s Autotextem): popiska
// 2D kresby navázaná na kus ukazuje živě jeho údaje (výchozí označení). Smazaný kus = text uložený při
// poslední úpravě popisky.
import type { DraftItem, DraftShape, LabelLink } from '../drafting/types.ts';
import type { Model } from '../model/types.ts';
import { furnitureFactsOf } from './facts.ts';

/** Text navázané popisky; null = kus neexistuje (platí uložený text). */
export function linkedLabelText(m: Model, link: LabelLink): string | null {
  const f = furnitureFactsOf(m, link.elementId);
  if (!f) return null;
  const parts = link.fields.map((k) => String(f[k] ?? '').trim()).filter((x) => x);
  return parts.length ? parts.join(' – ') : f.mark;
}

/** Tvar položky s živým textem navázané popisky (kresba, výběr, náhled). */
export function liveDraftShape(m: Model, s: DraftShape): DraftShape {
  if (s.kind !== 'label' || !s.link) return s;
  const text = linkedLabelText(m, s.link);
  return text === null || text === s.text ? s : { ...s, text };
}

export const liveDraft = (m: Model, d: DraftItem): DraftItem => {
  const shape = liveDraftShape(m, d.shape);
  return shape === d.shape ? d : { ...d, shape };
};

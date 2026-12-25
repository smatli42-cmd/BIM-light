// Popiska nábytku (I1c, STAV-interier I1c 6; Revit Furniture Tag, Archicad Label s Autotextem): popiska
// 2D kresby navázaná na kus ukazuje živě jeho údaje podle typu popisky (label/). Smazaný kus = text uložený
// při poslední úpravě popisky nebo při smazání (label-follow.ts).
import type { DraftItem, DraftOwner, DraftShape, LabelLink } from '../drafting/types.ts';
import type { Id } from '../ids/index.ts';
import { composeLines, linesText, storedLines, type LabelLine } from '../label/compose.ts';
import { labelValues } from '../label/fields.ts';
import { labelTypeFor } from '../label/registry.ts';
import type { LabelType } from '../label/types.ts';
import type { Model } from '../model/types.ts';
import { linkedOutline } from './linked-outline.ts';
import { isTagShape, type TagShape } from './tag.ts';

/** Typ popisky a její živé řádky; lines null = kus neexistuje. */
function linkedLines(m: Model, link: LabelLink): { type: LabelType; lines: LabelLine[] | null } {
  const { type } = labelTypeFor(m.display, link.spot ?? 'furniture', link.typeId);
  const values = labelValues(m, type.target, link.elementId);
  return { type, lines: values && composeLines(type, values) };
}

/** Text navázané popisky (řádky pod sebou); null = kus neexistuje (platí uložený text). */
export function linkedLabelText(m: Model, link: LabelLink): string | null {
  const { lines } = linkedLines(m, link);
  return lines && linesText(lines);
}

/** Tvar položky s typem, živými řádky a obrysem kusu (kresba, výběr, náhled). */
export function liveDraftShape(m: Model, s: DraftShape, owner: DraftOwner): DraftShape {
  if (!isTagShape(s) || !s.link) return s;
  const { type, lines } = linkedLines(m, s.link);
  if (!lines) return { ...s, tag: { type, lines: storedLines(type, s.text), piece: null } } as TagShape;
  const piece = linkedOutline(m, s.link, owner);
  const live: TagShape = { ...s, text: linesText(lines), tag: { type, lines, piece } };
  return live;
}

export const liveDraft = (m: Model, d: DraftItem): DraftItem => {
  const shape = liveDraftShape(m, d.shape, d.owner);
  return shape === d.shape ? d : { ...d, shape };
};

/** Popisky nahrazených kusů přepojené na jejich náhrady (přenos obsahu mezi instancemi skupiny). */
export function relinkPieces(m: Model, map: ReadonlyMap<Id, Id>): Model {
  const all = Object.values(m.drafts);
  const next = relinkLabels(all, map).filter((d, i) => d !== all[i]);
  if (!next.length) return m;
  return { ...m, drafts: { ...m.drafts, ...Object.fromEntries(next.map((d) => [d.id, d])) } };
}

/** Kopie popisek přepojené na kopie jejich kusů (`map` originál → kopie); kus bez kopie = vazba zůstává. */
export const relinkLabels = (copies: readonly DraftItem[], map: ReadonlyMap<Id, Id>): DraftItem[] =>
  copies.map((c) => {
    const link = c.shape.kind === 'label' ? c.shape.link : undefined;
    const to = link && map.get(link.elementId);
    return link && to ? { ...c, shape: { ...c.shape, link: { ...link, elementId: to } } as DraftShape } : c;
  });

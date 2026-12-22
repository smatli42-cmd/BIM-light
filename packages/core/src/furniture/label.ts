// Popiska nábytku (I1c, STAV-interier I1c 6; Revit Furniture Tag, Archicad Label s Autotextem): popiska
// 2D kresby navázaná na kus ukazuje živě jeho údaje – označení v kolečku, další vedle (tag.ts). Smazaný kus =
// text uložený při poslední úpravě popisky.
import type { DraftItem, DraftOwner, DraftShape, LabelLink } from '../drafting/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { furnitureFactsOf } from './facts.ts';
import { pieceOutline } from './piece-outline.ts';
import { FIELD_SEPARATOR, isTagShape, type TagShape } from './tag.ts';

/** Označení a další údaje popisky; null = kus neexistuje. */
function linkedParts(m: Model, link: LabelLink): { mark: string; rows: string[] } | null {
  const f = furnitureFactsOf(m, link.elementId);
  if (!f) return null;
  const rows = link.fields.flatMap((k) => (k === 'mark' ? [] : [String(f[k] ?? '').trim()]));
  return { mark: f.mark, rows: rows.filter((x) => x) };
}

/** Text navázané popisky (údaje spojené pomlčkou, označení první); null = kus neexistuje (platí uložený text). */
export function linkedLabelText(m: Model, link: LabelLink): string | null {
  const p = linkedParts(m, link);
  return p && [p.mark, ...p.rows].join(FIELD_SEPARATOR);
}

/** Tvar položky s živým textem, řádky a obrysem kusu (kresba, výběr, náhled). */
export function liveDraftShape(m: Model, s: DraftShape, owner: DraftOwner): DraftShape {
  if (!isTagShape(s) || !s.link) return s;
  const p = linkedParts(m, s.link);
  if (!p) return s;
  const text = [p.mark, ...p.rows].join(FIELD_SEPARATOR);
  const live: TagShape = { ...s, text, tag: { ...p, piece: pieceOutline(m, s.link.elementId, owner) } };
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

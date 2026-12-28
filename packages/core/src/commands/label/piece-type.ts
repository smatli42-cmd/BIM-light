// Vlastní typ popisky patří kusu, ne jedné popisce: stejný nábytek má na všech výkresech stejnou popisku
// (rozhodl uživatel 2026-12-22, docs/navrh-editor-popisek.md, kap. 10).
import type { DraftItem, DraftShape } from '../../drafting/types.ts';
import type { Id } from '../../ids/index.ts';
import { labelTypesOf } from '../../label/registry.ts';
import type { Model } from '../../model/types.ts';

type Linked = DraftItem & { shape: Extract<DraftShape, { kind: 'label' }> };
const linkOf = (d: DraftItem) => (d.shape.kind === 'label' ? d.shape.link : undefined);

/** Popiska jednoho místa prvku (základ, štítek zařizovacího předmětu): typ má každá svůj. */
export const isSpotLabel = (d: DraftItem): boolean => !!linkOf(d)?.spot;

/** Vlastní typ popisky; null = podle výchozího typu projektu. */
export function withLabelType(d: DraftItem, typeId: Id | null): DraftItem {
  const link = linkOf(d);
  if (!link) return d;
  const { typeId: _old, ...rest } = link;
  const next = { ...rest, ...(typeId && { typeId }) };
  return { ...d, shape: { ...(d as Linked).shape, link: next } };
}

/** Vlastní typ, který už kus na některém výkrese má. */
export const pieceTypeId = (m: Model, elementId: Id): Id | undefined =>
  Object.values(m.drafts)
    .map(linkOf)
    .find((l) => l?.elementId === elementId && l.typeId)?.typeId;

/** Druh typu patří k místu popisky: základ má popis, výšky a pásek zvlášť. */
export const setSpotType = (m: Model, labels: readonly DraftItem[], typeId: Id | null): Model => ({
  ...m,
  drafts: { ...m.drafts, ...Object.fromEntries(labels.map((d) => [d.id, withLabelType(d, typeId)])) },
});

/** Dá typ popiskám kusů na všech výkresech (i zamčeným – zámek drží polohu); null = výchozí typ projektu. */
export function setPieceType(m: Model, elementIds: readonly Id[], typeId: Id | null): Model {
  const ids = new Set(elementIds);
  const next = Object.values(m.drafts)
    .filter((d) => ids.has(linkOf(d)?.elementId ?? ''))
    .map((d) => [d.id, withLabelType(d, typeId)] as const);
  return next.length ? { ...m, drafts: { ...m.drafts, ...Object.fromEntries(next) } } : m;
}

/** Typ zadaný popisce `d` (link.typeId v příkazech 2D kresby) dostanou i ostatní popisky jejího kusu; u základu ne. */
export function spreadPieceType(m: Model, d: DraftItem | undefined, given: Id | undefined): Model {
  const link = d && linkOf(d);
  return link && given && !link.spot ? setPieceType(m, [link.elementId], given) : m;
}

/** Popisky `ids` bez typu, který projekt nezná (vložení z jiného projektu) = podle výchozího typu. */
export function withKnownLabelTypes(m: Model, ids: ReadonlySet<Id>): Model {
  const types = labelTypesOf(m.display);
  const lost = Object.values(m.drafts).filter((d) => {
    const own = linkOf(d)?.typeId;
    return ids.has(d.id) && !!own && !types[own];
  });
  if (!lost.length) return m;
  const next = lost.map((d) => [d.id, withLabelType(d, null)] as const);
  return { ...m, drafts: { ...m.drafts, ...Object.fromEntries(next) } };
}

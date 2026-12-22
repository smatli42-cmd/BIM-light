// Vlastní typ popisky patří kusu, ne jedné popisce: stejný nábytek má na všech výkresech stejnou popisku
// (rozhodl uživatel 2026-12-22, docs/navrh-editor-popisek.md, kap. 10).
import type { DraftItem, DraftShape } from '../../drafting/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';

type Linked = DraftItem & { shape: Extract<DraftShape, { kind: 'label' }> };
const linkOf = (d: DraftItem) => (d.shape.kind === 'label' ? d.shape.link : undefined);

/** Vlastní typ popisky; null = podle výchozího typu projektu. */
export function withLabelType(d: DraftItem, typeId: Id | null): DraftItem {
  const link = linkOf(d);
  if (!link) return d;
  const next = { elementId: link.elementId, ...(typeId && { typeId }) };
  return { ...d, shape: { ...(d as Linked).shape, link: next } };
}

/** Vlastní typ, který už kus na některém výkrese má. */
export const pieceTypeId = (m: Model, elementId: Id): Id | undefined =>
  Object.values(m.drafts)
    .map(linkOf)
    .find((l) => l?.elementId === elementId && l.typeId)?.typeId;

/** Dá typ popiskám kusů na všech výkresech (i zamčeným – zámek drží polohu); null = výchozí typ projektu. */
export function setPieceType(m: Model, elementIds: readonly Id[], typeId: Id | null): Model {
  const ids = new Set(elementIds);
  const next = Object.values(m.drafts)
    .filter((d) => ids.has(linkOf(d)?.elementId ?? ''))
    .map((d) => [d.id, withLabelType(d, typeId)] as const);
  return next.length ? { ...m, drafts: { ...m.drafts, ...Object.fromEntries(next) } } : m;
}

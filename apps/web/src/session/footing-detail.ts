// Základ v řezu (maketa R1): řádek info boxu a vrstva v okně řezu se zvýrazní spolu. Stav obrazovky, model nemění.
import { footingDetail, pointInPolygon, type FootingDetailRow, type Id, type Vec2 } from '@bim-light/core';
import type { Session } from './session.ts';

interface Hover {
  readonly sectionId: Id;
  readonly key: string;
}
const hovers = new WeakMap<Session, Hover | null>();
/** Kurzor je v okně řezu (ne nad řádkem info boxu). */
const fromCanvas = new WeakSet<Session>();
/** Řezy, jejichž skladbu info box právě ukazuje (jinak se vrstva pod myší nehledá). */
const shown = new WeakMap<Session, Id | null>();

export const hoveredLayer = (s: Session, sectionId: Id): string | null => {
  const h = hovers.get(s);
  return h?.sectionId === sectionId ? h.key : null;
};

export function hoverLayer(s: Session, sectionId: Id, key: string | null) {
  if (hoveredLayer(s, sectionId) === key) return;
  hovers.set(s, key === null ? null : { sectionId, key });
  s.changed();
}

export function showDetail(s: Session, sectionId: Id | null) {
  shown.set(s, sectionId);
  if (!sectionId) hovers.set(s, null);
}

const inRow = (r: FootingDetailRow, p: Vec2) =>
  r.shapes.some((x) => pointInPolygon(p, x.outer) && !x.holes.some((h) => pointInPolygon(p, h)));

/** Vrstva pod kurzorem v okně řezu (`null` = kurzor je pryč); tenká vrstva má přednost před stěnou. */
export function hoverLayerAt(s: Session, sectionId: Id, p: Vec2 | null) {
  if (shown.get(s) !== sectionId) return;
  // Pohyb mimo okno řezu hlásí plocha taky; řádek pod myší v info boxu tím nesmí zhasnout.
  if (!p && !fromCanvas.has(s)) return;
  if (p) fromCanvas.add(s);
  else fromCanvas.delete(s);
  const rows = p ? (footingDetail(s.model, sectionId)?.rows ?? []) : [];
  const hit = p && (rows.find((r) => r.key !== 'wall' && inRow(r, p)) ?? rows.find((r) => inRow(r, p)));
  hoverLayer(s, sectionId, hit ? hit.key : null);
}

/** Plochy zvýrazněné vrstvy (u, výška). */
export function hoveredShapes(s: Session, sectionId: Id): FootingDetailRow['shapes'] {
  const key = hoveredLayer(s, sectionId);
  if (key === null) return [];
  return footingDetail(s.model, sectionId)?.rows.find((r) => r.key === key)?.shapes ?? [];
}

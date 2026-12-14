// Popiska nábytku vedle kusu (I1c, připomínka uživatele 2026-12-14; Revit Tag / Tag All Not Tagged): hrot
// ve středu kusu, zalomení šikmo vpravo nahoru za rohem obrysu, text na poličce vpravo – mimo obrys kusu.
// Odsazení je v mm na papíře, do modelu se přepočte měřítkem pohledu podlaží.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { FurnitureFacts } from './facts.ts';

/** Odsazení zalomení od rohu obrysu kusu (mm na papíře). */
export const LABEL_OFFSET_PAPER = 5;

/** Kusy, na které už vede některá navázaná popiska (kus s popiskou další nedostane). */
export function labeledFurniture(m: Model): ReadonlySet<Id> {
  const out = new Set<Id>();
  for (const d of Object.values(m.drafts))
    if (d.shape.kind === 'label' && d.shape.link) out.add(d.shape.link.elementId);
  return out;
}

/** Měřítko prvního pohledu podlaží (jmenovatel); bez pohledu 1:100. */
export function storeyScale(m: Model, storeyId: Id): number {
  return Object.values(m.views).find((v) => v.storeyId === storeyId)?.scale ?? 100;
}

/** Hrot a zalomení popisky kusu: hrot ve středu, zalomení za pravým horním rohem obrysu. */
export function furnitureLabelPoints(f: FurnitureFacts, scale: number): { tip: Vec2; elbow: Vec2 } {
  const xs = f.outline.map((p) => p.x);
  const ys = f.outline.map((p) => p.y);
  const off = LABEL_OFFSET_PAPER * scale;
  const maxX = xs.length ? Math.max(...xs) : f.center.x;
  const maxY = ys.length ? Math.max(...ys) : f.center.y;
  return { tip: f.center, elbow: { x: maxX + off, y: maxY + off } };
}

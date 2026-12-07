// Tvar z 2D kresby pro schodiště („ukázat místo popsat“, navrh-schodiste-ai-2 část 2.3, etapa K3): uzavřená
// řetězová čára, kružnice nebo obrys šrafy převedené na body (oblouky rozložené). AI tvar nepřekresluje, předá
// jen id (stair.setStep › shapeId); dotaz input.shapes vypíše, co je nakreslené a vybrané.
import type { Vec2 } from '../geometry/index.ts';
import { pathPoints, segmentsPoints, shapeSegments } from '../drafting/path.ts';
import type { DraftItem, DraftShape } from '../drafting/types.ts';
import type { Model } from '../model/types.ts';
import { ccwOutline } from './step-outline.ts';

/** Body uzavřeného tvaru (oblouky rozložené na úseky), nebo null u otevřeného tvaru (čára, oblouk). */
export function closedPoints(s: DraftShape): Vec2[] | null {
  switch (s.kind) {
    case 'polyline':
      return s.path.closed ? pathPoints(s.path) : null;
    case 'hatch':
      return pathPoints(s.boundary);
    case 'circle': {
      const pts = segmentsPoints(shapeSegments(s));
      return pts.slice(0, -1);
    }
    default:
      return null;
  }
}

/** Obrys z položky 2D kresby v půdorysu, nebo text chyby. */
export function draftOutline(m: Model, shapeId: string): Vec2[] | string {
  const d: DraftItem | undefined = m.drafts[shapeId];
  if (!d) return `Tvar ${shapeId} v 2D kresbě neexistuje (input.shapes)`;
  if (d.owner.kind !== 'storey')
    return `Tvar ${shapeId} je nakreslený v řezu – obrys stupně potřebuje půdorys`;
  const pts = closedPoints(d.shape);
  if (!pts)
    return `Tvar ${shapeId} není uzavřený (${d.shape.kind}) – nakreslete uzavřenou čáru, kružnici nebo šrafu`;
  return ccwOutline(pts);
}

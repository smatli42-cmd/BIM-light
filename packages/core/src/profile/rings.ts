// Skládání kresleného obrysu z nakreslených uzavřených tvarů (editor profilu, navrh-atyp-nabytek-2 3.2):
// první uzavřený tvar je obrys, tvar uvnitř obrysu je otvor, tvar obklopující celý obrys obrys nahradí (otvory
// uvnitř zůstanou). Tvar, který obrys protíná, se odmítne – obrys se kreslí jedním řetězem i s drážkami.
import type { DraftShape } from '../drafting/types.ts';
import { contourRings, orientedRing, ringInside, ringPolygon, ringsCross } from './contour.ts';
import type { Contour } from './types.ts';

/** Prázdný kreslený obrys (nový profil bez tvaru). */
export const EMPTY_CONTOUR: Contour = { points: [], bulges: [] };

export const isEmptyContour = (c: Contour): boolean => c.points.length < 2;

/** Uzavřený tvar 2D kresby jako kruh obrysu; null = tvar není uzavřený. */
export function ringFromDraft(s: DraftShape): Contour | null {
  if (s.kind === 'polyline' && s.path.closed && s.path.points.length >= 2)
    return { points: s.path.points, bulges: s.path.points.map((_, i) => s.path.bulges[i] ?? 0) };
  if (s.kind === 'circle')
    return {
      points: [
        { x: s.center.x + s.radius, y: s.center.y },
        { x: s.center.x - s.radius, y: s.center.y },
      ],
      bulges: [1, 1],
    };
  if (s.kind === 'hatch') return ringFromDraft({ kind: 'polyline', path: s.boundary });
  return null;
}

/** Obrys s přidaným kruhem; text = důvod odmítnutí. */
export function addContourRing(c: Contour, ring: Contour): Contour | string {
  if (ring.points.length < 2) return 'Tvar profilu musí být uzavřený';
  if (isEmptyContour(c)) return orientedRing(ring, true);
  const outer: Contour = { points: c.points, bulges: c.bulges };
  if (ringInside(ring, outer)) {
    const holes = c.holes ?? [];
    const hp = ringPolygon(ring);
    if (holes.some((h) => ringInside(ring, h) || ringInside(h, ring) || ringsCross(hp, ringPolygon(h))))
      return 'Otvor nesmí ležet v jiném otvoru, obklopit ho ani ho protnout';
    return { ...outer, holes: [...holes, orientedRing(ring, false)] };
  }
  if (ringInside(outer, ring)) {
    const holes = c.holes ?? [];
    return { ...orientedRing(ring, true), ...(holes.length && { holes }) };
  }
  return 'Tvar protíná obrys profilu – nakresli ho uvnitř (otvor), nebo kolem celého obrysu';
}

/** Obrys bez kruhu `ring` (0 = vnější obrys: profil zůstane prázdný). */
export function removeContourRing(c: Contour, ring: number): Contour {
  if (ring === 0) return EMPTY_CONTOUR;
  const holes = (c.holes ?? []).filter((_, i) => i !== ring - 1);
  return { points: c.points, bulges: c.bulges, ...(holes.length && { holes }) };
}

/** Počet kruhů (obrys + otvory). */
export const contourRingCount = (c: Contour): number => (isEmptyContour(c) ? 0 : contourRings(c).length);

/** Obrys s vnějším kruhem proti směru hodin a otvory po směru (jednotný tvar pro kresbu a tělesa). */
export function normalizeContour(c: Contour): Contour {
  if (isEmptyContour(c)) return EMPTY_CONTOUR;
  const holes = (c.holes ?? []).map((h) => orientedRing(h, false));
  return { ...orientedRing(c, true), ...(holes.length && { holes }) };
}

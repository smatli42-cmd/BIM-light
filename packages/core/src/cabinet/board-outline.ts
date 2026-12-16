// Dílec z obrysu (atyp A3b, navrh-atyp-nabytek-2 kap. 5 A3 bod 2): obrys desky v její rovině (u po délce,
// v po šířce od rohu dílce, jako výřezy), kreslený v okně Editoru 2D. Obalový obdélník obrysu = length ×
// width dílce (výpis uvádí obalový rozměr). Tah hrany nebo přestavba dílec natáhne – obrys se protáhne jako
// Stretch v Revitu / Archicadu (body za středem se posunou, STAV-nabytek-atyp A3b Rozhodl Code 2).
import { contourBox, normalizeContour, ringPolygon } from '../profile/contour.ts';
import type { Contour } from '../profile/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Board } from './types.ts';

const EPS = 1e-6;

/** Obdélník dílce jako obrys (proti směru hodin od rohu: hrany 0 dolní / přední, 1, 2, 3). */
export const rectContour = (l: number, w: number): Contour => ({
  points: [
    { x: 0, y: 0 },
    { x: l, y: 0 },
    { x: l, y: w },
    { x: 0, y: w },
  ],
  bulges: [0, 0, 0, 0],
});

/** Kruh obrysu posunutý a protažený: body za středem obalu se posunou o du / dv. */
function stretchRing(r: Contour, k: ReturnType<typeof contourBox>, du: number, dv: number): Contour {
  const [mu, mv] = [(k.x0 + k.x1) / 2, (k.y0 + k.y1) / 2];
  const points = r.points.map((p) => ({
    x: p.x - k.x0 + (p.x > mu + EPS ? du : 0),
    y: p.y - k.y0 + (p.y > mv + EPS ? dv : 0),
  }));
  return { points, bulges: r.bulges };
}

/** Obrys protažený na rozměr l × w s obalem v počátku. */
export function fitContour(c: Contour, l: number, w: number): Contour {
  const k = contourBox(c);
  const [du, dv] = [l - (k.x1 - k.x0), w - (k.y1 - k.y0)];
  if (Math.abs(du) < EPS && Math.abs(dv) < EPS && Math.abs(k.x0) < EPS && Math.abs(k.y0) < EPS) return c;
  const holes = (c.holes ?? []).map((h) => stretchRing(h, k, du, dv));
  return { ...stretchRing(c, k, du, dv), ...(holes.length && { holes }) };
}

/** Platný obrys dílce: uložený protažený na rozměr dílce, jinak obdélník. */
export function boardOutline(b: Board): Contour {
  return b.outline ? fitContour(b.outline, b.length, b.width) : rectContour(b.length, b.width);
}

/** Vnější obrys dílce jako mnohoúhelník (oblouky rozložené) v rovině dílce. */
export const boardOutlinePolygon = (b: Board): Vec2[] => ringPolygon(boardOutline(b));

/** Otvory obrysu dílce (nakreslené v Editoru 2D) jako mnohoúhelníky. */
export const boardOutlineHoles = (b: Board): Vec2[][] => (boardOutline(b).holes ?? []).map(ringPolygon);

/** Dílec má tvar mimo kvádr (obrys nebo profil hrany) – tělesa se skládají z konvexních kusů. */
export const isShapedBoard = (b: Board): boolean =>
  !!b.outline || Object.keys(b.edgeProfiles ?? {}).length > 0;

/** Obrys uložený do dílce: jednotné natočení kruhů a obal v počátku. */
export function storedOutline(c: Contour): { contour: Contour; box: ReturnType<typeof contourBox> } {
  const n = normalizeContour(c);
  const box = contourBox(n);
  return { contour: fitContour(n, box.x1 - box.x0, box.y1 - box.y0), box };
}

/** Obrys je jen obdélník dílce (čtyři rohy obalu bez oblouků, bez otvorů) – ukládat ho netřeba. */
export function isRectContour(c: Contour): boolean {
  if (c.points.length !== 4 || c.bulges.some((x) => Math.abs(x) > EPS) || c.holes?.length) return false;
  const k = contourBox(c);
  return c.points.every(
    (p) =>
      (Math.abs(p.x - k.x0) < EPS || Math.abs(p.x - k.x1) < EPS) &&
      (Math.abs(p.y - k.y0) < EPS || Math.abs(p.y - k.y1) < EPS),
  );
}

// Dílec z obrysu (atyp A3b, navrh-atyp-nabytek-2 kap. 5 A3 bod 2): obrys desky v její rovině (u po délce,
// v po šířce od rohu dílce, jako výřezy), kreslený v okně Editoru 2D. Obalový obdélník obrysu = length ×
// width dílce (výpis uvádí obalový rozměr). Tah hrany nebo přestavba dílec natáhne – obrys se protáhne jako
// Stretch v Revitu / Archicadu (body za středem se posunou, STAV-nabytek-atyp A3b Rozhodl Code 2).
import { contourBox, normalizeContour, ringPolygon, selfCrossAt } from '../profile/contour.ts';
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

/**
 * Které body kruhu se při protažení posunou (osa x / y): bod za středem obalu ano. Oblouk (i řetěz navazujících oblouků),
 * který přes střed zasahuje, jde celý, ať nezmění poloměr – ke straně obalu, které se dotýká, jinak ke které má blíž.
 * Oblouk přes celý obal (půlkruhový konec) se s rozměrem změnit musí.
 */
function shiftedPoints(r: Contour, axis: 'x' | 'y', lo: number, hi: number): boolean[] {
  const mid = (lo + hi) / 2;
  const n = r.points.length;
  const past = r.points.map((p) => p[axis] > mid + EPS);
  const arc = (i: number) => Math.abs(r.bulges[i] ?? 0) > EPS;
  const start = r.points.findIndex((_, i) => !arc((i - 1 + n) % n));
  const from = Math.max(0, start);
  for (let k = 0; k < n;) {
    const run = [(from + k) % n];
    while (run.length < n && arc(run.at(-1) as number)) run.push(((run.at(-1) as number) + 1) % n);
    k += run.length;
    const split = new Set(run.map((i) => past[i])).size > 1;
    if (!split && run.length < 2) continue;
    const part = { points: run.map((i) => r.points[i] as Vec2), bulges: run.map((i) => r.bulges[i] ?? 0) };
    const whole = start < 0 && run.length === n;
    const box = contourBox(whole ? part : { ...part, bulges: [...part.bulges.slice(0, -1), 0] });
    const [a, b] = axis === 'x' ? [box.x0, box.x1] : [box.y0, box.y1];
    const [atLo, atHi] = [a < lo + EPS, b > hi - EPS];
    // Celý oblouk na jedné straně středu se přesune jen tehdy, když se dotýká té druhé (vyboulený konec).
    if (atLo === atHi && (atLo || !split)) continue;
    const go = atHi || (!atLo && (a + b) / 2 > mid);
    run.forEach((i) => (past[i] = go));
  }
  return past;
}

/** Kruh obrysu posunutý a protažený: body za středem obalu se posunou o du / dv. */
function stretchRing(r: Contour, k: ReturnType<typeof contourBox>, du: number, dv: number): Contour {
  const [us, vs] = [shiftedPoints(r, 'x', k.x0, k.x1), shiftedPoints(r, 'y', k.y0, k.y1)];
  const points = r.points.map((p, i) => ({
    x: p.x - k.x0 + (us[i] ? du : 0),
    y: p.y - k.y0 + (vs[i] ? dv : 0),
  }));
  return { points, bulges: r.bulges };
}

/** Obrys zmenšený nebo zvětšený poměrně na l × w (body i otvory). */
function scaled(c: Contour, l: number, w: number): Contour {
  const k = contourBox(c);
  const [fu, fv] = [l / (k.x1 - k.x0 || 1), w / (k.y1 - k.y0 || 1)];
  const ring = (r: Contour): Contour => ({
    points: r.points.map((p) => ({ x: (p.x - k.x0) * fu, y: (p.y - k.y0) * fv })),
    bulges: r.bulges,
  });
  return { ...ring(c), ...(c.holes?.length && { holes: c.holes.map(ring) }) };
}

const fits = (k: ReturnType<typeof contourBox>, l: number, w: number, tol: number) =>
  [k.x0, k.y0, k.x1 - l, k.y1 - w].every((v) => Math.abs(v) < tol);

/**
 * Obrys protažený na rozměr l × w s obalem v počátku. Oblouk přes celou šířku mění s ní i vyložení, proto se
 * protažení zopakuje, dokud obal nesedí. Kdyby se při velkém zmenšení body přehodily přes sebe, zmenší se poměrně.
 */
export function fitContour(c: Contour, l: number, w: number): Contour {
  if (fits(contourBox(c), l, w, EPS)) return c;
  const settle = (step: (r: Contour) => Contour, first: Contour) => {
    let out = first;
    for (let i = 0; i < 6 && !fits(contourBox(out), l, w, 0.001); i++) out = step(out);
    return out;
  };
  const out = settle((r) => stretched(r, l, w), stretched(c, l, w));
  const good =
    fits(contourBox(out), l, w, 0.05) && (!selfCrossAt(ringPolygon(out)) || !!selfCrossAt(ringPolygon(c)));
  return good ? out : settle((r) => scaled(r, l, w), scaled(c, l, w));
}

function stretched(c: Contour, l: number, w: number): Contour {
  const k = contourBox(c);
  const [du, dv] = [l - (k.x1 - k.x0), w - (k.y1 - k.y0)];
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

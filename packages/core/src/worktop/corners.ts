// Zaoblené rohy pracovní desky (PM5-10, standard Archicad / Revit: poloměr v rohu obrysu). Obrys desky se
// počítá ze skříněk; uložený roh (vrchol + poloměr) nahradí vrchol obloukem rozloženým na krátké úsečky
// (nejvýš 7,5° na úsečku). Poloměr se zmenší, aby oblouk nepřesáhl půlku sousední hrany. Z obrysu s oblouky
// (odkaz $sheet z PDF) vyjdou rohy jako průsečík tečen oblouku.
import type { Vec2 } from '../geometry/index.ts';

export interface PlanCorner {
  readonly at: Vec2;
  readonly radius: number;
}

/** Vrchol obrysu se počítá za shodný s rohem do 2 mm. */
export const CORNER_TOL = 2;
const STEP = Math.PI / 24;

const sub = (a: Vec2, b: Vec2) => ({ x: a.x - b.x, y: a.y - b.y });
const len = (a: Vec2) => Math.hypot(a.x, a.y);
const unit = (a: Vec2) => {
  const l = len(a) || 1;
  return { x: a.x / l, y: a.y / l };
};

/** Oblouk místo vrcholu p mezi sousedy a, b (pole bodů od tečny k a po tečnu k b). */
function fillet(a: Vec2, p: Vec2, b: Vec2, radius: number): Vec2[] {
  const u = unit(sub(a, p));
  const w = unit(sub(b, p));
  const cos = Math.max(-1, Math.min(1, u.x * w.x + u.y * w.y));
  const phi = Math.acos(cos);
  if (phi < 1e-3 || Math.PI - phi < 1e-3) return [p];
  const maxT = Math.min(len(sub(a, p)), len(sub(b, p))) / 2;
  const t = Math.min(radius / Math.tan(phi / 2), maxT);
  const r = t * Math.tan(phi / 2);
  const s = { x: p.x + u.x * t, y: p.y + u.y * t };
  const e = { x: p.x + w.x * t, y: p.y + w.y * t };
  const bis = unit({ x: u.x + w.x, y: u.y + w.y });
  const dc = r / Math.sin(phi / 2);
  const c = { x: p.x + bis.x * dc, y: p.y + bis.y * dc };
  const a0 = Math.atan2(s.y - c.y, s.x - c.x);
  let sweep = Math.atan2(e.y - c.y, e.x - c.x) - a0;
  while (sweep > Math.PI) sweep -= 2 * Math.PI;
  while (sweep < -Math.PI) sweep += 2 * Math.PI;
  const n = Math.max(2, Math.ceil(Math.abs(sweep) / STEP));
  return Array.from({ length: n + 1 }, (_, i) => {
    const ang = a0 + (sweep * i) / n;
    return { x: c.x + r * Math.cos(ang), y: c.y + r * Math.sin(ang) };
  });
}

/** Uzavřený obrys se zaoblenými rohy (rohy, které na vrchol nepadnou, se přeskočí). */
export function roundRing(ring: readonly Vec2[], corners: readonly PlanCorner[]): Vec2[] {
  if (!corners.length) return [...ring];
  const n = ring.length;
  return ring.flatMap((p, i) => {
    const c = corners.find((k) => k.radius > 0 && len(sub(k.at, p)) <= CORNER_TOL);
    if (!c) return [p];
    return fillet(ring[(i + n - 1) % n] as Vec2, p, ring[(i + 1) % n] as Vec2, c.radius);
  });
}

/** Rohy z obrysu s oblouky (bulge = tan(úhel/4)): vrchol = průsečík tečen, poloměr oblouku; nad 170° ne. */
export function cornersFromContour(c: {
  readonly points: readonly Vec2[];
  readonly bulges?: readonly number[];
}): PlanCorner[] {
  const n = c.points.length;
  return c.points.flatMap((a, i) => {
    const k = c.bulges?.[i] ?? 0;
    const theta = 4 * Math.atan(Math.abs(k));
    if (!k || theta > (170 * Math.PI) / 180) return [];
    const b = c.points[(i + 1) % n] as Vec2;
    const d = sub(b, a);
    const chord = len(d);
    if (chord < 1e-6) return [];
    const nr = { x: (Math.sign(k) * d.y) / chord, y: (-Math.sign(k) * d.x) / chord };
    const h = (chord / 2) * Math.tan(theta / 2);
    const at = { x: (a.x + b.x) / 2 + nr.x * h, y: (a.y + b.y) / 2 + nr.y * h };
    return [{ at, radius: chord / (2 * Math.sin(theta / 2)) }];
  });
}

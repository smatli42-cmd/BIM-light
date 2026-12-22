// Otvor v desce podle osazení: zapuštěné = obrys těla pod lícem desky (i s montážním otvorem šablony, dílem
// výřez), pod desku = vnitřek mísy u okraje. Obdélník a kruh zůstanou obdélníkem a kruhem (popis ve výpisu dílců
// „výřez 560 × 490“, „výřez ⌀ 60“), jiný tvar je mnohoúhelník.
import { polygonsArea, unionAll, type PlanePolygon } from '../../covering/polygon.ts';
import { cutoutPolygon } from '../../cutout/outline.ts';
import type { Vec2 } from '../../geometry/index.ts';
import { signedArea } from '../../slab/geometry.ts';
import type { ItemBox, ItemCut } from '../types.ts';
import { bodyRange, boxLayer, boxSection } from './layers.ts';

/** Díl, který začíná hlouběji pod lícem (sifon), se do otvoru nepočítá – montuje se zespodu. */
const REACH = 60;
/** Jak hluboko pod okrajem se bere vnitřek mísy (pod zaoblením okraje). */
const BOWL_DEPTH = 8;
/** Menší otvor v okraji (otvor baterie) není vnitřek mísy (mm²). */
const MIN_BOWL = 5000;
const EPS = 0.05;
/** Odchylka, do které je obrys kruh nebo zaoblený obdélník (mm; oblouk ze sítě je lomený). */
const ROUND_TOL = 0.8;

/** Obrys dílu výřez v soustavě kusu. */
export const cutRing = (c: ItemCut): Vec2[] => {
  const mid = { x: c.x + c.dx / 2, y: c.y + c.dy / 2 };
  if (c.shape === 'polygon' && c.points) return [...c.points];
  const size = { width: c.dx, depth: c.shape === 'circle' ? c.dx : c.dy, radius: c.radius };
  return cutoutPolygon({ id: '', shape: c.shape, ...mid, ...size, angle: 0 });
};

/**
 * Poloměr rohů, když je obrys zaoblený obdélník; jinak 0. Horní mez dá plocha, která v rozích chybí (lomený oblouk jí
 * ubere víc), pak se vezme poloměr, od kterého se body obrysu odchylují nejmíň.
 */
function cornerRadius(ring: readonly Vec2[], b: { x: number; y: number; dx: number; dy: number }): number {
  const half = { x: b.dx / 2, y: b.dy / 2 };
  const top = Math.sqrt(Math.max(0, b.dx * b.dy - Math.abs(signedArea(ring))) / (4 - Math.PI));
  if (top < 0.5 || top > Math.min(half.x, half.y) + 1) return 0;
  // Body od nejbližšího rohu obálky (všechny čtyři rohy najednou).
  const pts = ring.map((p) => ({
    x: half.x - Math.abs(p.x - b.x - half.x),
    y: half.y - Math.abs(p.y - b.y - half.y),
  }));
  const off = (r: number) =>
    Math.max(...pts.map((p) => Math.abs(Math.hypot(Math.max(0, r - p.x), Math.max(0, r - p.y)) - r)));
  let best = { r: 0, off: ROUND_TOL };
  for (let r = Math.max(0.5, Math.floor(top * 0.8)); r <= top + 0.5; r += 0.5) {
    const now = off(r);
    if (now < best.off) best = { r, off: now };
  }
  return Math.round(best.r);
}

const tenth = (v: number) => Math.round(v * 10) / 10;

/** Obrys zpět na nejjednodušší tvar výřezu (kruh a obdélník na desetiny mm); horní podstava na líci `face`. */
export function cutFromRing(ring: readonly Vec2[], lo: number, face: number): ItemCut {
  const [xs, ys] = [ring.map((p) => p.x), ring.map((p) => p.y)];
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  const [dx, dy] = [Math.max(...xs) - x, Math.max(...ys) - y];
  const b = { x, y, dx, dy };
  const at = { z: lo, dz: face - lo };
  const neat = { x: tenth(x), y: tenth(y), dx: tenth(dx), dy: tenth(dy), ...at };
  const onBox = (p: Vec2) =>
    Math.min(Math.abs(p.x - x), Math.abs(p.x - x - dx)) < EPS &&
    Math.min(Math.abs(p.y - y), Math.abs(p.y - y - dy)) < EPS;
  if (ring.every(onBox)) return { ...neat, shape: 'rect', radius: 0 };
  const [r, c] = [dx / 2, { x: x + dx / 2, y: y + dy / 2 }];
  const round = Math.abs(dx - dy) < ROUND_TOL && ring.length >= 16;
  if (round && ring.every((p) => Math.abs(Math.hypot(p.x - c.x, p.y - c.y) - r) < ROUND_TOL))
    return { ...neat, shape: 'circle', radius: neat.dx / 2 };
  const corner = cornerRadius(ring, b);
  if (corner) return { ...neat, shape: 'rect', radius: corner };
  return { ...b, ...at, shape: 'polygon', radius: 0, points: ring };
}

const add = (a: readonly PlanePolygon[], b: readonly PlanePolygon[]) => unionAll(a, b);
const solidRing = (r: readonly Vec2[]): PlanePolygon => ({
  outer: signedArea(r) < 0 ? [...r].reverse() : r,
  holes: [],
});
const outers = (ps: readonly PlanePolygon[]) => ps.map((p) => solidRing(p.outer));

/** Otvor zapuštěného kusu s lícem ve výšce `face`: obrys těles pod lícem a montážní otvor šablony. */
export function recessedCuts(
  boxes: readonly ItemBox[],
  declared: readonly ItemCut[],
  face: number,
): ItemCut[] {
  const { lo } = bodyRange(boxes);
  const near = (z: number, dz: number) => z < face - EPS && z + dz > face - REACH;
  const body = boxes
    .filter((b) => near(b.z, b.dz))
    .map((b) => boxLayer(b, { lo: -Infinity, hi: face - EPS }))
    .reduce(add, []);
  const own = declared.filter((c) => near(c.z, c.dz));
  const all = outers(
    add(
      body,
      own.map((c) => solidRing(cutRing(c))),
    ),
  );
  // Montážní otvor šablony, ve kterém se tělo celé schová, zůstane beze změny (i se zaoblením rohů).
  const [only] = own;
  if (only && own.length === 1 && polygonsArea(all) < polygonsArea([solidRing(cutRing(only))]) + 10)
    return [{ ...only, dz: face - only.z }];
  return all.map((p) => cutFromRing(p.outer, Math.min(lo, face - 1), face));
}

/** Vnitřek mísy u okraje `rim` (víc mís = víc otvorů); těleso bez prohlubně = []. */
export function bowlRings(boxes: readonly ItemBox[], rim: number): Vec2[][] {
  const { lo } = bodyRange(boxes);
  const z = rim - Math.min(BOWL_DEPTH, (rim - lo) / 4);
  const wall = boxes.map((b) => boxSection(b, z)).reduce(add, []);
  return wall.flatMap((p) => p.holes.map((h) => [...h])).filter((h) => Math.abs(signedArea(h)) > MIN_BOWL);
}

/** Otvor kusu pod deskou = vnitřek mísy; plné těleso (bez prohlubně) = jeho obrys. */
export function underCuts(boxes: readonly ItemBox[], rim: number): ItemCut[] {
  const bowls = bowlRings(boxes, rim);
  const rings = bowls.length
    ? bowls.map((h) => [...h].reverse())
    : outers(boxes.map((b) => boxLayer(b, { lo: rim - BOWL_DEPTH, hi: rim })).reduce(add, [])).map((p) => [
        ...p.outer,
      ]);
  return rings.map((r) => cutFromRing(r, rim, rim));
}

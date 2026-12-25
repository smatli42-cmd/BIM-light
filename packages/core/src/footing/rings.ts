// Úklid obrysů základů: společné hrany sousedních pasů musí mít stejné souřadnice, aby je sjednocení spojilo
// beze švu, a body na přímce se vynechají (obrys je pak čitelný pro kóty i pro AI).
import type { Vec2 } from '../geometry/index.ts';
import { signedArea } from '../slab/geometry.ts';

const GRID = 1000;

/** Obrys přichycený na 0,001 mm. */
export const snapRing = (r: readonly Vec2[]): Vec2[] =>
  r.map((p) => ({ x: Math.round(p.x * GRID) / GRID + 0, y: Math.round(p.y * GRID) / GRID + 0 }));

const same = (p: Vec2, q: Vec2) => Math.hypot(p.x - q.x, p.y - q.y) <= 0.01;

/** Užší štěrbina ve sloučeném obrysu je jen chyba výpočtu na styku dvou zkosení (mm). */
const SLIT = 0.05;

/** Leží `p` na přímce mezi sousedy `a` a `b`, nebo je to špička štěrbiny? */
function between(a: Vec2, p: Vec2, b: Vec2): boolean {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len < SLIT) return true;
  return Math.abs((p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x)) / len <= 0.01;
}

/**
 * Obrys bez dvojitých bodů a bodů na přímce mezi sousedy. Body se vypouštějí po jednom: dva sousedi vypuštění naráz
 * (styk pasů posunutý o tisícinu milimetru) by vzali i skutečný roh a s ním polovinu plochy.
 */
export function cleanRing(r: readonly Vec2[]): Vec2[] {
  const out = r.filter((p, i) => !same(p, r[(i + r.length - 1) % r.length] as Vec2));
  for (let i = 0, kept = 0; out.length > 3 && kept < out.length;) {
    const n = out.length;
    const k = i % n;
    if (between(out[(k + n - 1) % n] as Vec2, out[k] as Vec2, out[(k + 1) % n] as Vec2)) {
      out.splice(k, 1);
      kept = 0;
      i = k;
    } else {
      kept++;
      i = k + 1;
    }
  }
  return out;
}

/** Díra ve tvaru štěrbiny na styku těles. */
export const isSlit = (r: readonly Vec2[]): boolean => Math.abs(signedArea(r)) < (ringLength(r) / 2) * SLIT;

/** Délka uzavřeného obrysu (mm). */
export const ringLength = (r: readonly Vec2[]): number =>
  r.reduce((t, p, i) => {
    const q = r[(i + 1) % r.length] as Vec2;
    return t + Math.hypot(q.x - p.x, q.y - p.y);
  }, 0);

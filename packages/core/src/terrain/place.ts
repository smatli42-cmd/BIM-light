// Přepočet mezi stavbou (mm, z od ±0,000) a S-JTSK (m, výška Bpv) podle georeference projektu (základ 17,
// navrh-teren kap. 4). Natočení = úhel osy Y stavby od severu po směru hodin. Dům stojí, terén se posadí pod něj.
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Georeference } from '../model/types.ts';
import type { JtskPoint } from './types.ts';

const turn = (g: Georeference) => {
  const a = (g.rotationDeg * Math.PI) / 180;
  return { c: Math.cos(a), s: Math.sin(a) };
};

/** Bod stavby (mm) v S-JTSK (m, východ a sever). */
export function toJtsk(g: Georeference, p: Vec2): JtskPoint {
  const { c, s } = turn(g);
  const [x, y] = [p.x / 1000, p.y / 1000];
  return [-g.sjtskY + x * c + y * s, -g.sjtskX - x * s + y * c];
}

/** Bod S-JTSK (m) ve stavbě (mm). */
export function toLocal(g: Georeference, [e, n]: JtskPoint): Vec2 {
  const { c, s } = turn(g);
  const [a, b] = [(e + g.sjtskY) * 1000, (n + g.sjtskX) * 1000];
  return vec(a * c - b * s, a * s + b * c);
}

/** Výška Bpv (m) od ±0,000 (mm). */
export const toLocalZ = (g: Georeference, bpv: number) => (bpv - g.elevationBpv) * 1000;

/** Má projekt zadanou polohu ve světě? (nový projekt má počátek S-JTSK 0, 0) */
export const isPlaced = (g: Georeference) => g.sjtskY !== 0 || g.sjtskX !== 0;

/** Georeference, při které bod stavby `at` (mm) leží v bodě `target` S-JTSK. */
export function placedAt(g: Georeference, at: Vec2, target: JtskPoint): Georeference {
  const [e, n] = toJtsk({ ...g, sjtskY: 0, sjtskX: 0 }, at);
  const r = (v: number) => Math.round(v * 1000) / 1000;
  return { ...g, sjtskY: r(e - target[0]), sjtskX: r(n - target[1]) };
}

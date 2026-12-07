// Obrys podesty, když se pohne hrana sousedního ramene (úchopy hranic, navrh-schodiste-2 2.3, základ 25).
// Konec / začátek ramene leží na hraně podesty: ten kus hrany se posune s ramenem (podesta do L zůstane
// obdélníkem, u U, kde zadní hranu sdílejí obě ramena, vznikne zub – podesta vyplní přesně uvolněné místo
// a druhé rameno stojí). Bok ramene: body podesty v přímce boku jdou s ním (podesta se rozšíří spolu s ramenem).
import { add, cross, dist, dot, norm, sub, type Vec2 } from '../geometry/index.ts';

const SAME = 0.5;

/** Leží bod na přímce (a, b)? */
export const onLine = (p: Vec2, [a, b]: readonly [Vec2, Vec2]): boolean =>
  Math.abs(cross(sub(b, a), sub(p, a))) / Math.max(dist(a, b), 1e-9) < SAME;

/** Bez opakovaných bodů a bodů v přímce se sousedy (i bez „vrácení se“ po téže přímce). */
export function cleanOutline(pts: readonly Vec2[]): Vec2[] {
  let out = pts.filter((p, i) => dist(p, pts[(i + pts.length - 1) % pts.length] as Vec2) > SAME);
  for (let changed = true; changed && out.length > 3;) {
    changed = false;
    for (let i = 0; i < out.length && out.length > 3; i++) {
      const [a, p, b] = [out[(i + out.length - 1) % out.length], out[i], out[(i + 1) % out.length]] as Vec2[];
      if (onLine(p as Vec2, [a as Vec2, b as Vec2]) || dist(a as Vec2, b as Vec2) < SAME) {
        out = out.filter((_, k) => k !== i);
        changed = true;
        break;
      }
    }
  }
  return out;
}

/** Hrana obrysu (index i → i + 1), na které leží úsečka a–b, nebo −1. */
function edgeWith(o: readonly Vec2[], a: Vec2, b: Vec2): number {
  return o.findIndex((p, i) => {
    const q = o[(i + 1) % o.length] as Vec2;
    const L = dist(p, q);
    if (L < SAME || !onLine(a, [p, q]) || !onLine(b, [p, q])) return false;
    const d = norm(sub(q, p));
    const t = (x: Vec2) => dot(sub(x, p), d);
    return [t(a), t(b)].every((s) => s > -SAME && s < L + SAME);
  });
}

/** Obrys podesty po posunu hrany ramene `edge` o vektor v; `across` = bok ramene (body v přímce jdou s ním). */
export function followEdge(
  o: readonly Vec2[],
  edge: readonly [Vec2, Vec2],
  v: Vec2,
  across: boolean,
): Vec2[] {
  if (across) return o.map((p) => (onLine(p, edge) ? add(p, v) : p));
  const i = edgeWith(o, edge[0], edge[1]);
  if (i < 0) return o.map((p) => (edge.some((e) => dist(e, p) < SAME) ? add(p, v) : p));
  const p = o[i] as Vec2;
  const d = norm(sub(o[(i + 1) % o.length] as Vec2, p));
  const [a, b] = [...edge].sort((x, y) => dot(sub(x, p), d) - dot(sub(y, p), d)) as [Vec2, Vec2];
  return cleanOutline([...o.slice(0, i + 1), a, add(a, v), add(b, v), b, ...o.slice(i + 1)]);
}

// Rozklad mnohoúhelníku na trojúhelníky (ořezávání uší) v půdorysu – roviny střechy nejsou svislé, takže
// stačí souřadnice x, y. Vrací trojice indexů proti směru hodin.
import { cross, sub, type Vec2 } from '../geometry/index.ts';
import { signedArea } from '../slab/geometry.ts';

function inside(p: Vec2, a: Vec2, b: Vec2, c: Vec2): boolean {
  return (
    cross(sub(b, a), sub(p, a)) > 1e-9 &&
    cross(sub(c, b), sub(p, b)) > 1e-9 &&
    cross(sub(a, c), sub(p, c)) > 1e-9
  );
}

const same = (p: Vec2, q: Vec2) => Math.abs(p.x - q.x) < 1e-9 && Math.abs(p.y - q.y) < 1e-9;

/** Leží bod uvnitř úhlopříčky c–a, kterou uříznutí ucha vznikne? (vnitřní roh přesně na ní by zmizel) */
function onDiagonal(p: Vec2, a: Vec2, c: Vec2): boolean {
  if (same(p, a) || same(p, c)) return false;
  const d = sub(a, c);
  const t = (sub(p, c).x * d.x + sub(p, c).y * d.y) / (d.x * d.x + d.y * d.y);
  return t > 0 && t < 1 && Math.abs(cross(d, sub(p, c))) <= 1e-9 * (d.x * d.x + d.y * d.y);
}

/** První ucho obrysu; `strict` = na úhlopříčce nesmí ležet jiný roh. */
function earOf(pts: readonly Vec2[], idx: readonly number[], strict: boolean): number {
  const n = idx.length;
  return idx.findIndex((ib, k) => {
    const [ia, ic] = [idx[(k + n - 1) % n], idx[(k + 1) % n]] as [number, number];
    const [a, b, c] = [pts[ia], pts[ib], pts[ic]] as [Vec2, Vec2, Vec2];
    if (cross(sub(b, a), sub(c, b)) <= 1e-9) return false;
    return !idx.some((j) => {
      if (j === ia || j === ib || j === ic) return false;
      const p = pts[j] as Vec2;
      return inside(p, a, b, c) || (strict && onDiagonal(p, a, c));
    });
  });
}

function cutEars(pts: readonly Vec2[], strict: boolean): [number, number, number][] {
  const idx = pts.map((_, i) => i);
  if (signedArea(pts) < 0) idx.reverse();
  const out: [number, number, number][] = [];
  while (idx.length > 3) {
    const n = idx.length;
    const exact = strict ? earOf(pts, idx, true) : -1;
    const cut = exact < 0 ? earOf(pts, idx, false) : exact;
    // Zdegenerovaný obrys (body v řadě): zbytek vějířem.
    if (cut < 0) {
      for (let k = 1; k + 1 < n; k++) out.push([idx[0], idx[k], idx[k + 1]] as [number, number, number]);
      return out;
    }
    out.push([idx[(cut + n - 1) % n], idx[cut], idx[(cut + 1) % n]] as [number, number, number]);
    idx.splice(cut, 1);
  }
  if (idx.length === 3) out.push(idx as [number, number, number]);
  return out;
}

/** Dá součet trojúhelníků plochu obrysu? */
function covers(pts: readonly Vec2[], tris: readonly (readonly number[])[]): boolean {
  const area = Math.abs(signedArea(pts));
  const sum = tris.reduce((s, t) => s + Math.abs(signedArea(t.map((i) => pts[i] as Vec2))), 0);
  return Math.abs(sum - area) <= 1e-6 * area;
}

/** Trojúhelníky obrysu; přísný výběr uší jen tam, kde běžný plochu nedodrží (roh přesně na úhlopříčce). */
export function triangulate(pts: readonly Vec2[]): [number, number, number][] {
  const tris = cutEars(pts, false);
  if (covers(pts, tris)) return tris;
  const strict = cutEars(pts, true);
  return covers(pts, strict) ? strict : tris;
}

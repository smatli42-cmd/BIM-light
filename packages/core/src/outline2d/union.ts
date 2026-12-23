// Sjednocení konvexních mnohoúhelníků (navrh-pdf-podklad 6.2, PM4): obrys dílu složeného z víc konvexních
// kusů (tvarovaná deska, výřezy). Hrany všech kusů se rozdělí v průsečících; zůstane úsek, jehož střed neleží
// uvnitř jiného kusu; společné hrany dvou kusů (opačný směr) zmizí, souběžné stejným směrem zůstanou jednou.
// Úseky se spojí do smyček (vnější obrys proti směru hodin, otvory po směru) a zjednoduší se přímé body.
import type { Vec2 } from '../geometry/vec.ts';

/** Prvek pole (index mimo rozsah = chyba programu). */
export const nth = <T>(a: readonly T[], i: number): T => a[i] as T;

const EPS = 1e-6;
const cross = (a: Vec2, b: Vec2, c: Vec2) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const sub = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x - b.x, y: a.y - b.y });
const len = (v: Vec2) => Math.hypot(v.x, v.y);

/** Svislice bodu pro řazení: rozdíl pod 1e-6 mm je zaokrouhlovací chyba, jinak by obal přišel o roh na svislé hraně. */
export const column = (x: number): number => Math.round(x * 1e6);

/** Konvexní obal (monotónní řetězec), proti směru hodin, bez přímých bodů. */
export function convexHull(pts: readonly Vec2[]): Vec2[] {
  const s = [...pts].sort((a, b) => column(a.x) - column(b.x) || a.y - b.y);
  if (s.length < 3) return s;
  const half = (list: Vec2[]) => {
    const h: Vec2[] = [];
    for (const p of list) {
      while (h.length >= 2 && cross(nth(h, h.length - 2), nth(h, h.length - 1), p) <= EPS) h.pop();
      h.push(p);
    }
    h.pop();
    return h;
  };
  return [...half(s), ...half([...s].reverse())];
}

/** Obsah se znaménkem (kladný = proti směru hodin). */
export function ringArea(r: readonly Vec2[]): number {
  let a = 0;
  r.forEach((p, i) => {
    const q = nth(r, (i + 1) % r.length);
    a += p.x * q.y - q.x * p.y;
  });
  return a / 2;
}

/** Vzdálenost bodu od hrany konvexního mnohoúhelníku se znaménkem (kladná = dovnitř), nejmenší přes hrany. */
function insideDepth(poly: readonly Vec2[], p: Vec2): number {
  let d = Infinity;
  poly.forEach((a, i) => {
    const b = nth(poly, (i + 1) % poly.length);
    d = Math.min(d, cross(a, b, p) / (len(sub(b, a)) || 1));
  });
  return d;
}

/** Parametry t (0…1) na úsečce a–b, kde ji protínají hrany mnohoúhelníku (i dotyky a souběhy). */
function cutsOn(a: Vec2, b: Vec2, poly: readonly Vec2[], tol: number): number[] {
  const d = sub(b, a);
  const l2 = d.x * d.x + d.y * d.y;
  const out: number[] = [];
  poly.forEach((c, i) => {
    const e = nth(poly, (i + 1) % poly.length);
    const den = d.x * (e.y - c.y) - d.y * (e.x - c.x);
    if (Math.abs(den) > EPS * Math.sqrt(l2)) {
      const t = ((c.x - a.x) * (e.y - c.y) - (c.y - a.y) * (e.x - c.x)) / den;
      const u = ((c.x - a.x) * d.y - (c.y - a.y) * d.x) / den;
      if (u >= -EPS && u <= 1 + EPS) out.push(t);
    }
    // Koncové body hrany ležící na úsečce (souběh i dotyk vrcholem).
    for (const p of [c, e]) {
      const t = ((p.x - a.x) * d.x + (p.y - a.y) * d.y) / l2;
      const q = { x: a.x + d.x * t, y: a.y + d.y * t };
      if (len(sub(p, q)) <= tol) out.push(t);
    }
  });
  return out.filter((t) => t > EPS && t < 1 - EPS);
}

/** Směr hrany mnohoúhelníku, na které bod leží (nebo null). */
function edgeDirAt(poly: readonly Vec2[], p: Vec2, tol: number): Vec2 | null {
  for (let i = 0; i < poly.length; i++) {
    const a = nth(poly, i);
    const b = nth(poly, (i + 1) % poly.length);
    const d = sub(b, a);
    const l = len(d);
    const t = ((p.x - a.x) * d.x + (p.y - a.y) * d.y) / (l * l);
    if (t < -EPS || t > 1 + EPS) continue;
    if (Math.abs(cross(a, b, p)) / l <= tol) return d;
  }
  return null;
}

type Seg = readonly [Vec2, Vec2];

/** Má úsek a–b mnohoúhelníku i zůstat v obrysu sjednocení? */
function keeps(polys: readonly Vec2[][], i: number, a: Vec2, b: Vec2, tol: number): boolean {
  const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const d = sub(b, a);
  for (let j = 0; j < polys.length; j++) {
    if (j === i) continue;
    const p = nth(polys, j);
    const depth = insideDepth(p, m);
    if (depth > tol) return false;
    if (depth < -tol) continue;
    const e = edgeDirAt(p, m, tol);
    if (!e) continue;
    if (e.x * d.x + e.y * d.y < 0) return false;
    if (j < i) return false;
  }
  return true;
}

/** Úseky obrysu sjednocení. */
function boundarySegs(polys: readonly Vec2[][], tol: number): Seg[] {
  const out: Seg[] = [];
  polys.forEach((poly, i) => {
    poly.forEach((a, k) => {
      const b = nth(poly, (k + 1) % poly.length);
      const ts = [0, 1, ...polys.flatMap((p, j) => (j === i ? [] : cutsOn(a, b, p, tol)))];
      ts.sort((x, y) => x - y);
      const at = (t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      for (let n = 0; n + 1 < ts.length; n++) {
        if (nth(ts, n + 1) - nth(ts, n) < EPS) continue;
        const p = at(nth(ts, n));
        const q = at(nth(ts, n + 1));
        if (keeps(polys, i, p, q, tol)) out.push([p, q]);
      }
    });
  });
  return out;
}

/** Spojí úseky do smyček (napojení s tolerancí tol). */
function chain(segs: Seg[], tol: number): Vec2[][] {
  const left = [...segs];
  const loops: Vec2[][] = [];
  while (left.length) {
    const [s0] = left.splice(0, 1) as [Seg];
    const loop: Vec2[] = [s0[0]];
    let end = s0[1];
    while (len(sub(end, nth(loop, 0))) > tol) {
      const k = left.findIndex((s) => len(sub(s[0], end)) <= tol);
      if (k < 0) break;
      loop.push(end);
      end = nth(left.splice(k, 1), 0)[1];
    }
    if (loop.length >= 3) loops.push(loop);
  }
  return loops;
}

/** Vypustí body, které leží na přímce sousedů. */
export function dropCollinear(r: readonly Vec2[], tol: number): Vec2[] {
  let pts = [...r];
  for (let changed = true; changed && pts.length > 3;) {
    changed = false;
    for (let i = 0; i < pts.length; i++) {
      const a = nth(pts, (i + pts.length - 1) % pts.length);
      const b = nth(pts, (i + 1) % pts.length);
      const l = len(sub(b, a));
      if (l > 0 && Math.abs(cross(a, b, nth(pts, i))) / l <= tol) {
        pts = pts.filter((_, k) => k !== i);
        changed = true;
        break;
      }
    }
  }
  return pts;
}

/** Sjednocení konvexních mnohoúhelníků: smyčky obrysu (vnější proti směru hodin, otvory po směru). */
export function unionConvex(polys: readonly (readonly Vec2[])[], tol = 1e-3): Vec2[][] {
  const ccw = polys
    .filter((p) => p.length >= 3 && Math.abs(ringArea(p)) > tol)
    .map((p) => (ringArea(p) > 0 ? [...p] : [...p].reverse()));
  if (ccw.length === 1) return [dropCollinear(nth(ccw, 0), tol)];
  return chain(boundarySegs(ccw, tol), tol * 10)
    .map((l) => dropCollinear(l, tol))
    .filter((l) => l.length >= 3 && Math.abs(ringArea(l)) > tol);
}

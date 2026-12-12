// Tvar spádové vrstvy (návrh plocha-strecha P1, Rozhodl Code 3): přírůstek tloušťky v bodě = spád ×
// vzdálenost k nejbližší vpusti, měřená „čtvercově“ (větší z |du|, |dv| v rastru natočeném o `angle`) –
// kolem každé vpusti obrácený jehlan ze čtyř rovin, po úhlopříčkách úžlabí, mezi vpustmi hřbety. Rovina
// (pultový spád): přírůstek roste proti směru stékání od nejnižšího bodu obrysu. Výsledek jsou konvexní
// rovinné plochy v půdorysu, každá s lineární funkcí přírůstku – z nich 3D, řez, kresba i výkaz.
import type { Vec2 } from '../geometry/index.ts';
import { triangulate } from '../roof/triangulate.ts';
import { centroid, evalLin, splitConvex, subLin, type Lin } from './convex.ts';
import type { SlabDrainage } from './types.ts';

/** Rovinná plocha spádové vrstvy: konvexní mnohoúhelník a přírůstek tloušťky (mm) jako funkce bodu. */
export interface SurfaceFace {
  readonly poly: readonly Vec2[];
  readonly lin: Lin;
  /** Plocha spádu: „vpusť:strana“ (k vpustem), „plane“, „flat“. Stejná značka = jedna rovina. */
  readonly tag: string;
}

export interface DrainSurface {
  readonly faces: readonly SurfaceFace[];
  /** Přírůstek tloušťky spádové vrstvy v bodě (mm, ≥ 0). */
  extraAt(p: Vec2): number;
  /** Rovina spádu v bodě: značka a přírůstek (pro hranice ploch). */
  planeAt(p: Vec2): { readonly tag: string; readonly lin: Lin };
}

const ZERO: Lin = { a: 0, b: 0, c: 0 };
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Natočení rastru jehlanů podle nejdelší hrany obrysu (stupně). */
export function longestEdgeAngle(outline: readonly Vec2[]): number {
  let best = 0;
  let angle = 0;
  outline.forEach((p, i) => {
    const q = outline[(i + 1) % outline.length] as Vec2;
    const l = Math.hypot(q.x - p.x, q.y - p.y);
    if (l > best + 1e-6) [best, angle] = [l, (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI];
  });
  return angle;
}

/** Čtyři roviny jehlanu kolem vpusti d: s · (p − d)·směr pro směry +u, +v, −u, −v. */
function pyramid(d: Vec2, s: number, angle: number): Lin[] {
  const [c, n] = [Math.cos(rad(angle)), Math.sin(rad(angle))];
  const dirs = [
    { x: c, y: n },
    { x: -n, y: c },
    { x: -c, y: -n },
    { x: n, y: -c },
  ];
  return dirs.map((u) => ({ a: s * u.x, b: s * u.y, c: -s * (u.x * d.x + u.y * d.y) }));
}

/** Nejvyšší z rovin jehlanu v bodě (index strany a hodnota). */
function top(fs: readonly Lin[], p: Vec2): { k: number; v: number } {
  return fs.reduce((b, f, k) => (evalLin(f, p) > b.v + 1e-9 ? { k, v: evalLin(f, p) } : b), {
    k: 0,
    v: -Infinity,
  });
}

/** Vpusť a strana jehlanu platné v bodě: nejbližší vpusť (nejnižší jehlan), na ní nejvyšší rovina. */
function active(pyr: readonly Lin[][], p: Vec2): { i: number; k: number; v: number } {
  return pyr.reduce(
    (b, fs, i) => {
      const t = top(fs, p);
      return t.v < b.v - 1e-9 ? { i, ...t } : b;
    },
    { i: 0, k: 0, v: Infinity },
  );
}

/** Dolní obálka jehlanů na konvexním kusu, který nekříží žádná úhlopříčka (tam je každý jehlan rovina). */
function envelope(piece: Vec2[], pyr: readonly Lin[][], depth = 0): SurfaceFace[] {
  const c = centroid(piece);
  const best = active(pyr, c);
  const f = pyr[best.i]?.[best.k] ?? ZERO;
  const out: SurfaceFace[] = [];
  let rest = piece;
  for (let j = 0; j < pyr.length && rest.length && depth < 2 * pyr.length + 4; j++) {
    if (j === best.i) continue;
    const g = subLin(pyr[j]?.[top(pyr[j] ?? [], centroid(rest)).k] ?? ZERO, f);
    if (Math.min(...rest.map((p) => evalLin(g, p))) >= -1e-6) continue;
    const [keep, other] = splitConvex(rest, g);
    if (other.length) out.push(...envelope(other, pyr, depth + 1));
    rest = keep;
  }
  if (rest.length) out.push({ poly: rest, lin: f, tag: `${best.i}:${best.k}` });
  return out;
}

/** Konvexní trojúhelníky obrysu. */
function triangles(outline: readonly Vec2[]): Vec2[][] {
  return triangulate(outline).map((t) => t.map((i) => outline[i] as Vec2));
}

function drainFaces(
  outline: readonly Vec2[],
  drains: readonly Vec2[],
  pyr: Lin[][],
  angle: number,
): SurfaceFace[] {
  const [c, n] = [Math.cos(rad(angle)), Math.sin(rad(angle))];
  // Normály úhlopříček jehlanu: u − v a u + v.
  const normals = [
    { x: c + n, y: n - c },
    { x: c - n, y: n + c },
  ];
  let pieces = triangles(outline);
  for (const d of drains)
    for (const m of normals) {
      const g = { a: m.x, b: m.y, c: -(m.x * d.x + m.y * d.y) };
      pieces = pieces.flatMap((p) => splitConvex(p, g).filter((r) => r.length));
    }
  return pieces.flatMap((p) => envelope(p, pyr));
}

/** Tvar spádové vrstvy desky s obrysem `outline` a vpustmi `drains` (body v půdorysu, mm). */
export function drainSurface(
  outline: readonly Vec2[],
  drains: readonly Vec2[],
  drainage: SlabDrainage,
): DrainSurface {
  const s = Math.max(0, drainage.slope) / 100;
  if (drainage.mode === 'plane' && s > 0) {
    const a = rad(drainage.direction ?? 0);
    const u = { x: Math.cos(a), y: Math.sin(a) };
    const high = Math.max(...outline.map((p) => p.x * u.x + p.y * u.y));
    const lin = { a: -s * u.x, b: -s * u.y, c: s * high };
    const faces = triangles(outline).map((poly) => ({ poly, lin, tag: 'plane' }));
    return { faces, extraAt: (p) => evalLin(lin, p), planeAt: () => ({ tag: 'plane', lin }) };
  }
  if (drainage.mode !== 'drains' || s === 0 || drains.length === 0) {
    const faces = triangles(outline).map((poly) => ({ poly, lin: ZERO, tag: 'flat' }));
    return { faces, extraAt: () => 0, planeAt: () => ({ tag: 'flat', lin: ZERO }) };
  }
  const angle = drainage.angle ?? longestEdgeAngle(outline);
  const pyr = drains.map((d) => pyramid(d, s, angle));
  return {
    faces: drainFaces(outline, drains, pyr, angle),
    extraAt: (p) => Math.max(0, active(pyr, p).v),
    planeAt: (p) => {
      const a = active(pyr, p);
      return { tag: `${a.i}:${a.k}`, lin: pyr[a.i]?.[a.k] ?? ZERO };
    },
  };
}

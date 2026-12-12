// Tvar spádové vrstvy (návrh plocha-strecha P1, Rozhodl Code 3): přírůstek tloušťky v bodě = spád ×
// vzdálenost k nejbližší vpusti, měřená „čtvercově“ (větší z |du|, |dv| v rastru natočeném o `angle`) –
// kolem každé vpusti obrácený jehlan ze čtyř rovin, po úhlopříčkách úžlabí, mezi vpustmi hřbety. Rovina
// (pultový spád): přírůstek roste proti směru stékání od nejnižšího bodu obrysu. Výsledek jsou konvexní
// rovinné plochy v půdorysu, každá s lineární funkcí přírůstku – z nich 3D, řez, kresba i výkaz. Ruční dělicí
// čáry (P3: úžlabí, kontraspád, hřbet) přidají další kužely a stany (cones.ts).
import type { Vec2 } from '../geometry/index.ts';
import { triangulate } from '../roof/triangulate.ts';
import {
  activeCone,
  lowPlane,
  planeCone,
  pyramidCone,
  ridgeTent,
  topPlane,
  valleyCone,
  type Cone,
  type Tent,
} from './cones.ts';
import { centroid, evalLin, splitConvex, subLin, type Lin } from './convex.ts';
import type { SlabDrainage } from './types.ts';

/** Rovinná plocha spádové vrstvy: konvexní mnohoúhelník a přírůstek tloušťky (mm) jako funkce bodu. */
export interface SurfaceFace {
  readonly poly: readonly Vec2[];
  readonly lin: Lin;
  /**
   * Plocha spádu: „vpusť:strana“ (k vpustem), „l<čára>:k“ (úžlabí), „r<čára>:k“ (hřbet), „plane“, „flat“.
   * Stejná značka = jedna rovina.
   */
  readonly tag: string;
  /** Index vpusti, ke které voda z plochy teče (−1 = žádná). */
  readonly drain: number;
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

/** Dolní obálka kuželů na konvexním kusu, kde je každý kužel jedna rovina. */
function envelope(piece: Vec2[], cones: readonly Cone[], depth = 0): SurfaceFace[] {
  const best = activeCone(cones, centroid(piece));
  const cone = cones[best.i];
  const f = cone?.planes[best.k] ?? ZERO;
  const out: SurfaceFace[] = [];
  let rest = piece;
  for (let j = 0; j < cones.length && rest.length && depth < 2 * cones.length + 4; j++) {
    if (j === best.i) continue;
    const planes = cones[j]?.planes ?? [];
    const g = subLin(planes[topPlane(planes, centroid(rest)).k] ?? ZERO, f);
    if (Math.min(...rest.map((p) => evalLin(g, p))) >= -1e-6) continue;
    const [keep, other] = splitConvex(rest, g);
    if (other.length) out.push(...envelope(other, cones, depth + 1));
    rest = keep;
  }
  if (rest.length) out.push({ poly: rest, lin: f, tag: cone?.tag(best.k) ?? '', drain: cone?.drain ?? -1 });
  return out;
}

/** Stan zvedne část plochy, kde je nad ní (hřbet). */
function raise(faces: SurfaceFace[], tent: Tent): SurfaceFace[] {
  return faces.flatMap((f) => {
    const k = lowPlane(tent.planes, centroid(f.poly)).k;
    const t = tent.planes[k] ?? ZERO;
    const g = subLin(t, f.lin);
    const vals = f.poly.map((p) => evalLin(g, p));
    if (Math.max(...vals) <= 1e-6) return [f];
    const up = { ...f, lin: t, tag: tent.tag(k) };
    if (Math.min(...vals) >= -1e-6) return [{ ...up, poly: f.poly }];
    const [pos, neg] = splitConvex(f.poly, g);
    return [...(pos.length ? [{ ...up, poly: pos }] : []), ...(neg.length ? [{ ...f, poly: neg }] : [])];
  });
}

/** Konvexní trojúhelníky obrysu. */
function triangles(outline: readonly Vec2[]): Vec2[][] {
  return triangulate(outline).map((t) => t.map((i) => outline[i] as Vec2));
}

/** Hodnota povrchu z kuželů a stanů v bodě. */
function valueAt(cones: readonly Cone[], tents: readonly Tent[], p: Vec2) {
  const a = activeCone(cones, p);
  let best = { tag: cones[a.i]?.tag(a.k) ?? '', lin: cones[a.i]?.planes[a.k] ?? ZERO, v: a.v };
  tents.forEach((t) => {
    const l = lowPlane(t.planes, p);
    if (l.v > best.v + 1e-9) best = { tag: t.tag(l.k), lin: t.planes[l.k] ?? ZERO, v: l.v };
  });
  return best;
}

/** Plochy z kuželů a stanů: obrys rozdělený přímkami změny rovin, pak dolní obálka a hřbety. */
function build(outline: readonly Vec2[], cones: readonly Cone[], tents: readonly Tent[]): DrainSurface {
  let pieces = triangles(outline);
  for (const g of [...cones, ...tents].flatMap((c) => c.splits))
    pieces = pieces.flatMap((p) => splitConvex(p, g).filter((r) => r.length));
  const faces = tents.reduce(
    (fs, t) => raise(fs, t),
    pieces.flatMap((p) => envelope(p, cones)),
  );
  return {
    faces: tents.length
      ? faces.map((f) => (f.tag.startsWith('r') ? { ...f, drain: activeDrain(cones, f.poly) } : f))
      : faces,
    extraAt: (p) => Math.max(0, valueAt(cones, tents, p).v),
    planeAt: (p) => valueAt(cones, tents, p),
  };
}

const activeDrain = (cones: readonly Cone[], poly: readonly Vec2[]) =>
  cones[activeCone(cones, centroid(poly)).i]?.drain ?? -1;

/** Kužely dělicích čar (úžlabí, kontraspád) a stany hřbetů nad povrchem z `base` kuželů (P3). */
function withLines(outline: readonly Vec2[], base: Cone[], drainage: SlabDrainage, s: number) {
  const lines = (drainage.lines ?? []).filter((l) => Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y) > 1);
  const at = (p: Vec2) => {
    const a = activeCone(base, p);
    return { v: a.v, drain: base[a.i]?.drain ?? -1 };
  };
  const cones = [...base, ...lines.flatMap((l, j) => (l.kind === 'ridge' ? [] : [valleyCone(l, at, s, j)]))];
  const tents = lines.flatMap((l, j) =>
    l.kind === 'ridge' ? [ridgeTent(l, (p) => activeCone(cones, p).v, s, j)] : [],
  );
  return build(outline, cones, tents);
}

/** Tvar spádové vrstvy desky s obrysem `outline` a vpustmi `drains` (body v půdorysu, mm). */
export function drainSurface(
  outline: readonly Vec2[],
  drains: readonly Vec2[],
  drainage: SlabDrainage,
): DrainSurface {
  const s = Math.max(0, drainage.slope) / 100;
  const lines = drainage.lines?.length ?? 0;
  if (drainage.mode === 'plane' && s > 0) {
    const a = rad(drainage.direction ?? 0);
    const u = { x: Math.cos(a), y: Math.sin(a) };
    const high = Math.max(...outline.map((p) => p.x * u.x + p.y * u.y));
    const lin = { a: -s * u.x, b: -s * u.y, c: s * high };
    if (lines) return withLines(outline, [planeCone(lin)], drainage, s);
    const faces = triangles(outline).map((poly) => ({ poly, lin, tag: 'plane', drain: -1 }));
    return { faces, extraAt: (p) => evalLin(lin, p), planeAt: () => ({ tag: 'plane', lin }) };
  }
  if (drainage.mode !== 'drains' || s === 0 || drains.length === 0) {
    const faces = triangles(outline).map((poly) => ({ poly, lin: ZERO, tag: 'flat', drain: -1 }));
    return { faces, extraAt: () => 0, planeAt: () => ({ tag: 'flat', lin: ZERO }) };
  }
  const angle = drainage.angle ?? longestEdgeAngle(outline);
  const pyr = drains.map((d, i) => pyramidCone(d, s, angle, i));
  return lines ? withLines(outline, pyr, drainage, s) : build(outline, pyr, []);
}

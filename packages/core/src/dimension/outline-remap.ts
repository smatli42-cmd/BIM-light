// Číslo hrany nebo rohu obrysu po jeho změně (revize 28-2): kóta odkazuje pořadovým číslem, a když bod přibude,
// ubude nebo obrys začne jinde, najde se tatáž hrana podle polohy (stejně jako úsek zábradlí, railing/edge-remap.ts).
import { arcData, cross, dist, dot, norm, sub, type Path, type Vec2 } from '../geometry/index.ts';

/** Obrys prvku: body (rohy, úchyty) a hrany v pořadí, na které kóta odkazuje. */
export interface DimOutline {
  readonly points: readonly Vec2[];
  readonly edges: readonly Path[];
}

const TOL = 0.5;
const mod = (i: number, n: number) => ((i % n) + n) % n;

/** Posunul se celý obrys o jeden vektor? */
function translated(a: readonly Vec2[], b: readonly Vec2[]): boolean {
  const [p, q] = [a[0], b[0]];
  if (!p || !q) return true;
  const v = sub(q, p);
  return a.every((x, i) => dist({ x: x.x + v.x, y: x.y + v.y }, b[i] as Vec2) <= TOL);
}

/**
 * O kolik míst se posunulo číslování obrysu se stejným počtem bodů; null = číslování se změnilo jinak.
 * Obrys posunutý celý, nebo bez jediného bodu na starém místě, si čísla drží.
 */
function shiftOf(a: DimOutline, b: DimOutline): number | null {
  if (a.points.length !== b.points.length || a.edges.length !== b.edges.length) return null;
  if (translated(a.points, b.points)) return 0;
  const n = a.points.length;
  // Úchyty 2D kresby se smí opakovat (střed), proto má přednost bod se stejným číslem.
  const hits = a.points.flatMap((p, i) => {
    if (dist(p, b.points[i] as Vec2) <= TOL) return [0];
    const j = b.points.findIndex((q) => dist(p, q) <= TOL);
    return j < 0 ? [] : [mod(j - i, n)];
  });
  const k = hits[0] ?? 0;
  return hits.every((h) => h === k) ? k : null;
}

const isArc = (p: Path): p is Extract<Path, { kind: 'arc' }> => p.kind === 'arc' && Math.abs(p.bulge) > 1e-9;

/** Délka společné části hran na téže přímce (nebo kružnici) a stejného směru; 0 = jiná hrana. */
function shared(a: Path, b: Path): number {
  if (dist(a.start, b.start) <= TOL && dist(a.end, b.end) <= TOL && isArc(a) === isArc(b)) return Infinity;
  if (isArc(a) && isArc(b)) {
    const [x, y] = [arcData(a), arcData(b)];
    const same = dist(x.center, y.center) <= 1 && Math.abs(x.radius - y.radius) <= 1;
    return same && x.sweep * y.sweep > 0 ? 1 : 0;
  }
  if (isArc(a) || isArc(b)) return 0;
  const len = dist(a.start, a.end);
  if (len < TOL) return 0;
  const u = norm(sub(a.end, a.start));
  const [p, q] = [sub(b.start, a.start), sub(b.end, a.start)];
  if (Math.abs(cross(u, p)) > TOL || Math.abs(cross(u, q)) > TOL) return 0;
  const over = Math.min(len, dot(q, u)) - Math.max(0, dot(p, u));
  return over > TOL ? over : 0;
}

/** Nové číslo hrany `i`; null = hrana z obrysu zmizela. Z rozdělené hrany zůstane nejdelší část. */
export function remapEdge(a: DimOutline, b: DimOutline, i: number): number | null {
  const k = shiftOf(a, b);
  if (k !== null) return b.edges.length ? mod(i + k, b.edges.length) : null;
  const old = a.edges[i];
  if (!old) return null;
  let best: number | null = null;
  let most = 0;
  b.edges.forEach((e, j) => {
    const s = shared(old, e);
    if (s > most) [best, most] = [j, s];
  });
  return best;
}

/** Nové číslo rohu `i`; null = roh z obrysu zmizel. */
export function remapVertex(a: DimOutline, b: DimOutline, i: number): number | null {
  const k = shiftOf(a, b);
  if (k !== null) return b.points.length ? mod(i + k, b.points.length) : null;
  const old = a.points[i];
  const j = old ? b.points.findIndex((q) => dist(old, q) <= TOL) : -1;
  return j < 0 ? null : j;
}

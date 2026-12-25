// Čáry půdorysu základů (návrh 3.10): pohled shora na pasy bez dělicích čar mezi nimi. Obrys v základové spáře,
// horní hrany (bednění, stupeň) a hrany zakryté vyšším základem; kryjící se čáry jednou, silnější má přednost.
import { insidePolygons } from '../covering/clip-line.ts';
import type { PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { stationAt } from '../opening/along.ts';
import { foundation, type FootingBody, type FootingSolved } from './foundation.ts';
import { cuts, TOL } from './edge-cuts.ts';
import { hullEdges, type HullEdge } from './hull-edges.ts';
import { stepLines } from './plan-steps.ts';

/** `step` = odskok základové spáry pasu; hrana hlubšího pasu pod mělčím je skrytá (`hidden`). */
export type FootingLineRole = 'outline' | 'top' | 'hidden' | 'step';

export interface FootingLine {
  readonly footingId: Id;
  readonly role: FootingLineRole;
  readonly points: readonly Vec2[];
  readonly closed: boolean;
}

/** Základ stojí spodní hranou tělesa na základové spáře (těleso dna); `seams` = zlomy skladby pasu s odskoky. */
type Body = FootingBody & { readonly low: boolean; readonly seams: readonly Seam[] };
interface Seam {
  readonly point: Vec2;
  readonly tangent: Vec2;
}
interface Piece {
  readonly a: Vec2;
  readonly b: Vec2;
  readonly role: FootingLineRole;
}

/** Jak daleko od hrany se zkouší, co je na její levé a pravé straně (mm). */
const SIDE = 0.5;

const rings = (b: Pick<FootingBody, 'shape'>) => b.shape.flatMap((p) => [p.outer, ...p.holes]);

/** Leží hrana na zlomu skladby? Ten je uvnitř pasu, místo něj se kreslí čára odskoku. */
const onSeam = (a: Vec2, b: Vec2, seams: readonly Seam[]): boolean =>
  seams.some((s) =>
    [a, b].every((p) => Math.abs((p.x - s.point.x) * s.tangent.x + (p.y - s.point.y) * s.tangent.y) < 1),
  );

/** Hrany zkoseného základu nad obrysem dna: úseky, které zakrývá vyšší základ, jsou skryté. */
function hullPieces(e: HullEdge, all: readonly Body[]): Piece[] {
  const len = Math.hypot(e.b.x - e.a.x, e.b.y - e.a.y);
  if (len < 1) return [];
  const n = { x: (-(e.b.y - e.a.y) / len) * SIDE, y: ((e.b.x - e.a.x) / len) * SIDE };
  const at = (t: number): Vec2 => ({ x: e.a.x + (e.b.x - e.a.x) * t, y: e.a.y + (e.b.y - e.a.y) * t });
  const over = all.filter((o) => o.z0 >= Math.max(e.za, e.zb) - TOL || o.low);
  const ts = cuts(e.a, e.b, over.flatMap(rings));
  const above = over.filter((o) => o.z0 >= Math.max(e.za, e.zb) - TOL).flatMap((o) => o.shape);
  const low = over.filter((o) => o.low).flatMap((o) => o.shape);
  return ts.slice(1).flatMap((t1, i): Piece[] => {
    const t0 = ts[i] as number;
    if ((t1 - t0) * len < TOL * 2) return [];
    const m = at((t0 + t1) / 2);
    const [l, r] = [
      { x: m.x + n.x, y: m.y + n.y },
      { x: m.x - n.x, y: m.y - n.y },
    ];
    if (insidePolygons(l, low) !== insidePolygons(r, low)) return [];
    const hidden = insidePolygons(l, above) && insidePolygons(r, above);
    return [{ a: at(t0), b: at(t1), role: hidden ? 'hidden' : 'top' }];
  });
}

/** Úseky hrany a → b tělesa `body`, které se kreslí. */
function edgePieces(a: Vec2, b: Vec2, body: Body, near: readonly Body[]): Piece[] {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len < TOL || onSeam(a, b, body.seams)) return [];
  const n = { x: (-(b.y - a.y) / len) * SIDE, y: ((b.x - a.x) / len) * SIDE };
  const at = (t: number): Vec2 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  const ts = cuts(a, b, near.flatMap(rings));
  const polys = (f: (o: Body) => boolean): PlanePolygon[] => near.filter(f).flatMap((o) => o.shape);
  // I s vlastním tělesem: spára má po jedné straně jeho a po druhé souseda.
  // Beton jednoho a bednění druhého pasu ve stejné výšce hranu nemají (roh pasů s různou spárou).
  const same = (o: Body) =>
    Math.abs(o.z1 - body.z1) < TOL &&
    (o.footingId !== body.footingId || o.part.materialId === body.part.materialId);
  const level = [...body.shape, ...polys(same)];
  const above = polys((o) => o.z0 >= body.z1 - TOL);
  const low = body.low ? [] : polys((o) => o.low);
  return ts.slice(1).flatMap((t1, i): Piece[] => {
    const t0 = ts[i] as number;
    if ((t1 - t0) * len < TOL * 2) return [];
    const m = at((t0 + t1) / 2);
    const [l, r] = [
      { x: m.x + n.x, y: m.y + n.y },
      { x: m.x - n.x, y: m.y - n.y },
    ];
    const both = (set: readonly PlanePolygon[]) => insidePolygons(l, set) && insidePolygons(r, set);
    const edgeOf = (set: readonly PlanePolygon[]) => insidePolygons(l, set) !== insidePolygons(r, set);
    // Spára mezi spojenými pasy; hrana nad obrysem dna.
    if (both(level) || edgeOf(low)) return [];
    return [{ a: at(t0), b: at(t1), role: both(above) ? 'hidden' : body.low ? 'outline' : 'top' }];
  });
}

const near2 = (p: Vec2, q: Vec2) => Math.hypot(p.x - q.x, p.y - q.y) < TOL;
const straight = (a: Vec2, b: Vec2, c: Vec2) =>
  Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) <
  TOL * (Math.hypot(c.x - a.x, c.y - a.y) || 1);

/** Navazující úseky stejné role jako jedna lomená čára. */
function chained(footingId: Id, pieces: readonly Piece[]): FootingLine[] {
  const lines: { role: FootingLineRole; pts: Vec2[] }[] = [];
  for (const p of pieces) {
    const last = lines[lines.length - 1];
    const end = last?.pts[last.pts.length - 1];
    if (!last || !end || last.role !== p.role || !near2(end, p.a))
      lines.push({ role: p.role, pts: [p.a, p.b] });
    else {
      const prev = last.pts[last.pts.length - 2] as Vec2;
      if (straight(prev, end, p.b)) last.pts.pop();
      last.pts.push(p.b);
    }
  }
  // Obrys začal uprostřed čáry: konec se napojí na začátek.
  const [first, last] = [lines[0], lines[lines.length - 1]];
  if (first && last && first !== last && first.role === last.role) {
    if (near2(last.pts[last.pts.length - 1] as Vec2, first.pts[0] as Vec2)) {
      first.pts.unshift(...last.pts.slice(0, -1));
      lines.pop();
    }
  }
  return lines.map(({ role, pts }) => {
    const closed = pts.length > 3 && near2(pts[0] as Vec2, pts[pts.length - 1] as Vec2);
    return { footingId, role, points: closed ? pts.slice(0, -1) : pts, closed };
  });
}

/** Tělesa základu pro kresbu; pas s odskoky má dno po úsecích a ostatní tělesa jsou nad ním. */
function bodiesOf(s: FootingSolved): Body[] {
  if (s.segments.length < 2)
    return s.bodies.map((b, i) => ({ ...b, low: i === s.bodies.length - 1, seams: [] }));
  const seams = s.joints.map((x) => stationAt(s.base, x));
  const soles = s.segments.flatMap(({ foot, bottom, parts }): Body[] => {
    const low = parts[parts.length - 1];
    return low
      ? [{ footingId: s.footing.id, part: low.part, z0: bottom, z1: low.z1, shape: foot, low: true, seams }]
      : [];
  });
  return [...s.bodies.map((b) => ({ ...b, low: false, seams })), ...soles];
}

/** Čáry všech základů; drží se podle modelu. */
export const footingLines = modelMemo(
  () => '',
  (m: Model): FootingLine[] => {
    const list = foundation(m);
    const all = list.flatMap(bodiesOf);
    const hulls = hullEdges(m, false);
    // Zkosený základ má z těles jen obrys dna, ostatní hrany dá společný obrys (hull-edges.ts).
    const edges = all.flatMap((body) => {
      if (!body.low && hulls.has(body.footingId)) return [];
      const near = all.filter((o) => o !== body);
      return rings(body).flatMap((r) =>
        chained(
          body.footingId,
          r.flatMap((a, i) => edgePieces(a, r[(i + 1) % r.length] as Vec2, body, near)),
        ),
      );
    });
    const slopes = [...hulls].flatMap(([id, own]) =>
      chained(
        id,
        own.flatMap((e) => hullPieces(e, all)),
      ),
    );
    return [...edges, ...slopes, ...list.flatMap(stepLines)];
  },
);

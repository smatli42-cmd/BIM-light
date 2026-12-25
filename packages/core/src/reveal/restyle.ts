// Přepsané čáry materiálu v ostění (O1, položky stylu v style.ts): čáry stěny se rozdělí na hranici stavebního
// otvoru a části na omítce nebo zateplení v ostění dostanou své pero, barvu a typ čáry.
import { intersectPolys, planePolygon, unionAll, type PlanePolygon } from '../covering/polygon.ts';
import { insidePolygons } from '../covering/clip-line.ts';
import type { Primitive, Stroke } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { openingLevels } from '../opening/geometry.ts';
import type { CutPiece } from '../section/cut.ts';
import type { SectionFrame } from '../section/frame.ts';
import type { WallGeometry } from '../wall/geometry.ts';
import { getWall } from '../wall/queries.ts';
import { sliceAt } from '../window/cut.ts';
import { planRing } from '../window/place.ts';
import { openingReveal, type OpeningReveal } from './build.ts';
import { holeInSection } from './section.ts';
import { NO_INSET, type RevealKind } from './stack.ts';
import type { RevealLook } from './style.ts';

const TOL = 0.3;

/** Oblast materiálu v ostění (souřadnice kresby) a co se na jejích čarách mění. */
interface Region {
  readonly area: readonly PlanePolygon[];
  readonly stroke: Partial<Stroke>;
}

const merged = (rings: readonly (readonly Vec2[])[]): PlanePolygon[] =>
  rings.reduce<PlanePolygon[]>((a, r) => unionAll(a, planePolygon(r)), []);

function regions(
  look: RevealLook,
  rough: readonly (readonly Vec2[])[],
  material: (kind: RevealKind) => PlanePolygon[],
): Region[] {
  const hole = merged(rough);
  // Hranu mezi omítkou a zateplením kreslí omítka, proto je první.
  return (['finish', 'insulation'] as const).flatMap((kind) => {
    const stroke = look.stroke[kind];
    if (!stroke) return [];
    const area = intersectPolys(hole, material(kind));
    return area.length ? [{ area, stroke }] : [];
  });
}

/** Vzdálenost bodu od úsečky. */
function away(q: Vec2, a: Vec2, b: Vec2): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const t = Math.min(1, Math.max(0, ((q.x - a.x) * dx + (q.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(q.x - a.x - dx * t, q.y - a.y - dy * t);
}

const ringsOf = (area: readonly PlanePolygon[]) => area.flatMap((p) => [p.outer, ...p.holes]);
const edgesOf = (area: readonly PlanePolygon[]): (readonly [Vec2, Vec2])[] =>
  ringsOf(area).flatMap((r) => r.map((a, i) => [a, r[(i + 1) % r.length] as Vec2] as const));

const touches = (r: Region, q: Vec2): boolean =>
  insidePolygons(q, r.area) || edgesOf(r.area).some(([a, b]) => away(q, a, b) < TOL);

/** Místa úsečky a–b (0–1), kde protíná hranu oblasti nebo míjí její roh. */
function splits(a: Vec2, b: Vec2, r: Region): number[] {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const len2 = dx * dx + dy * dy || 1;
  return edgesOf(r.area).flatMap(([p, q]) => {
    const [ex, ey] = [q.x - p.x, q.y - p.y];
    const den = dx * ey - dy * ex;
    const out = away(p, a, b) < TOL ? [((p.x - a.x) * dx + (p.y - a.y) * dy) / len2] : [];
    if (Math.abs(den) < 1e-9) return out;
    const t = ((p.x - a.x) * ey - (p.y - a.y) * ex) / den;
    const s = ((p.x - a.x) * dy - (p.y - a.y) * dx) / den;
    return s >= 0 && s <= 1 ? [...out, t] : out;
  });
}

type Line = Extract<Primitive, { kind: 'line' }>;

function restyleLine(line: Line, all: readonly Region[]): Primitive[] {
  const pts = line.closed && line.points[0] ? [...line.points, line.points[0]] : [...line.points];
  const runs: { region: Region | undefined; points: Vec2[] }[] = [];
  pts.slice(1).forEach((b, i) => {
    const a = pts[i] as Vec2;
    const ts = [0, ...all.flatMap((r) => splits(a, b, r)).filter((t) => t > 1e-6 && t < 1 - 1e-6), 1].sort(
      (x, y) => x - y,
    );
    const at = (t: number): Vec2 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    ts.slice(1).forEach((t1, k) => {
      const t0 = ts[k] as number;
      if (t1 - t0 < 1e-9) return;
      const region = all.find((r) => touches(r, at((t0 + t1) / 2)));
      const last = runs.at(-1);
      if (last && last.region === region) last.points.push(at(t1));
      else runs.push({ region, points: [at(t0), at(t1)] });
    });
  });
  if (runs.every((r) => !r.region)) return [line];
  return runs.map(({ region, points }) => ({
    ...line,
    points,
    closed: false,
    stroke: { ...line.stroke, ...region?.stroke },
  }));
}

const restyle = (lines: readonly Primitive[], all: readonly Region[]): Primitive[] =>
  all.length ? lines.flatMap((p) => (p.kind === 'line' ? restyleLine(p, all) : [p])) : [...lines];

/** Položka stylu vrstvy; jádro jen když se zalamuje (lícová přizdívka), jinak žádná. */
const kindOf = (fn: string | undefined, reveal: string | undefined): RevealKind | null =>
  fn === 'insulation' || fn === 'finish' ? fn : reveal === 'wrap' ? 'finish' : null;

/** Světlost stavebního otvoru v půdorysu ve výšce `z` nad jeho spodkem. */
function roughPlan(r: OpeningReveal, z: number): Vec2[][] {
  const ring = sliceAt(r.profile(NO_INSET), z);
  return ring ? [planRing(r.place, ring)] : [];
}

/** Čáry stěn v půdorysu s přepisy ostění; `level` = rovina řezu nad ±0,000. */
export function restylePlanLines(
  model: Model,
  looks: readonly RevealLook[],
  geoms: ReadonlyMap<string, WallGeometry>,
  level: number,
  lines: readonly Primitive[],
): Primitive[] {
  const all = looks.flatMap((look) => {
    const geom = geoms.get(look.opening.hostId);
    const wall = geom && getWall(model, look.opening.hostId);
    const r = wall && openingReveal(model, look.opening, wall);
    if (!r) return [];
    const lv = openingLevels(model, look.opening, wall);
    const z = level >= lv.bottom && level <= lv.top ? level - lv.bottom : (lv.top - lv.bottom) / 2;
    return regions(look, roughPlan(r, z), (kind) =>
      merged(
        geom.layers
          .filter((l) => kindOf(l.span.layer.function, l.span.layer.reveal) === kind)
          .flatMap((l) => [...l.polygons]),
      ),
    );
  });
  return restyle(lines, all);
}

/** Čáry řezaných stěn s přepisy ostění. */
export function restyleSectionLines(
  model: Model,
  looks: readonly RevealLook[],
  f: SectionFrame,
  pieces: readonly CutPiece[],
  lines: readonly Primitive[],
): Primitive[] {
  const all = looks.flatMap((look) => {
    const own = pieces.filter((p) => p.elementId === look.opening.hostId);
    const wall = own.length ? getWall(model, look.opening.hostId) : undefined;
    const r = wall && openingReveal(model, look.opening, wall);
    if (!r) return [];
    const hole = holeInSection(r.place, r.profile(NO_INSET), f, r.faces[0] - 1, r.faces[1] + 1);
    return regions(look, hole, (kind) =>
      own
        .filter((p) => kindOf(p.fn, r.layers[p.layer ?? -1]?.reveal) === kind)
        .reduce<PlanePolygon[]>((a, p) => unionAll(a, [...p.shapes]), []),
    );
  });
  return restyle(lines, all);
}

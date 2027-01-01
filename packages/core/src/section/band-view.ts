// Stěna s více výškovými pásy v pohledu a za rovinou řezu (základ 10): obrys je sjednocení pásů (ustoupený
// sokl je užší i při pohledu na čelo) a tam, kde se na viděné straně změní materiál nebo poloha líce, je mezi
// pásy vodorovná hrana (Revit skládaná stěna). Jen výpočet, nic se neukládá.
import { unionAll, type PlanePolygon } from '../covering/polygon.ts';
import { rowIntervals } from '../covering/rows.ts';
import { dot, leftNormal, norm, pointAt, sub, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { ringLevel, withRing, type RingLevel } from '../ring-beam/level.ts';
import { layerLevels, wallHeight } from '../wall-height/resolve.ts';
import { modelAtLevel, wallAtBand } from '../wall/band-model.ts';
import { wallGeometry, type WallGeometry } from '../wall/geometry.ts';
import type { LayerSpan } from '../wall/layers.ts';
import type { Wall } from '../wall/types.ts';
import type { ViewMark } from '../window/view-marks.ts';
import type { SectionFrame } from './frame.ts';

/** Úsek stěny s jednou skladbou: půdorys a výšky. */
export interface ViewBand {
  readonly geometry: WallGeometry;
  /** Model a stěna v tomto pásu (vrstvy v ostění otvorů). */
  readonly model: Model;
  readonly wall: Wall;
  readonly bottom: number;
  readonly top: number;
  readonly flatTop: number;
}

/** Výškové pásy stěny zdola nahoru; stěna s jednou skladbou má jeden. Věnec v holém líci je další pás. */
export const viewBands = (model: Model, wall: Wall): ViewBand[] => {
  const bands = typeBands(model, wall);
  const ring = ringLevel(model, wall);
  return ring ? bands.flatMap((b) => aroundRing(b, ring)) : bands;
};

/** Pás rozdělený věncem; pod omítkou nebo izolací věnec vidět není, pás zůstane celý. */
function aroundRing(b: ViewBand, ring: RingLevel): ViewBand[] {
  const { layers } = b.geometry.section;
  const bare = [layers[0], layers.at(-1)].some((l) => l?.layer.function === 'core');
  if (!bare || ring.top <= b.bottom + 1 || ring.bottom >= b.top - 1) return [b];
  const zs = [b.bottom, ...[ring.bottom, ring.top].filter((z) => z > b.bottom + 1 && z < b.top - 1), b.top];
  return zs.slice(1).map((top, i) => {
    const bottom = zs[i] as number;
    const inside = (bottom + top) / 2 > ring.bottom && (bottom + top) / 2 < ring.top;
    const geometry = inside ? withRing(b.geometry, ring.materialId) : b.geometry;
    return { ...b, geometry, bottom, top, flatTop: top < b.top ? Math.min(top, b.flatTop) : b.flatTop };
  });
}

function typeBands(model: Model, wall: Wall): ViewBand[] {
  const h = wallHeight(model, wall);
  if (h.bands.length < 2) {
    const geometry = wallGeometry(model, wall, Number.NEGATIVE_INFINITY);
    return [{ geometry, model, wall, bottom: h.bottom, top: h.top, flatTop: h.flatTop }];
  }
  return h.bands.map((b, i) => {
    const at = modelAtLevel(model, (b.bottom + b.top) / 2);
    const own = wallAtBand(model, wall, i);
    const geometry = wallGeometry(at, own, Number.NEGATIVE_INFINITY);
    const { flatTop } = layerLevels(h, -1, i);
    return { geometry, model: at, wall: own, bottom: b.bottom, top: b.top, flatTop };
  });
}

/** Obrysy pásů slité do jedné siluety. */
export const mergeBodies = (bodies: readonly PlanePolygon[][]): PlanePolygon[] =>
  bodies.slice(1).reduce<PlanePolygon[]>((a, b) => unionAll(a, b), bodies[0] ?? []);

const outer = (g: WallGeometry, side: 'ref' | 'opp'): LayerSpan | undefined =>
  side === 'ref' ? g.section.layers[0] : g.section.layers.at(-1);

/** Mění se líc strany `side` mezi pásy (materiál nebo poloha)? */
function changes(a: WallGeometry, b: WallGeometry, side: 'ref' | 'opp'): boolean {
  const [x, y] = [outer(a, side), outer(b, side)];
  if (!x || !y) return true;
  return (
    x.layer.materialId !== y.layer.materialId || Math.abs(a.section.faces[side] - b.section.faces[side]) > 0.5
  );
}

/** Kolik dílků oblouku stačí na to, která jeho strana je vidět. */
const ARC_STEPS = 16;

/** Směry stěny: přímá má jeden, oblouk po dílcích. */
function directions({ path }: Wall): Vec2[] {
  const n = path.kind === 'arc' ? ARC_STEPS : 1;
  const at = Array.from({ length: n + 1 }, (_, i) => pointAt(path, i / n));
  return at.slice(1).map((p, i) => norm(sub(p, at[i] ?? path.start)));
}

/** Strany stěny, které jsou v pohledu vidět; z čela (a u oblouku natočeného oběma směry) obě. */
function seenSides(wall: Wall, g: WallGeometry, f: SectionFrame): ('ref' | 'opp')[] {
  const turn = Math.sign(g.section.faces.ref - g.section.faces.opp);
  const c = directions(wall).map((d) => dot(leftNormal(d), f.look) * turn);
  return (['ref', 'opp'] as const).filter((s) => c.some((x) => (s === 'ref' ? x < 0.05 : x > -0.05)));
}

/** Vodorovné hrany mezi pásy uvnitř plochy stěny (bez otvorů). */
export function bandEdges(
  wall: Wall,
  bands: readonly ViewBand[],
  shapes: readonly PlanePolygon[],
  f: SectionFrame,
): ViewMark[] {
  return bands.slice(1).flatMap((b, i): ViewMark[] => {
    const below = bands[i] as ViewBand;
    if (!seenSides(wall, b.geometry, f).some((s) => changes(below.geometry, b.geometry, s))) return [];
    const z = b.bottom;
    // Těsně pod hranicí a nad ní: širší z obou pásů určí délku hrany.
    const [lo, hi] = [rowIntervals([...shapes], z - 0.01), rowIntervals([...shapes], z + 0.01)];
    return joined([...lo, ...hi]).map(([u0, u1]) => ({
      role: 'hrana tvaru',
      points: [
        { x: u0, y: z },
        { x: u1, y: z },
      ],
      closed: false,
      dashed: false,
    }));
  });
}

/** Překrývající se úseky spojené do jednoho. */
function joined(rows: readonly (readonly [number, number])[]): [number, number][] {
  const out: [number, number][] = [];
  for (const [a, b] of [...rows].sort((x, y) => x[0] - y[0])) {
    const last = out.at(-1);
    if (last && a <= last[1] + 0.01) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

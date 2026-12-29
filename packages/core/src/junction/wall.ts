// Obrys každé vrstvy jedné stěny po napojení: pás vrstvy ∩ poloroviny obou konců − mezery (stěna jako
// hostitel v T, kříž, dvojice v uzlu, otvory v rovině řezu – Z4) + kousky navíc (zahnutá omítka).
// Kousky jedné vrstvy se slijí. Pás vrstvy (přímka, oblouk, lichoběžník) je v band.ts.
import { arcData, mul, pathLength, type Path, type PathEnd, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { stationAt } from '../opening/along.ts';
import type { Model } from '../model/types.ts';
import { openingGaps } from '../opening/jamb.ts';
import { cuttingOpenings } from '../opening/plan-cut.ts';
import type { Opening } from '../opening/types.ts';
import { DEFAULT_CUT_HEIGHT } from '../wall/layers.ts';
import { bandKey } from '../wall/band-mark.ts';
import { allWalls, wallSection } from '../wall/queries.ts';
import { bandPolygon } from './band.ts';
import { cutByOutlines, outlineShape, outlineWallsNear } from './outline.ts';
import type { Wall } from '../wall/types.ts';
import { clipReach } from './arc-far.ts';
import { unionLoops } from './chain.ts';
import { neighbours, subEdges } from './edges.ts';
import { clipAll, halfPlane, MIN_AREA, signedArea, type Cut } from './half-plane.ts';
import { crossings, throughNodes } from './nodes.ts';
import { endResultWithout } from './absent.ts';
import { neighbourBands } from './joined.ts';
import { crossNode, crossOther, teeNode } from './solve.ts';
import type { EndJoin, EndResult, Gap, LayerEnd, NodeResult } from './types.ts';

export interface WallJunction {
  readonly joins: Readonly<Record<PathEnd, EndJoin>>;
  readonly ends: Readonly<Record<PathEnd, EndResult>>;
  /** Mnohoúhelníky každé vrstvy po napojení (index = pořadí vrstvy v řezu od referenční strany). */
  readonly layers: readonly (readonly (readonly Vec2[])[])[];
  /** Obrys stěny = sjednocení všech jejích vrstev (uzavřené smyčky proti směru hodin). */
  readonly outlines: readonly (readonly Vec2[])[];
}

const isArc = (p: Path): p is Extract<Path, { kind: 'arc' }> => p.kind === 'arc' && Math.abs(p.bulge) > 1e-9;

const big = (p: readonly Vec2[]) => p.length >= 3 && Math.abs(signedArea(p)) > MIN_AREA;

/** Slije kousky (sdílené hrany zmizí). */
export function mergePieces(pieces: readonly (readonly Vec2[])[]): Vec2[][] {
  if (pieces.length <= 1) return pieces.map((p) => [...p]);
  const set = subEdges(pieces);
  return unionLoops(set, neighbours(set)).filter(big);
}

/**
 * U oblouku platí řezy každého konce jen pro jeho polovinu pásu (dělí ji přímka středem stěny), aby
 * přímka řezu neprořízla oblouk na druhé straně kružnice. U přímé stěny jedna polovina = celý pás.
 */
function halves(path: Path): [Cut[], Cut[]] {
  if (!isArc(path)) return [[], []];
  const st = stationAt(path, pathLength(path) / 2);
  const back = { x: -st.tangent.x, y: -st.tangent.y };
  return [[halfPlane(st.point, st.normal, back)], [halfPlane(st.point, st.normal, st.tangent)]];
}

/** Menší poloměr pásu vrstvy na oblouku (offset doleva od směru kreslení). */
function innerRadius(path: Path, span: { from: number; to: number }): number {
  if (!isArc(path)) return 0;
  const { radius, sweep } = arcData(path);
  return Math.min(...[span.from, span.to].map((o) => radius - Math.sign(sweep) * o));
}

/** Poloroviny „za začátkem“ a „před koncem“ referenční čáry (tělo stěny bez prodloužení). */
function bodyCuts(path: Path): [Cut, Cut] {
  const s = stationAt(path, 0);
  const e = stationAt(path, pathLength(path));
  return [halfPlane(s.point, s.normal, s.tangent), halfPlane(e.point, e.normal, mul(e.tangent, -1))];
}

/**
 * Části pásu po ořezu řezy konců; zahodí ty, které leží celé v prodloužení za koncem (řez kružnicí
 * může prodloužený pás protnout podruhé daleko za uzlem, Z5).
 */
function cutBand(band: Vec2[], cuts: readonly Cut[], body: readonly Cut[]): Vec2[][] {
  return inBody(clipAll(band, cuts), body);
}

function inBody(parts: Vec2[][], body: readonly Cut[]): Vec2[][] {
  return parts.length <= 1 ? parts : parts.filter((p) => clipAll(p, body).some(big));
}

function layerPieces(
  band: Vec2[],
  geo: { path: Path; rMin: number; half: [Cut[], Cut[]]; body: [Cut, Cut] },
  s: LayerEnd,
  e: LayerEnd,
  gaps: readonly Gap[],
): Vec2[][] {
  let pieces: Vec2[][] = [];
  const { path, rMin, half, body } = geo;
  if (isArc(path)) {
    const reach = (i: 0 | 1, cuts: readonly Cut[]) =>
      clipReach(clipAll(band, half[i]), cuts, { path, end: i ? 'end' : 'start', rMin });
    for (const vs of s.variants) pieces.push(...inBody(reach(0, vs), [body[0]]));
    for (const ve of e.variants) pieces.push(...inBody(reach(1, ve), [body[1]]));
  } else
    for (const vs of s.variants)
      for (const ve of e.variants) pieces.push(...cutBand(band, [...vs, ...ve], body));
  pieces.push(...s.extras.map((p) => [...p]), ...e.extras.map((p) => [...p]));
  pieces = pieces.filter(big);
  for (const g of gaps) pieces = pieces.flatMap((p) => g.keep.flatMap((hs) => clipAll(p, hs))).filter(big);
  for (const g of gaps) pieces.push(...(g.extras ?? []).map((p) => [...p]).filter(big));
  return mergePieces(pieces);
}

/** Výsledky uzlů, ze kterých stěna čerpá (identita = klíč mezipaměti stěny). */
function sources(model: Model, wall: Wall, absent: ReadonlySet<Id>) {
  const start = endResultWithout(model, wall.id, 'start', absent);
  const end = endResultWithout(model, wall.id, 'end', absent);
  const nodes: NodeResult[] = [start.node, end.node];
  for (const n of throughNodes(model, wall.id))
    if (n.kind !== 'tee' || !absent.has(n.arm.wallId)) nodes.push(teeNode(model, n));
  for (const c of crossings(model, wall.id))
    if (!absent.has(crossOther(c, wall.id))) nodes.push(crossNode(model, c));
  return { start: start.end, end: end.end, nodes: [...new Set(nodes)] };
}

function build(
  model: Model,
  wall: Wall,
  src: ReturnType<typeof sources>,
  openings: readonly Opening[],
  level?: number,
): WallJunction {
  const section = wallSection(model, wall);
  const endSection = wall.taper && !isArc(wall.path) ? wallSection(model, wall, undefined, 1) : undefined;
  const gaps = [
    ...src.nodes.flatMap((n) => n.gaps.get(wall.id) ?? []),
    ...openingGaps(model, wall, openings, level),
  ];
  const empty: LayerEnd = { variants: [[]], extend: 0, extras: [] };
  const geo = { path: wall.path, half: halves(wall.path), body: bodyCuts(wall.path) };
  const layers = section.layers.map((span, i) => {
    const s = src.start.layers[i] ?? empty;
    const e = src.end.layers[i] ?? empty;
    const to = endSection?.layers[i];
    const band = bandPolygon(
      wall.path,
      Math.min(span.from, span.to),
      Math.max(span.from, span.to),
      { start: s.extend, end: e.extend },
      to ? { lo: Math.min(to.from, to.to), hi: Math.max(to.from, to.to) } : undefined,
    );
    return layerPieces(
      band,
      { ...geo, rMin: innerRadius(wall.path, span) },
      s,
      e,
      gaps.filter((g) => g.layer === i),
    );
  });
  return {
    joins: { start: src.start.join, end: src.end.join },
    ends: { start: src.start, end: src.end },
    layers,
    outlines: mergePieces(layers.flat()),
  };
}

const cache = new Map<string, { deps: readonly unknown[]; result: WallJunction }>();

const NONE: ReadonlySet<Id> = new Set();

/**
 * Napojení jedné stěny (z mezipaměti, když se vstupy nezměnily). `cutPlane` = rovina řezu pohledu nad
 * podlažím: otvory, které ji protínají, stěnu přeruší (Z4). `absent` = stěny, které v dané výšce nejsou
 * (výškový pás nad korunou nižší stěny, wall/geometry-bands.ts).
 */
export function wallJunction(
  model: Model,
  wall: Wall,
  cutPlane = DEFAULT_CUT_HEIGHT,
  absent: ReadonlySet<Id> = NONE,
): WallJunction {
  if (wall.outline) return outlineJunction(model, wall, cutPlane, absent);
  const src = sources(model, wall, absent);
  const openings = cuttingOpenings(model, wall, cutPlane);
  // Stěny z obrysu s vyšší prioritou vyříznou překryv (junction/outline.ts).
  const outs = outlineWallsNear(model, wall, absent);
  const deps: unknown[] = [
    wall,
    model.wallTypes[wall.typeId],
    model.materials,
    model.joinPriorities,
    src.start,
    src.end,
    ...src.nodes,
    ...outs,
    ...outs.map((o) => model.wallTypes[o.typeId]),
  ];
  if (openings.length) deps.push(model.storeys, model.windowTypes, ...openings);
  const key = `${wall.id}|${cutPlane}|${[...absent].sort().join(',')}${bandKey(wall)}${neighbourBands(model, wall)}`;
  const hit = cache.get(key);
  if (hit && hit.deps.length === deps.length && hit.deps.every((d, i) => d === deps[i])) return hit.result;
  if (cache.size > 20000) cache.clear();
  const level = (model.storeys[wall.storeyId]?.elevation ?? 0) + cutPlane;
  const built = build(model, wall, src, openings, level);
  const layers = outs.length ? cutByOutlines(model, wall, built.layers, outs) : null;
  const result = layers ? { ...built, layers, outlines: mergePieces(layers.flat()) } : built;
  cache.set(key, { deps, result });
  return result;
}

/** Stěna z obrysu: obrys minus sousední stěny podle priority (mezipaměť podle sousedů). */
function outlineJunction(model: Model, wall: Wall, cutPlane: number, absent: ReadonlySet<Id>): WallJunction {
  const near = allWalls(model).filter((w) => w.id !== wall.id && w.storeyId === wall.storeyId);
  const layersOf = (w: Wall) => wallJunction(model, w, cutPlane, absent).layers;
  const deps: unknown[] = [
    wall,
    model.wallTypes[wall.typeId],
    model.materials,
    model.joinPriorities,
    ...near,
    ...near.map((w) => model.wallTypes[w.typeId]),
  ];
  deps.push(...near.filter((w) => !w.outline && !absent.has(w.id)).map((w) => layersOf(w)));
  const key = `${wall.id}|${cutPlane}|${[...absent].sort().join(',')}${bandKey(wall, ...near)}`;
  const hit = cache.get(key);
  if (hit && hit.deps.length === deps.length && hit.deps.every((d, i) => d === deps[i])) return hit.result;
  const result = outlineShape(model, wall, absent, layersOf);
  cache.set(key, { deps, result });
  return result;
}

// Stěny pro Založit pod stěnami (návrh 3.2): nosné stěny podlaží bez základu, pod kterými nestojí jiná nosná
// stěna; příčky stojí na desce a dají se přidat ručně. Poloha stěny v domě slovem pro okno a info box.
import { insidePolygons } from '../covering/clip-line.ts';
import { difference, polygonsArea, type PlanePolygon } from '../covering/polygon.ts';
import { cross, pathLength, pointAt, sub, tangentAt, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { allWalls, wallSection } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { wallProperties } from '../wall-props/resolve.ts';
import { bearingSpan, footingUnder } from './resolve.ts';

export type WallPlace = 'severní' | 'jižní' | 'východní' | 'západní' | 'střední';

export interface FootingCandidate {
  readonly wallId: Id;
  readonly typeName: string;
  readonly place: WallPlace;
  /** Celková tloušťka stěny (mm). */
  readonly thickness: number;
  readonly length: number;
}

export interface FootingCandidates {
  readonly storeyId: Id;
  /** Nosné stěny bez základu – Založit pod stěnami je vezme samo. */
  readonly bearing: readonly FootingCandidate[];
  /** Příčky a stěny stojící na jiné stěně: stojí na desce, základ dostanou jen na výslovné přání. */
  readonly others: readonly FootingCandidate[];
}

const isMain = (w: Wall) => w.variant.kind === 'main' && w.status !== 'demolished';
export const isBearingWall = (m: Model, w: Wall): boolean => wallProperties(m, w).loadBearing;

/** Obrys nosné vrstvy stěny v půdorysu (přímky mezi konci, stačí na dotaz „stojí nad ní?“). */
function coreRing(m: Model, w: Wall): Vec2[] {
  const { inner, outer } = bearingSpan(m, w);
  const at = (t: number, by: number): Vec2 => {
    const p = pointAt(w.path, t);
    const d = tangentAt(w.path, t < 0.5 ? 'start' : 'end');
    return { x: p.x - d.y * by, y: p.y + d.x * by };
  };
  return [at(0, inner), at(1, inner), at(1, outer), at(0, outer)];
}

/** Leží nosná vrstva přímé stěny v půdorysu celá na těchto plochách (základech)? */
export function coreCovered(m: Model, w: Wall, shapes: readonly PlanePolygon[]): boolean {
  if (w.path.kind !== 'line') return false;
  const cuts = shapes.filter((p) => !p.holes.length).map((p) => p.outer);
  return polygonsArea(difference([{ outer: coreRing(m, w), holes: [] }], cuts)) < 100;
}

/** Stojí stěna na jiné nosné stěně pod sebou? */
function standsOnWall(m: Model, w: Wall, bearing: readonly Wall[]): boolean {
  const bottom = wallHeight(m, w).bottom;
  const mid = (r: Vec2[]): Vec2 => ({
    x: r.reduce((s, p) => s + p.x, 0) / r.length,
    y: r.reduce((s, p) => s + p.y, 0) / r.length,
  });
  const at = mid(coreRing(m, w));
  return bearing.some(
    (b) =>
      b.id !== w.id &&
      wallHeight(m, b).bottom < bottom - 100 &&
      insidePolygons(at, [{ outer: coreRing(m, b), holes: [] }]),
  );
}

/** Nejnižší podlaží, na kterém stojí nosné stěny. */
export function lowestBearingStorey(m: Model): Id | null {
  const ids = new Set(
    allWalls(m)
      .filter((w) => isMain(w) && isBearingWall(m, w))
      .map((w) => w.storeyId),
  );
  const list = Object.values(m.storeys).filter((s) => ids.has(s.id));
  return list.sort((a, b) => a.elevation - b.elevation)[0]?.id ?? null;
}

/** Protíná polopřímka z `p` ve směru `d` stěnu (její osu)? */
function hits(p: Vec2, d: Vec2, w: Wall): boolean {
  const e = sub(w.path.end, w.path.start);
  const v = sub(w.path.start, p);
  const den = cross(d, e);
  if (Math.abs(den) < 1e-9) return false;
  const t = cross(v, e) / den;
  const s = cross(v, d) / den;
  return t > 0 && s >= -0.001 && s <= 1.001;
}

/** Poloha stěny v domě: obvodová podle světové strany (sever = nahoru), uvnitř „střední“. */
export function wallPlace(m: Model, w: Wall): WallPlace {
  const mid = pointAt(w.path, 0.5);
  const t = tangentAt(w.path, 'start');
  const { inner, outer } = bearingSpan(m, w);
  const side = outer >= inner ? 1 : -1;
  const out: Vec2 = { x: -t.y * side, y: t.x * side };
  const rest = allWalls(m).filter(
    (x) => x.id !== w.id && x.storeyId === w.storeyId && isMain(x) && isBearingWall(m, x),
  );
  const free = (d: Vec2) => !rest.some((x) => hits(mid, d, x));
  const back = { x: -out.x, y: -out.y };
  const dir = free(out) ? out : free(back) ? back : null;
  if (!dir) return 'střední';
  if (Math.abs(dir.x) > Math.abs(dir.y)) return dir.x > 0 ? 'východní' : 'západní';
  return dir.y > 0 ? 'severní' : 'jižní';
}

export function footingCandidate(m: Model, w: Wall): FootingCandidate {
  return {
    wallId: w.id,
    typeName: m.wallTypes[w.typeId]?.name ?? '',
    place: wallPlace(m, w),
    thickness: Math.round(wallSection(m, w).layers.reduce((s, l) => s + Math.abs(l.to - l.from), 0)),
    length: Math.round(pathLength(w.path)),
  };
}

function build(m: Model, storeyId?: Id): FootingCandidates | null {
  const at = storeyId ?? lowestBearingStorey(m);
  if (!at) return null;
  const bearing = allWalls(m).filter((w) => isMain(w) && isBearingWall(m, w));
  // Čelo a bočnice vikýře stojí na střeše, základ nedostanou.
  const inDormer = (w: Wall) => !!w.generator && !!m.dormers?.[w.generator.generatorId];
  const open = allWalls(m).filter(
    (w) => w.storeyId === at && isMain(w) && !inDormer(w) && !footingUnder(m, w.id),
  );
  const own = open.filter((w) => isBearingWall(m, w) && !standsOnWall(m, w, bearing));
  const rest = open.filter((w) => !own.includes(w));
  const order: readonly WallPlace[] = ['východní', 'jižní', 'západní', 'severní', 'střední'];
  const rows = (list: readonly Wall[]) =>
    list.map((w) => footingCandidate(m, w)).sort((a, b) => order.indexOf(a.place) - order.indexOf(b.place));
  return { storeyId: at, bearing: rows(own), others: rows(rest) };
}

/**
 * Stěny podlaží bez základu; bez zadaného podlaží nejnižší s nosnými stěnami. Drží se podle modelu – otevřené
 * okno se ptá při každém pohybu myši.
 */
export const footingCandidates: (m: Model, storeyId?: Id) => FootingCandidates | null = modelMemo(
  (storeyId?: Id) => storeyId ?? '',
  build,
);

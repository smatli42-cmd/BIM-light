// Stěna připojená ke střeše končí i pod trámy, které na ní leží (hlášení uživatele 2026-11-28: „pozednice
// je ve stěně“). Archicad „oříznout k prvku“, tesařská praxe: pozednice leží na koruně zdi, obvodová zeď
// končí pod ní, štítová jde pod střechu mezi krokve. Zarážka = vodorovný trám, jehož půdorys zasahuje do
// stěny a spodní líc je nad spodkem stěny a pod vrškem, který by stěna jinak měla (střecha / výška stěny).
// Trám podél přímé stěny (odchylka do 15°, pozednice) zastaví stěnu v celé tloušťce po své délce – koruna
// zdi je pod pozednicí rovná; trám napříč stěnou (kleština nad příčkou) jen v šířce trámu.
import { beamSection, beamSolid, hull2 } from '../beam/geometry.ts';
import { allBeams } from '../beam/queries.ts';
import type { Beam } from '../beam/types.ts';
import { clipRect, planePolygon, polygonsArea } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { zAt, type RoofFace } from './underside.ts';

/** Půdorys trámu, pod kterým má stěna vršek ve výšce `z` (spodní líc trámu, mm nad ±0). */
export interface TopStop {
  readonly polygon: readonly Vec2[];
  readonly z: number;
}

const MIN_AREA = 100;

/** Směr a tloušťka přímé stěny (oblouk: null – zarážka jen v šířce trámu). */
export interface WallLine {
  readonly dir: Vec2;
  readonly thickness: number;
}

const PARALLEL = Math.sin((15 * Math.PI) / 180);

/** Pás podél osy trámu přes celou tloušťku stěny (jen trám rovnoběžný se stěnou), jinak null. */
function alongWall(a: Vec2, b: Vec2, line: WallLine | null, width: number): Vec2[] | null {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (!line || len < 1) return null;
  const d = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
  if (Math.abs(d.x * line.dir.y - d.y * line.dir.x) > PARALLEL) return null;
  const h = 2 * line.thickness + width;
  const n = { x: -d.y * h, y: d.x * h };
  return [
    { x: a.x - n.x, y: a.y - n.y },
    { x: b.x - n.x, y: b.y - n.y },
    { x: b.x + n.x, y: b.y + n.y },
    { x: a.x + n.x, y: a.y + n.y },
  ];
}

/** Vodorovný trám → půdorys a spodní líc; šikmý nebo svislý (krokev, sloupek) → null. */
function flatBeam(model: Model, b: Beam): (TopStop & { axis: [Vec2, Vec2]; width: number }) | null {
  const s = beamSolid(model, b);
  if (Math.abs(s.axis.a.z - s.axis.b.z) > 1) return null;
  const pts = s.faces.flat();
  const polygon = hull2(pts);
  const width = beamSection(model, b).width;
  const z = Math.min(...pts.map((p) => p.z));
  return polygon.length >= 3 ? { polygon, z, axis: [s.axis.a, s.axis.b], width } : null;
}

const centroid = (pts: readonly Vec2[]): Vec2 => ({
  x: pts.reduce((s, p) => s + p.x, 0) / pts.length,
  y: pts.reduce((s, p) => s + p.y, 0) / pts.length,
});

/** Vršek, který by stěna měla v bodě bez trámu: spodní líc střechy + odsazení, mimo střechu `flatTop`. */
function topAt(faces: readonly RoofFace[], q: Vec2, offset: number, flatTop: number): number {
  const f = faces.find((x) => pointInPolygon(q, x.polygon));
  return f ? zAt(f, q) + offset : flatTop;
}

/** Zarážky vršku stěny o trámy, které na ní leží (jen stejné podlaží budovy a hlavní model). */
export function beamStops(
  model: Model,
  footprint: readonly Vec2[],
  line: WallLine | null,
  faces: readonly RoofFace[],
  range: { bottom: number; flatTop: number; offset: number },
): TopStop[] {
  const wall = planePolygon(footprint);
  const out: TopStop[] = [];
  for (const b of allBeams(model)) {
    if (b.variant.kind !== 'main') continue;
    const stop = flatBeam(model, b);
    if (!stop || stop.z <= range.bottom + 1) continue;
    const overlap = clipRect(wall, stop.polygon);
    if (polygonsArea(overlap) < MIN_AREA) continue;
    const c = centroid(overlap[0]?.outer ?? stop.polygon);
    if (stop.z >= topAt(faces, c, range.offset, range.flatTop) - 1) continue;
    const band = alongWall(stop.axis[0], stop.axis[1], line, stop.width);
    out.push({ polygon: band ?? stop.polygon, z: stop.z });
  }
  return out;
}

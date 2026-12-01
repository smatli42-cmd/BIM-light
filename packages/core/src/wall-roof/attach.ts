// Vazba vršku stěny na střechu (střechy S3; Revit „Připojit vršek“ ke střeše, Archicad „oříznout ke
// střeše“): uložený vztah `wall.roofAttach`, tvar vršku se vždy počítá ze spodního líce střechy. Posun nebo
// změna sklonu střechy stěnu přepočítá; smazání střechy vazbu zruší (vršek se vrátí na výšku stěny).
import { dist, pointAt, tessellate, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { resolveHeight } from '../model/height.ts';
import type { Model } from '../model/types.ts';
import { putElements } from '../model/update.ts';
import { allRoofs } from '../roof/queries.ts';
import type { Roof } from '../roof/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { allWalls, wallSection } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { wallTop } from '../wall-height/base-slab.ts';
import { beamStops, type TopStop } from './beam-stops.ts';
import { onBase, prismTopRange, roofPrisms, type Prism } from './prisms.ts';
import { roofTopsideOf, roofUnderside, roofUndersideOf, zAt, type RoofFace } from './underside.ts';
import { wallLine } from '../wall/taper.ts';
import { outlinePolygon } from '../wall/outline.ts';

/** Plochy spodního líce střechy, ke které je stěna připojená (bez vazby null). */
export function wallRoofFaces(model: Model, wall: Wall): RoofFace[] | null {
  return wall.roofAttach ? roofUndersideOf(model, wall.roofAttach.roofId) : null;
}

/** Půdorys stěny bez napojení v rozích (líce referenční a protilehlé strany). */
export function wallFootprint(model: Model, wall: Wall): Vec2[] {
  if (wall.outline) return outlinePolygon(wall);
  // Lichoběžníková stěna: šikmý líc (STAV-steny-tvar).
  const a = tessellate(wallLine(model, wall, (s) => s.faces.ref));
  const b = tessellate(wallLine(model, wall, (s) => s.faces.opp)).reverse();
  return [...a, ...b];
}

const topCache = new WeakMap<Model, Map<Id, { min: number; max: number } | null>>();

/** Hranoly stěny připojené ke střeše vrškem (`roofAttach`) a / nebo spodkem (`roofBase`). */
function attachedPrisms(
  model: Model,
  wall: Wall,
  polygons: readonly (readonly Vec2[])[],
  bottom: number,
  flatTop: number,
): Prism[] {
  const faces = wallRoofFaces(model, wall) ?? [];
  const offset = wall.roofAttach?.offset ?? 0;
  // Stěny vikýře nekončí pod trámy hlavního krovu (pozednice pod čelem v líci fasády se přeruší výměnou).
  const dormer = !!wall.generator && !!model.dormers?.[wall.generator.generatorId];
  const stops = wall.roofAttach && !dormer ? wallStops(model, wall, faces, offset) : [];
  const prisms = roofPrisms(faces, polygons, bottom, flatTop, offset, stops);
  if (!wall.roofBase) return prisms;
  return onBase(prisms, roofTopsideOf(model, wall.roofBase.roofId), wall.roofBase.offset);
}

/** Nejnižší a nejvyšší bod vršku připojené stěny (mm nad ±0), bez vazby null. */
export function wallRoofTopRange(
  model: Model,
  wall: Wall,
  bottom: number,
  flatTop: number,
): { min: number; max: number } | null {
  if (!wall.roofAttach && !wall.roofBase) return null;
  let byWall = topCache.get(model);
  if (!byWall) topCache.set(model, (byWall = new Map()));
  const key = `${wall.id}/${bottom}/${flatTop}`;
  if (!byWall.has(key))
    byWall.set(
      key,
      prismTopRange(attachedPrisms(model, wall, [wallFootprint(model, wall)], bottom, flatTop)),
    );
  return byWall.get(key) ?? null;
}

/** Hranoly vrstvy (nebo celé stěny) připojené stěny; bez vazby null. */
export function wallLayerPrisms(
  model: Model,
  wall: Wall,
  polygons: readonly (readonly Vec2[])[],
  bottom: number,
  flatTop: number,
): Prism[] | null {
  if (!wall.roofAttach && !wall.roofBase) return null;
  return attachedPrisms(model, wall, polygons, bottom, flatTop);
}

const stopCache = new WeakMap<Model, Map<string, TopStop[]>>();

/** Trámy, které leží na připojené stěně (pozednice) – vršek stěny pod nimi končí (beam-stops.ts). */
function wallStops(model: Model, wall: Wall, faces: readonly RoofFace[], offset: number): TopStop[] {
  let byWall = stopCache.get(model);
  if (!byWall) stopCache.set(model, (byWall = new Map()));
  // Zarážky se hledají pro celou stěnu (spodek a vršek bez prodloužení vrstev a bez pásů 3D), ať mají
  // všechny vrstvy, pásy i výstupy stejné trámy.
  let stops = byWall.get(wall.id);
  if (!stops) {
    const range = { bottom: resolveHeight(model, wall.height).bottom, flatTop: wallTop(model, wall), offset };
    const p = wall.path;
    const len = dist(p.start, p.end);
    const line =
      p.kind === 'line' && len > 1
        ? {
            dir: { x: (p.end.x - p.start.x) / len, y: (p.end.y - p.start.y) / len },
            thickness: wallSection(model, wall).thickness,
          }
        : null;
    stops = beamStops(model, wallFootprint(model, wall), line, faces, range);
    byWall.set(wall.id, stops);
  }
  return stops;
}

const SAMPLES = [0.5, 0.25, 0.75, 0.05, 0.95];

/**
 * Střecha nad stěnou: spodní líc nad některým bodem osy stěny leží nad spodkem stěny; z více střech ta,
 * která kryje nejvíc bodů osy (pak nejnižší). Jen stejná budova a varianta hlavního modelu.
 */
export function roofAboveWall(model: Model, wall: Wall): Roof | null {
  const bottom = resolveHeight(model, wall.height).bottom;
  const pts = SAMPLES.map((t) => pointAt(wall.path, t));
  const building = model.storeys[wall.storeyId]?.buildingId;
  let best: { roof: Roof; hits: number; z: number } | null = null;
  for (const roof of allRoofs(model)) {
    if (model.storeys[roof.storeyId]?.buildingId !== building) continue;
    const faces = roofUnderside(model, roof);
    const zs = pts.flatMap((p) => {
      const f = faces.find((x) => pointInPolygon(p, x.polygon));
      return f && zAt(f, p) > bottom + 1 ? [zAt(f, p)] : [];
    });
    if (!zs.length) continue;
    const z = Math.min(...zs);
    if (!best || zs.length > best.hits || (zs.length === best.hits && z < best.z))
      best = { roof, hits: zs.length, z };
  }
  return best?.roof ?? null;
}

/**
 * Stěny pod střechou (tlačítko v info boxu střechy): střecha je nad nimi (roofAboveWall) a spodek je
 * aspoň v úrovni podlaží střechy – stěny nižších podlaží se ke střeše nepřipojují (skončí na stropě).
 */
export function wallsUnderRoof(model: Model, roof: Roof): Wall[] {
  const level = model.storeys[roof.storeyId]?.elevation ?? 0;
  return allWalls(model).filter(
    (w) =>
      w.variant.kind === 'main' &&
      resolveHeight(model, w.height).bottom >= level - 1 &&
      roofAboveWall(model, w)?.id === roof.id,
  );
}

/** Stěny připojené k některé ze střech (vrškem nebo spodkem). */
export const wallsAttachedToRoofs = (model: Model, roofIds: ReadonlySet<Id>): Wall[] =>
  allWalls(model).filter(
    (w) =>
      (!!w.roofAttach && roofIds.has(w.roofAttach.roofId)) ||
      (!!w.roofBase && roofIds.has(w.roofBase.roofId)),
  );

/** Zruší vazbu stěn na mazané střechy (vršek se vrátí na výšku stěny, spodek na rovný – jako Revit). */
export function detachWallsFromRoofs(model: Model, roofIds: ReadonlySet<Id>): Model {
  const walls = wallsAttachedToRoofs(model, roofIds).map((w) => {
    const top = w.roofAttach && roofIds.has(w.roofAttach.roofId) ? withoutRoof(w) : w;
    if (!top.roofBase || !roofIds.has(top.roofBase.roofId)) return top;
    const { roofBase: _b, ...rest } = top;
    return rest;
  });
  return walls.length ? putElements(model, walls) : model;
}

/** Stěna bez vazby vršku na střechu. */
export function withoutRoof(w: Wall): Wall {
  const { roofAttach: _drop, ...rest } = w;
  return rest;
}

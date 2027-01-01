// Vazba vršku stěny na střechu (střechy S3; Revit „Připojit vršek“ ke střeše, Archicad „oříznout ke
// střeše“): uložený vztah `wall.roofAttach`, tvar vršku se vždy počítá ze spodního líce střechy. Posun nebo
// změna sklonu střechy stěnu přepočítá; smazání střechy vazbu zruší (vršek se vrátí na výšku stěny).
import { boxGaps } from '../beam-box/underside.ts';
import { dist, pointAt, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { joinedWalls } from '../junction/joined.ts';
import { resolveHeight } from '../model/height.ts';
import type { Model } from '../model/types.ts';
import { putElements } from '../model/update.ts';
import { cheekOffset } from '../roof/cheek-strips.ts';
import { allRoofs, stayingFirst } from '../roof/queries.ts';
import type { Roof } from '../roof/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { builtModel } from '../wall/built-model.ts';
import { canJoinStatus } from '../wall/auto-connect.ts';
import { allWalls, wallSection } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { wallTop } from '../wall-height/base-slab.ts';
import { beamStops, type TopStop } from './beam-stops.ts';
import { isAlong } from './flat-beam.ts';
import type { WallGap } from './stop-columns.ts';
import { fillPrisms, platePrisms } from './plate-prisms.ts';
import { onCornerFeet } from './corner-foot.ts';
import { plateZone, type PlateZone } from './plate-zone.ts';
import { onBase, prismTopRange, type Prism } from './prisms.ts';
import { roofTopsideOf, roofUnderside, steepOf, zAt, type RoofFace } from './underside.ts';
import { aboveCeilings } from './cheek-base.ts';
import { wallRoofFaces } from './faces.ts';
import { wallFootprint } from './footprint.ts';

export { wallFootprint } from './footprint.ts';
export { wallRoofFaces } from './faces.ts';

// Mezipaměti drží výsledky podle stavby (built-model.ts, fronta 20-1): kóta ani nábytek ořez stěny nemění.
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
  const gaps = [...wallStops(model, wall, faces, offset), ...wallBoxGaps(model, wall, faces)];
  const levels = { bottom, flatTop, offset };
  const zone = plateZone(model, wall);
  const beside = zone?.caps.length ? besidePlates(model, wall, faces, zone) : gaps;
  const prisms = platePrisms(faces, polygons, levels, gaps, zone, gableZones(model, wall), beside);
  if (!wall.roofBase) return prisms;
  const { roofBase } = wall;
  const own = onBase(prisms, roofTopsideOf(model, roofBase.roofId), (f) =>
    cheekOffset(model, roofBase, steepOf(f)),
  );
  return aboveCeilings(model, wall, onCornerFeet(model, wall, own));
}

/** Nejnižší a nejvyšší bod vršku připojené stěny (mm nad ±0), bez vazby null. */
export function wallRoofTopRange(
  given: Model,
  wall: Wall,
  bottom: number,
  flatTop: number,
): { min: number; max: number } | null {
  if (!wall.roofAttach && !wall.roofBase) return null;
  const model = builtModel(given);
  let byWall = topCache.get(model);
  if (!byWall) topCache.set(model, (byWall = new Map()));
  const key = `${wall.id}/${bottom}/${flatTop}`;
  if (!byWall.has(key))
    byWall.set(
      key,
      // Místo kolem pozednice patří zdi, i když je bez výplně: napojená příčka jím neprojde ven.
      prismTopRange([
        ...attachedPrisms(model, wall, [wallFootprint(model, wall)], bottom, flatTop),
        ...aroundPlate(model, wall, [wallFootprint(model, wall)], bottom, flatTop),
      ]),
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

/**
 * Výplň kolem pozednice od koruny nosné vrstvy po krokve (plate-zone.ts) uvnitř `polygons`; `bottom` = odkud ji
 * volající chce (výškový pás). Zeď bez pozednice nebo s volbou „bez výplně“ ji nemá.
 */
export const plateFillPrisms = (...args: Parameters<typeof aroundPlate>): Prism[] =>
  args[1].plateDetail?.fill === false ? [] : aroundPlate(...args);

/** Místo mezi korunou nosné vrstvy a krokvemi kolem pozednice, ať je vyplněné nebo ne. */
function aroundPlate(
  model: Model,
  wall: Wall,
  polygons: readonly (readonly Vec2[])[],
  bottom: number,
  flatTop: number,
): Prism[] {
  const zone = plateZone(model, wall);
  if (!zone) return [];
  const faces = wallRoofFaces(model, wall) ?? [];
  const offset = wall.roofAttach?.offset ?? 0;
  return fillPrisms(
    faces,
    polygons,
    { bottom, flatTop, offset },
    besidePlates(model, wall, faces, zone),
    zone,
  );
}

/** Výřezy ze zdi, kde pozednice zabírá jen svůj průřez a nad ní zeď pokračuje. */
function besidePlates(model: Model, wall: Wall, faces: readonly RoofFace[], zone: PlateZone): WallGap[] {
  const plates = new Set(zone.plates.map((p) => p.id));
  const stops = wallStops(model, wall, faces, wall.roofAttach?.offset ?? 0);
  return [
    ...zone.plates.map((p) => ({ polygon: p.polygon, z: p.z, over: p.top })),
    ...stops.filter((s) => s.corner || !plates.has(s.beamId)),
    ...wallBoxGaps(model, wall, faces),
  ];
}

/** Celé těleso zdi: vrstvy a výplň kolem pozednice (líc v místnosti, pohled, objem, IFC); bez vazby null. */
export function wallBodyPrisms(
  model: Model,
  wall: Wall,
  polygons: readonly (readonly Vec2[])[],
  bottom: number,
  flatTop: number,
): Prism[] | null {
  const own = wallLayerPrisms(model, wall, polygons, bottom, flatTop);
  return own && [...own, ...plateFillPrisms(model, wall, polygons, bottom, flatTop)];
}

/** Pruhy izolace okapových zdí napojených v rohu: štít v nich dojde stejně vysoko jako ony. */
function gableZones(model: Model, wall: Wall): NonNullable<PlateZone['outer']>[] {
  if (!wall.roofAttach || wall.path.kind !== 'line') return [];
  const { start, end } = wall.path;
  const l = dist(start, end) || 1;
  const dir = { x: (end.x - start.x) / l, y: (end.y - start.y) / l };
  return joinedWalls(model, wall).flatMap((id) => {
    const eave = model.elements[id] as Wall;
    // Zeď, která pokračuje rovně dál, má vlastní nastavení i pruh.
    if (isAlong(eave.path.start, eave.path.end, { dir, thickness: 0 })) return [];
    return plateZone(model, eave)?.outer ?? [];
  });
}

const boxCache = new WeakMap<readonly RoofFace[], WallGap[]>();

/** Otvory pro kaslíky ve stěně pod střechou (líce střechy jsou pro stavbu stejné, pamatují se s nimi). */
function wallBoxGaps(model: Model, wall: Wall, faces: readonly RoofFace[]): WallGap[] {
  if (!wall.roofAttach || !faces.length) return [];
  let gaps = boxCache.get(faces);
  if (!gaps) boxCache.set(faces, (gaps = boxGaps(builtModel(model), wall.roofAttach.roofId, faces)));
  return gaps;
}

const stopCache = new WeakMap<Model, Map<string, TopStop[]>>();

/** Trámy, které leží na připojené stěně (pozednice) – vršek stěny pod nimi končí (beam-stops.ts). */
function wallStops(given: Model, wall: Wall, faces: readonly RoofFace[], offset: number): TopStop[] {
  // Stěny vikýře nekončí pod trámy hlavního krovu (pozednice pod čelem v líci fasády se přeruší výměnou).
  const dormer = !!wall.generator && !!given.dormers?.[wall.generator.generatorId];
  if (!wall.roofAttach || dormer) return [];
  const model = builtModel(given);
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

/**
 * Koruna stěny v rohu se stěnou `gableId` (mm nad ±0), když tam o ni končí pozednice; jinak null = vršek
 * stěny. Nad ní v rohu pokračuje štít, i když stěna vedle pozednice sahá výš (napojení po výškách).
 */
export function crownAtGable(model: Model, wall: Wall, gableId: Id): number | null {
  if (!wall.roofAttach) return null;
  const stops = wallStops(model, wall, wallRoofFaces(model, wall) ?? [], wall.roofAttach.offset);
  const zs = stops.filter((s) => s.gables.includes(gableId)).map((s) => s.z);
  return zs.length ? Math.min(...zs) : null;
}

const SAMPLES = [0.5, 0.25, 0.75, 0.05, 0.95];

/**
 * Střecha nad stěnou: spodní líc nad některým bodem osy stěny leží nad spodkem stěny; z více střech ta,
 * která kryje nejvíc bodů osy (pak nejnižší). Jen stejná budova a varianta hlavního modelu. Bouraná střecha jen
 * tam, kde jiná není; nová stěna se s bouranou (a bouraná s novou) nepotká.
 */
export function roofAboveWall(model: Model, wall: Wall): Roof | null {
  const bottom = resolveHeight(model, wall.height).bottom;
  const pts = SAMPLES.map((t) => pointAt(wall.path, t));
  const building = model.storeys[wall.storeyId]?.buildingId;
  let best: { roof: Roof; hits: number; z: number } | null = null;
  for (const roof of stayingFirst(allRoofs(model))) {
    if (best && roof.status === 'demolished' && best.roof.status !== 'demolished') break;
    if (!canJoinStatus(roof.status, wall.status)) continue;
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

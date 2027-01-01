// Světlá výška místnosti (návrh podhledů P2): místnost se rozdělí na části podle podhledu nad nimi, zbytek jde ke
// konstrukci. Z částí se počítá nejmenší výška, objem, započítaná plocha pod šikminou i povrchy stěn a stropu.
// Pod kaslíkem na trám je část s výškou jeho dna (navrh-rovny-podhled.md, příklad 7); plocha místnosti se nemění.
import { boxOutlines } from '../beam-box/outline.ts';
import { hasBoxes } from '../beam-box/plain.ts';
import { solvedBoxes } from '../beam-box/solve.ts';
import {
  difference,
  intersectPolys,
  planePolygon,
  polygonsArea,
  type PlanePolygon,
} from '../covering/polygon.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import { facesOver, lowParts, openAt } from './above.ts';
import { minus } from './minus.ts';
import { slabParts, type SlabPart } from './slab-parts.ts';
import {
  allCeilings,
  roomFloorLevel,
  roomPolys,
  roomStructureLevel,
  roomTopLevel,
  sharesSpace,
  solvedCeiling,
  type CeilingSolved,
} from './solve.ts';
import { isDefaultTop } from './structure.ts';

export interface RoomZone {
  /** Podhled nad částí; null = holý strop. */
  readonly ceilingId: Id | null;
  /** Úroveň podhledu (`base` = základní); null = holý strop. */
  readonly levelId: Id | null;
  /** Stropní deska, která je v tomto místě níž než podhled. */
  readonly slabId?: Id;
  /** Část bez desky vedle části s deskou. */
  readonly open?: true;
  /** Kaslík na trám, pod kterým část je. */
  readonly boxId?: Id;
  /** Světlá výška nad čistou podlahou (mm). */
  readonly height: number;
  readonly polygons: readonly PlanePolygon[];
}

export interface RoomHeights {
  /** Výška ke konstrukci (mm). */
  readonly structure: number;
  /** Nejmenší a největší světlá výška (mm). */
  readonly clear: number;
  readonly highest: number;
  /** Části místnosti od nejnižší; bez podhledu jedna, u neuzavřené místnosti žádná. */
  readonly zones: readonly RoomZone[];
}

/** Zbytek menší než 100 cm² je nepřesnost výpočtu, ne kus holého stropu. */
const SLIVER = 1e4;

/** Část podhledu; kde je nad ním deska níž, podhled není a světlá výška jde k desce. */
function underSlabs(
  m: Model,
  s: CeilingSolved,
  polygons: readonly PlanePolygon[],
  bottom: number,
  height: number,
  of: { readonly ceilingId: Id; readonly id: Id },
): RoomZone[] {
  const slabs = facesOver(m, s.ceiling, s.plan, s.floor).filter((f) => f.kind === 'slab');
  const low = lowParts(slabs, polygons, bottom).filter((p) => polygonsArea(p.polygons) >= SLIVER);
  const free = low.length ? openAt(slabs, polygons, bottom) : polygons;
  return [
    ...low.map((p) => ({
      ceilingId: null,
      levelId: null,
      slabId: p.face.id,
      height: p.face.c - s.floor,
      polygons: p.polygons,
    })),
    ...(polygonsArea(free) >= SLIVER
      ? [{ ceilingId: of.ceilingId, levelId: of.id, height, polygons: free }]
      : []),
  ];
}

/** Přidá části; stejná deska nad víc úrovněmi je jedna část. */
function joinZones(zones: RoomZone[], more: readonly RoomZone[]): void {
  for (const z of more) {
    const i = z.slabId ? zones.findIndex((x) => x.slabId === z.slabId) : -1;
    const same = zones[i];
    if (same) zones[i] = { ...same, polygons: [...same.polygons, ...z.polygons] };
    else zones.push(z);
  }
}

/** Části pod kaslíky na trám; kde je podhled níž než dno, kaslík v místnosti vidět není. */
function underBoxes(
  m: Model,
  r: Room,
  floor: number,
  parts: readonly SlabPart[],
  polygons: readonly PlanePolygon[],
  ceilings: readonly { readonly bottom: number; readonly plan: readonly PlanePolygon[] }[],
): RoomZone[] {
  if (!hasBoxes(m)) return [];
  const structure = Math.max(...parts.map((p) => p.height));
  return solvedBoxes(m).flatMap((b): RoomZone[] => {
    const height = b.bottom - floor;
    if (b.box.variant.kind !== 'main' || !sharesSpace(b.box, r) || height <= 0 || height >= structure)
      return [];
    const lower = [
      ...ceilings.filter((l) => l.bottom < b.bottom - 0.5).flatMap((l) => l.plan),
      ...parts.filter((p) => p.height <= height).flatMap((p) => p.polygons),
    ];
    const all = intersectPolys(polygons, boxOutlines(b).flatMap(planePolygon));
    const own = lower.length ? minus(all, lower) : all;
    if (polygonsArea(own) < SLIVER) return [];
    return [{ ceilingId: null, levelId: null, boxId: b.box.id, height, polygons: own }];
  });
}

const outers = (zones: readonly RoomZone[]) => zones.flatMap((z) => z.polygons.map((p) => p.outer));

/** Holý strop v tom, co z místnosti nekryje podhled ani kaslík, po částech podle desek. */
const bare = (rest: readonly PlanePolygon[], parts: readonly SlabPart[]): RoomZone[] =>
  parts.flatMap((p) => {
    const polygons = parts.length > 1 ? intersectPolys(rest, p.polygons) : rest;
    if (!rest.length || (parts.length > 1 && polygonsArea(polygons) < SLIVER)) return [];
    return [{ ...p, ceilingId: null, levelId: null, polygons }];
  });

/** Výška hlavního stropu: strop složený z víc desek platí, i když žádná sama polovinu nekryje (pak ta nejvýš). */
const mainHeight = (parts: readonly SlabPart[], structure: number): number =>
  parts.find((p) => !p.slabId && !p.open)?.height ??
  (parts.some((p) => p.open) ? structure : Math.max(...parts.map((p) => p.height)));

function compute(m: Model, r: Room): RoomHeights {
  const floor = roomFloorLevel(m, r);
  const bareTop = roomStructureLevel(m, r);
  const own = allCeilings(m)
    .filter((c) => sharesSpace(c, r))
    .flatMap((c) => solvedCeiling(m, c.id) ?? [])
    .flatMap((s) => s.levels.map((l) => ({ ...l, ceilingId: s.ceiling.id, top: s.top - floor, s })))
    .filter((l) => l.plan.length)
    .sort((a, b) => a.bottom - b.bottom);
  const whole = roomPolys(m, r);
  const split =
    whole.length && isDefaultTop(r.top)
      ? slabParts(m, r, whole, { floor, structure: bareTop, top: roomTopLevel(m, r) })
      : null;
  const parts = split ?? [{ height: bareTop - floor, polygons: whole }];
  const structure = mainHeight(parts, bareTop - floor);
  const zones = underBoxes(m, r, floor, parts, whole, own);
  let rest: readonly PlanePolygon[] = zones.length ? difference(whole, outers(zones)) : whole;
  if (!whole.length) return { structure, clear: structure, highest: structure, zones: [] };
  for (const l of own) {
    const part = intersectPolys(rest, l.plan);
    if (polygonsArea(part) < SLIVER) continue;
    const left = difference(
      rest,
      part.map((p) => p.outer),
    );
    // Ostrov uvnitř části (díra v obrysu podhledu) zůstává holým stropem.
    const holes = part.flatMap((p) => p.holes.map((h) => ({ outer: h, holes: [] })));
    const inside = holes.length ? intersectPolys(rest, holes) : [];
    const next = [...left, ...inside].filter((p) => polygonsArea([p]) >= SLIVER);
    const height = Math.min(l.top, l.bottom - floor);
    joinZones(zones, underSlabs(m, l.s, next.length ? part : rest, l.bottom, height, l));
    rest = next;
    if (!rest.length) break;
  }
  joinZones(zones, bare(rest, parts));
  const heights = zones.map((z) => z.height);
  const used = new Set(zones.map((z) => z.ceilingId));
  const top = Math.max(structure, ...own.filter((l) => used.has(l.ceilingId)).map((l) => l.top));
  return { structure: top, clear: Math.min(...heights), highest: Math.max(...heights), zones };
}

const cache = new WeakMap<Model, WeakMap<Room, RoomHeights>>();

/** Výšky místnosti (jednou pro model a místnost; upravená kopie místnosti se počítá zvlášť). */
export function roomHeights(m: Model, r: Room): RoomHeights {
  const known = cache.get(m) ?? new WeakMap<Room, RoomHeights>();
  cache.set(m, known);
  const hit = known.get(r);
  if (hit) return hit;
  const h = compute(m, r);
  known.set(r, h);
  return h;
}

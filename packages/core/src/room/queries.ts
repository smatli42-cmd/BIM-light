// Dotazy nad místnostmi (bez změn dat): seznam, spočítaná geometrie s kontrolou „nadbytečná“
// (dvě místnosti téhož stavu a varianty ve stejném uzavřeném prostoru – platí první, Revit „Redundant Room“).
import { decimalText, roundDecimals } from '../geometry/round.ts';
import type { Id } from '../ids/index.ts';
import { modelMemo } from '../memo/model-memo.ts';
import { countWork } from '../memo/work-counts.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { roomGeometry, type RoomGeometry } from './geometry.ts';
import type { Room } from './types.ts';

export const allRooms = (model: Model): Room[] => Object.values(model.rooms);

const sameGroup = (a: Room, b: Room) =>
  a.storeyId === b.storeyId &&
  a.status === b.status &&
  (a.variant === b.variant || JSON.stringify(a.variant) === JSON.stringify(b.variant));

const covers = (g: RoomGeometry | undefined, r: Room) =>
  !!g &&
  g.outline.length > 0 &&
  pointInPolygon(r.seed, g.outline) &&
  !g.holes.some((h) => pointInPolygon(r.seed, h));

/** Geometrie místností jednou pro model a podlaží (fronta 26-2); sdílený výsledek, ven jde kopie seznamu. */
const roomSets = modelMemo((storeyId?: Id) => storeyId ?? '', computeRooms);

/**
 * Geometrie všech místností (případně jen podlaží) s označením nadbytečných. Místnost, kterou nejde spočítat
 * (nečíslo v datech poškozeného souboru), má stav `invalid` bez obrysu a ostatní nezruší (K6-3); `roomGeometry` u ní
 * chybu vyhodí.
 */
export const allRoomGeometry = (model: Model, storeyId?: Id): Map<Id, RoomGeometry> =>
  new Map(roomSets(model, storeyId));

const INVALID: RoomGeometry = {
  ...{ state: 'invalid', outline: [], holes: [], niches: [], area: 0, perimeter: 0, floorArea: 0 },
  ...{ height: 0, structureHeight: 0, volume: 0, attic: null },
};

function tryGeometry(model: Model, r: Room): RoomGeometry {
  try {
    return roomGeometry(model, r);
  } catch {
    return INVALID;
  }
}

/** Proč místnost nejde spočítat (stav `invalid`); null = spočítaná je. */
export function roomProblem(model: Model, r: Room): string | null {
  if (storedRoom(model, r)?.state !== 'invalid') return null;
  try {
    roomGeometry(model, r);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

function computeRooms(model: Model, storeyId?: Id): ReadonlyMap<Id, RoomGeometry> {
  countWork('roomSet');
  const rooms = allRooms(model).filter((r) => storeyId === undefined || r.storeyId === storeyId);
  const out = new Map<Id, RoomGeometry>();
  rooms.forEach((r, i) => {
    const g = tryGeometry(model, r);
    const twin = rooms
      .slice(0, i)
      .find((o) => sameGroup(o, r) && !r.manualOutline && covers(out.get(o.id), r));
    out.set(r.id, twin && g.state === 'ok' ? { ...g, state: 'redundant' } : g);
  });
  return out;
}

/** Spočítaná místnost modelu; upravená kopie (jiný objekt) platí jen podle id, jako dřív. */
const storedRoom = (model: Model, r: Room) => roomSets(model, r.storeyId).get(r.id);

/** Geometrie jedné místnosti včetně kontroly „nadbytečná“. */
export const roomInfo = (model: Model, r: Room): RoomGeometry =>
  storedRoom(model, r) ?? roomGeometry(model, r);

/** Plocha v m² zaokrouhlená podle ČSN 73 4301 (2 desetinná místa, volitelně 1). */
export const areaM2 = (mm2: number, decimals = 2): number => roundDecimals(mm2 / 1e6, decimals);

/** Plocha jako text „12,34 m²“ (české desetinné místo). */
export const areaText = (mm2: number, decimals = 2): string => `${decimalText(mm2 / 1e6, decimals)} m²`;

/** Další volné číslo místnosti: „1.01“ v 1.NP (úroveň ±0), „2.01“ ve 2.NP, „0.01“ v 1.PP. Pořadí podlaží se
 *  počítá v jeho budově (podlaží jiné budovy ho neposouvají). */
export function nextRoomNumber(model: Model, storeyId: Id): string {
  const prefix = storeyNumber(model, storeyId);
  const used = new Set(allRooms(model).map((r) => r.number));
  for (let i = 1; ; i++) {
    const n = `${prefix}.${String(i).padStart(2, '0')}`;
    if (!used.has(n)) return n;
  }
}

/** Číslo podlaží na začátku čísla místnosti: 1.NP = 1, 2.NP = 2, 1.PP = 0. */
export function storeyNumber(model: Model, storeyId: Id): string {
  const buildingId = model.storeys[storeyId]?.buildingId;
  const own = Object.values(model.storeys).filter((s) => s.buildingId === buildingId);
  const storeys = own.sort((a, b) => a.elevation - b.elevation);
  const ground = Math.max(
    0,
    storeys.findIndex((s) => s.elevation >= -1),
  );
  return String(storeys.findIndex((s) => s.id === storeyId) - ground + 1);
}

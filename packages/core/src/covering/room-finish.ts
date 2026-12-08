// Skladba × úprava povrchu (rozhodnutí uživatele 2026-12-08): podlaha místnosti je samostatná deska se
// skladbou podlahy (nášlapná vrstva s tloušťkou je její horní vrstva), úprava povrchu určí jen kladení
// (formát, spára, vazba, barva). Tady se hledá deska podlahy místnosti a nášlapná vrstva její skladby.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import type { Slab, SlabType } from '../slab/types.ts';
import type { WallLayer } from '../wall-type/types.ts';

/** Podlaha místnosti: deska se skladbou podlahy a její vrstvy (od spodu nahoru). */
export interface RoomFloor {
  readonly slab: Slab;
  readonly type: SlabType | undefined;
  readonly layers: readonly WallLayer[];
  /** Nášlapná vrstva = horní vrstva skladby s funkcí „povrch“; null = skladba ji nemá. */
  readonly top: WallLayer | null;
}

const isFloor = (e: Model['elements'][Id]): e is Slab =>
  e?.category === 'slab' && (e as Slab).slabFunction === 'floor';

/**
 * Deska podlahy místnosti: navázaná na místnost (vazba `room`), jinak deska podlahy stejného podlaží,
 * ve které leží bod místnosti (podlaha nakreslená ručně). undefined = místnost podlahu nemá.
 */
export function roomFloorSlab(m: Model, room: Room): Slab | undefined {
  const floors = Object.values(m.elements).filter(isFloor);
  const linked = floors.find((s) => s.link?.kind === 'room' && s.link.roomId === room.id);
  if (linked) return linked;
  return floors.find(
    (s) =>
      s.storeyId === room.storeyId &&
      s.variant.kind === room.variant.kind &&
      pointInPolygon(room.seed, s.outline) &&
      !(s.holes ?? []).some((h) => pointInPolygon(room.seed, h)),
  );
}

/** Podlaha místnosti se skladbou a nášlapnou vrstvou; undefined = místnost nemá desku podlahy. */
export function roomFloor(m: Model, room: Room): RoomFloor | undefined {
  const slab = roomFloorSlab(m, room);
  if (!slab) return undefined;
  const type = m.slabTypes[slab.typeId];
  const layers = (type && m.compositions[type.compositionId]?.layers) || [];
  const last = layers[layers.length - 1];
  return { slab, type, layers, top: last?.function === 'finish' ? last : null };
}

/** Text skladby podlahy: „P1 Podlaha anhydrit 150“. */
export function floorBuildupText(m: Model, f: RoomFloor | undefined): string {
  if (!f?.type) return '';
  return [f.type.mark, f.type.name].filter(Boolean).join(' ');
}

/** Text nášlapné vrstvy: „Dlažba keramická šedá 10 mm“, prázdné bez nášlapné vrstvy. */
export function floorTopText(m: Model, f: RoomFloor | undefined): string {
  if (!f?.top) return '';
  return `${m.materials[f.top.materialId]?.name ?? '?'} ${f.top.thickness} mm`;
}

// Kontrola skladba × úprava povrchu (rozhodnutí uživatele 2026-12-08): omítka nebo dlažba zadaná dvakrát.
// Je to upozornění, ne chyba – model se nemění. Omítka: úprava „štuková / dekorativní omítka“ na líci stěny,
// jejíž skladba už má na téže straně dokončovací vrstvu z omítky (jádrová omítka patří do skladby).
// Dlažba: podlaha místnosti nemá ve skladbě nášlapnou vrstvu, nebo se její materiál liší od úpravy.
import type { Id } from '../ids/index.ts';
import { FINISH_CATEGORY } from '../material/types.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import type { WallLayer } from '../wall-type/types.ts';
import type { Wall } from '../wall/types.ts';
import { surfacePoint } from './frame.ts';
import { COVERING_LIBRARY_ID } from './library.ts';
import { roomFloor } from './room-finish.ts';
import type { CoveringSurface } from './surface-types.ts';
import { roomSurfaces } from './surfaces.ts';
import type { CoveringType, FaceSide } from './types.ts';

export type FinishWarningCode = 'plaster-twice' | 'floor-no-slab' | 'floor-no-top' | 'floor-material';

export interface FinishWarning {
  readonly code: FinishWarningCode;
  readonly roomId: Id;
  readonly place: 'wall' | 'floor';
  readonly typeId: Id;
  readonly wallId?: Id;
  readonly side?: FaceSide;
  readonly message: string;
}

const SIDE_TEXT: Readonly<Record<string, string>> = { ref: 'líc', opp: 'protější líc' };
const FLOOR_KINDS: readonly CoveringType['kind'][] = ['floor-tiles', 'flooring'];

/** Výška plochy líce nad ±0,000 (od–do). */
function zoneHeights(s: CoveringSurface): { v0: number; v1: number } {
  const zs = s.polygons.flatMap((p) => p.outer).map((p) => surfacePoint(s.frame, p).z);
  return { v0: Math.min(...zs), v1: Math.max(...zs) };
}

/**
 * Krajní vrstva skladby na straně líce (vrstvy jdou od referenční strany) jen v pásech, které leží ve výšce
 * plochy `zone` – omítka hlavního pásu se netýká obkladu soklu (R1208-1).
 */
function outerLayers(m: Model, wall: Wall, side: FaceSide, zone: { v0: number; v1: number }): WallLayer[] {
  if (side !== 'ref' && side !== 'opp') return [];
  const h = wallHeight(m, wall);
  return h.bands.flatMap((b) => {
    if (h.bands.length > 1 && (b.top <= zone.v0 + 1 || b.bottom >= zone.v1 - 1)) return [];
    const l = side === 'ref' ? b.layers[0] : b.layers[b.layers.length - 1];
    return l ? [l.layer] : [];
  });
}

/**
 * Omítka = kategorie Omítky, nebo omítka mezi materiály úprav (fronta R1208-2): stará „Omítka“ z knihovny úprav
 * skončila v Povrchových úpravách a ve stěně zůstala. Pozná se podle původu, nebo podle typu úpravy z ní.
 */
function isPlaster(m: Model, materialId: Id): boolean {
  const mat = m.materials[materialId];
  if (mat?.category !== FINISH_CATEGORY) return mat?.category === 'Omítky';
  if (mat.source?.libraryId === COVERING_LIBRARY_ID && mat.source.itemId === 'mat-cov-plaster') return true;
  return Object.values(m.coveringTypes).some((t) => t.kind === 'plaster' && t.materialId === materialId);
}

const isPlasterLayer = (m: Model, l: WallLayer) => l.function === 'finish' && isPlaster(m, l.materialId);

function plasterWarnings(m: Model, room: Room): FinishWarning[] {
  const seen = new Set<string>();
  const out: FinishWarning[] = [];
  for (const s of roomSurfaces(m, room)) {
    const t = s.typeId ? m.coveringTypes[s.typeId] : undefined;
    if (s.place !== 'wall' || !s.wallId || !s.side || t?.kind !== 'plaster') continue;
    const key = `${s.wallId}:${s.side}:${t.id}`;
    const wall = m.elements[s.wallId] as Wall | undefined;
    if (seen.has(key) || !wall) continue;
    const layer = outerLayers(m, wall, s.side, zoneHeights(s)).find((l) => isPlasterLayer(m, l));
    if (!layer) continue;
    seen.add(key);
    const typeName = m.wallTypes[wall.typeId]?.name ?? '';
    out.push({
      code: 'plaster-twice',
      roomId: room.id,
      place: 'wall',
      typeId: t.id,
      wallId: wall.id,
      side: s.side,
      message:
        `Omítka zadaná dvakrát: stěna „${typeName}“ (${SIDE_TEXT[s.side] ?? s.side}) má ve skladbě ` +
        `${m.materials[layer.materialId]?.name ?? 'omítku'} a navíc úpravu „${t.name}“. Úprava omítka je jen ` +
        'štuková / dekorativní vrstva; jádrová omítka patří do skladby.',
    });
  }
  return out;
}

function floorWarning(m: Model, room: Room): FinishWarning | null {
  const t = room.coverings?.floor ? m.coveringTypes[room.coverings.floor] : undefined;
  if (!t || !FLOOR_KINDS.includes(t.kind)) return null;
  const base = { roomId: room.id, place: 'floor' as const, typeId: t.id };
  const f = roomFloor(m, room);
  if (!f)
    return {
      ...base,
      code: 'floor-no-slab',
      message: `Úprava „${t.name}“ nemá pod sebou desku podlahy: nášlapná vrstva (tloušťka) chybí.`,
    };
  if (!f.top)
    return {
      ...base,
      code: 'floor-no-top',
      message:
        `Skladba podlahy „${f.type?.name ?? ''}“ nemá nášlapnou vrstvu (horní vrstva s funkcí povrch); ` +
        `úprava „${t.name}“ určuje jen kladení, tloušťku dává skladba.`,
    };
  if (t.materialId && t.materialId !== f.top.materialId)
    return {
      ...base,
      code: 'floor-material',
      message:
        `Materiál úpravy „${t.name}“ (${m.materials[t.materialId]?.name ?? '?'}) se liší od nášlapné ` +
        `vrstvy skladby (${m.materials[f.top.materialId]?.name ?? '?'}).`,
    };
  return null;
}

/** Upozornění skladba × úprava povrchu pro jednu místnost. */
export function finishWarnings(m: Model, room: Room): FinishWarning[] {
  const floor = floorWarning(m, room);
  return [...plasterWarnings(m, room), ...(floor ? [floor] : [])];
}

/** Upozornění všech místností (volitelně jen podlaží). */
export const allFinishWarnings = (m: Model, storeyId?: Id): FinishWarning[] =>
  Object.values(m.rooms)
    .filter((r) => storeyId === undefined || r.storeyId === storeyId)
    .flatMap((r) => finishWarnings(m, r));

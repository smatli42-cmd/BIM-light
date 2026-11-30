// Karta prvku pro další druhy (připomínka uživatele 2026-11-30: „při najetí na všechny prvky okna, dveře,
// trámy se musí ukázat informační okno“): okno / dveře, trám, elektro prvek, otvor v desce a stav (fáze)
// u všech prvků. Stejná data vidí AI dotazem `element.info` (základy 6, 15).
import { beamLength, beamSection, beamSlope } from '../beam/geometry.ts';
import { profileLabel } from '../beam/profile.ts';
import { findBeam } from '../beam/queries.ts';
import { BEAM_ROLE_NAMES, type BeamRole } from '../beam/types.ts';
import { electroHeight, electroTypeOf } from '../electro/place.ts';
import type { Id } from '../ids/index.ts';
import type { Model, Status } from '../model/types.ts';
import { openingLevels } from '../opening/geometry.ts';
import type { Opening } from '../opening/types.ts';
import { polygonArea } from '../slab/geometry.ts';
import { layerForCategory } from '../view/effective.ts';
import { getWall } from '../wall/queries.ts';
import { frameSize, handOf, operationText } from '../window/describe.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;
const storeyName = (m: Model, id: Id) => m.storeys[id]?.name ?? '';

/** Okno nebo dveře (výplň otvoru, katalog okna-dveře): typ, otvor, parapet, rám, otevírání. */
export interface WindowInfo {
  readonly kind: 'window';
  readonly id: Id;
  readonly storeyName: string;
  readonly windowKind: 'window' | 'door';
  readonly mark: string;
  readonly typeName: string;
  /** Otvor ve zdi (mm). */
  readonly width: number;
  readonly height: number;
  readonly sill: number;
  /** Spodní hrana nad ±0,000 (mm). */
  readonly bottom: number;
  /** Výrobní rozměr rámu (mm). */
  readonly frameWidth: number;
  readonly frameHeight: number;
  readonly operation: string;
  /** L / P podle ČSN EN 12519, '' = nelze říct. */
  readonly hand: 'L' | 'P' | '';
  readonly hostTypeName: string;
  readonly layerName: string;
}

/** Trám / prvek krovu: role, typ, průřez, délka osy, sklon. */
export interface BeamInfo {
  readonly kind: 'beam';
  readonly id: Id;
  readonly storeyName: string;
  readonly role: BeamRole;
  readonly roleName: string;
  readonly mark: string;
  readonly typeName: string;
  readonly profile: string;
  readonly length: number;
  /** Sklon osy od vodorovné (°, celé). */
  readonly slope: number;
  readonly materialName: string;
  readonly layerName: string;
}

/** Elektro prvek (katalog elektro): typ, značka, výška osazení, skupina legendy. */
export interface ElectroInfo {
  readonly kind: 'electro';
  readonly id: Id;
  readonly storeyName: string;
  readonly mark: string;
  readonly typeName: string;
  readonly description: string;
  /** Výška nad podlahou (mm), null = bez výšky. */
  readonly height: number | null;
  readonly groupName: string;
  readonly layerName: string;
}

/** Otvor v desce: plocha (m²) a počet desek, které prochází. */
export interface SlabOpeningInfo {
  readonly kind: 'slabOpening';
  readonly id: Id;
  readonly storeyName: string;
  readonly area: number;
  readonly slabs: number;
  readonly layerName: string;
}

export type MoreInfo = WindowInfo | BeamInfo | ElectroInfo | SlabOpeningInfo;

/** Okno / dveře v otvoru `o`; otvor bez výplně nebo s neznámým typem = null. */
export function windowInfo(m: Model, o: Opening): WindowInfo | null {
  const t = o.fill ? m.windowTypes[o.fill.typeId] : undefined;
  if (!t || !o.fill) return null;
  const host = getWall(m, o.hostId);
  const frame = frameSize(t);
  return {
    kind: 'window',
    id: o.id,
    storeyName: storeyName(m, o.storeyId),
    windowKind: t.kind,
    mark: t.mark,
    typeName: t.name,
    width: o.width,
    height: o.height,
    sill: o.sill,
    bottom: r1(openingLevels(m, o, host).bottom),
    frameWidth: r1(frame.width),
    frameHeight: r1(frame.height),
    operation: operationText(t),
    hand: handOf(t, o.fill),
    hostTypeName: m.wallTypes[host.typeId]?.name ?? '',
    layerName:
      layerForCategory(m.display, t.kind)?.name ?? layerForCategory(m.display, 'opening')?.name ?? '',
  };
}

function beamInfo(m: Model, id: Id): BeamInfo | null {
  const b = findBeam(m, id);
  if (!b) return null;
  const sec = beamSection(m, b);
  const t = sec.type;
  return {
    kind: 'beam',
    id,
    storeyName: storeyName(m, b.storeyId),
    role: b.role,
    roleName: BEAM_ROLE_NAMES[b.role],
    mark: t?.mark ?? '',
    typeName: t?.name ?? '',
    profile: profileLabel(t?.profile, sec.width, sec.height),
    length: r1(beamLength(b)),
    slope: Math.round(beamSlope(b)),
    materialName: (t && m.materials[t.materialId]?.name) ?? '',
    layerName: layerForCategory(m.display, 'beam')?.name ?? '',
  };
}

function electroInfo(m: Model, id: Id): ElectroInfo | null {
  const el = m.electroElements[id];
  if (!el) return null;
  const t = electroTypeOf(m, el);
  return {
    kind: 'electro',
    id,
    storeyName: storeyName(m, el.storeyId),
    mark: el.mark,
    typeName: t?.name ?? '',
    description: t?.description ?? '',
    height: electroHeight(m, el),
    groupName: (t && m.electroGroups[t.groupId]?.name) ?? '',
    layerName: layerForCategory(m.display, 'electrical')?.name ?? '',
  };
}

function slabOpeningInfo(m: Model, id: Id): SlabOpeningInfo | null {
  const o = m.slabOpenings[id];
  if (!o) return null;
  return {
    kind: 'slabOpening',
    id,
    storeyName: storeyName(m, o.storeyId),
    area: Math.round(polygonArea(o.outline) / 1e4) / 100,
    slabs: o.hostIds.length,
    layerName: layerForCategory(m.display, 'opening')?.name ?? '',
  };
}

/** Karta trámu, elektro prvku nebo otvoru v desce; jiné id = null. */
export const moreInfo = (m: Model, id: Id): MoreInfo | null =>
  beamInfo(m, id) ?? electroInfo(m, id) ?? slabOpeningInfo(m, id);

/** Stav (fáze) prvku podle id; prvek bez stavu = 'new'. */
export function statusOf(m: Model, id: Id): Status {
  const o = m.elements[id] ?? m.openings[id] ?? m.rooms[id] ?? m.electroElements[id] ?? m.slabOpenings[id];
  return o && 'status' in o ? o.status : 'new';
}

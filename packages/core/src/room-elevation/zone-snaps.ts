// Přichycení hranice výškové zóny (návrh pohled-steny-edit, prvky stavby 9): obkladač končí obklad celou
// řadou dlaždic, u nadpraží dveří nebo parapetu, nebo ve výšce obkladu ostatních stěn místnosti. Jádro dá
// seznam výšek (mm nad čistou podlahou) pro okno výkresu (tažení hranice) i pro AI (dotaz covering.faceZones).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Room } from '../room/types.ts';
import { alignShift, bounds } from '../covering/tiling.ts';
import type { SurfaceTiling } from '../covering/tiles.ts';
import { faceKey, type FaceSide } from '../covering/types.ts';
import { zonesFor } from '../covering/zones.ts';
import { ownPanels } from './front-panels.ts';
import { elevationPanels, type RoomElevationPanel } from './panels.ts';

export type ZoneSnapKind = 'row' | 'head' | 'sill' | 'zone';

export interface ZoneSnap {
  readonly v: number;
  readonly kind: ZoneSnapKind;
  readonly label: string;
}

/** Rozsah, kam smí hranice zóny `index` (mezi spodní hranou zóny a horní hranou zóny nad ní). */
export interface ZoneBoundary {
  readonly index: number;
  readonly top: number;
  readonly min: number;
  readonly max: number;
  readonly snaps: readonly ZoneSnap[];
}

/**
 * Horní hrany celých řad dlaždic zóny (jen bez natočení; řady číslované odspodu zóny). Od rohu (nebo
 * navázaný počátek) mřížka na horní hraně nezávisí – řady se vezmou z rozvržení. Na střed / na osu se
 * mřížka s horní hranou posouvá: výška s n celými řadami musí po přepočtu znovu sednout (n liché / sudé).
 */
function rowTops(t: SurfaceTiling, lo: number, hi: number, fixed: boolean): ZoneSnap[] {
  if (Math.abs(t.tile.rotation ?? 0) > 1e-9) return [];
  const { height: h, joint: j } = t.tile;
  const pitch = h + j;
  if (pitch < 1) return [];
  const shift = alignShift(t.tile).y;
  const bottom = bounds(t.surface.polygons).v0;
  const out: ZoneSnap[] = [];
  if (fixed || t.tile.align === 'corner') {
    const base = t.layout.origin.y + shift;
    for (let k = Math.floor((lo - base) / pitch), n = 0; out.length < 200; k++) {
      const top = base + k * pitch + h;
      if (top >= hi) break;
      if (top > lo + 0.5) out.push({ v: top, kind: 'row', label: `celá řada ${++n}` });
    }
    return out;
  }
  for (let n = 1; out.length < 200; n++) {
    const top = bottom + n * pitch - j;
    if (top >= hi) break;
    const base = (bottom + top) / 2 + t.offset.y + shift;
    const rest = (((top - h - base) % pitch) + pitch) % pitch;
    if (top > lo + 0.5 && (rest < 0.5 || pitch - rest < 0.5))
      out.push({ v: top, kind: 'row', label: `celá řada ${n}` });
  }
  return out;
}

function openingSnaps(panels: readonly RoomElevationPanel[]): ZoneSnap[] {
  return panels.flatMap((p) =>
    p.openings.flatMap((o): ZoneSnap[] => [
      ...(o.v0 > 1 ? [{ v: o.v0, kind: 'sill' as const, label: 'parapet' }] : []),
      { v: o.v1, kind: 'head', label: o.v0 > 1 ? 'nadpraží okna' : 'nadpraží dveří' },
    ]),
  );
}

/** Výšky zón ostatních stěn místnosti (zóny místnosti a vlastní zóny jiných stěn). */
function otherZoneSnaps(room: Room, key: string): ZoneSnap[] {
  const c = room.coverings ?? {};
  const lists = [
    ...(c.wallOverrides?.[key] ? [c.wallZones ?? []] : []),
    ...Object.entries(c.wallOverrides ?? {})
      .filter(([k]) => k !== key)
      .map(([, z]) => z),
  ];
  return lists.flatMap((zs) =>
    zs.flatMap((z) =>
      z.top === null ? [] : [{ v: z.top, kind: 'zone' as const, label: 'výška jiné stěny' }],
    ),
  );
}

/** Výšky seřazené a bez duplicit (přednost má dřívější druh: řada, otvor, jiná stěna). */
function unique(list: readonly ZoneSnap[], lo: number, hi: number): ZoneSnap[] {
  const out: ZoneSnap[] = [];
  for (const s of list)
    if (s.v > lo + 0.5 && s.v < hi - 0.5 && !out.some((x) => Math.abs(x.v - s.v) < 0.5)) out.push(s);
  return out.sort((a, b) => a.v - b.v);
}

/**
 * Hranice zón líce stěny (horní hrany zón kromě poslední „ke stropu“) s rozsahem a výškami k přichycení.
 * Rozsah: nad spodní hranou zóny, pod horní hranou zóny nad ní (nebo vršku líce).
 */
export function faceZoneBoundaries(model: Model, room: Room, wallId: Id, side: FaceSide): ZoneBoundary[] {
  const key = faceKey(wallId, side);
  const panels = ownPanels(elevationPanels(model, room, key, 1), wallId, side);
  const faceTop = Math.max(0, ...panels.map((p) => p.box.v1));
  const zones = zonesFor(room, wallId, side);
  return zones.flatMap((z, index): ZoneBoundary[] => {
    if (z.top === null) return [];
    const lo = index > 0 ? (zones[index - 1]?.top ?? 0) : 0;
    const hi = zones[index + 1]?.top ?? Math.max(faceTop, z.top + 1);
    const rows = panels.flatMap((p) =>
      p.tilings
        .filter((t) => t.surface.zone === index)
        .flatMap((t) => rowTops(t, lo, hi, !!room.coverings?.tileWrap)),
    );
    const snaps = unique([...rows, ...openingSnaps(panels), ...otherZoneSnaps(room, key)], lo, hi);
    return [{ index, top: z.top, min: lo + 1, max: hi - 1, snaps }];
  });
}

/** Nejbližší výška k přichycení do vzdálenosti `tol` (mm), jinak null. */
export function nearestZoneSnap(snaps: readonly ZoneSnap[], v: number, tol: number): ZoneSnap | null {
  let best: ZoneSnap | null = null;
  for (const s of snaps)
    if (Math.abs(s.v - v) <= tol && (!best || Math.abs(s.v - v) < Math.abs(best.v - v))) best = s;
  return best;
}

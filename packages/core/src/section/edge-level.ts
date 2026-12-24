// Posun vodorovné hrany prvku na výšku z (úchopy v řezu, pokyn uživatele 2026-11-27; základy 6, 12, 25).
// Pohne se jen uchopená hrana, druhá stojí; výsledek je volání stávajícího příkazu (stejně jako AI):
// - vršek stěny: vazba zůstane, přepočítá se odsazení (Revit „Top Offset“, Archicad „odsazení vršku“);
//   nespojená stěna změní výšku;
// - spodek stěny: odsazení spodku od podlaží; vršek stojí (nespojená stěna změní výšku);
// - deska (horní i spodní líc): tloušťku dává typ (skladba), tažení posune celou desku = horní líc nad
//   podlažím (Revit „Height Offset From Level“, Archicad „odsazení od podlaží“);
// - otvor: spodní hrana = parapet (nadpraží stojí, výška se dopočte), horní hrana = výška otvoru;
// - střecha: jediný úchop = referenční čára (Archicad „výška ref. čáry“), posune celou střechu (roof.update).
import { CommandFailure } from '../commands/types.ts';
import type { Id } from '../ids/index.ts';
import { resolveHeight, type HeightTop } from '../model/height.ts';
import { storeyLevel } from '../model/storeys.ts';
import type { Model } from '../model/types.ts';
import { openingLevels } from '../opening/geometry.ts';
import { slabLevels } from '../slab/geometry.ts';
import type { Slab } from '../slab/types.ts';
import { roofGeometry } from '../roof/planes.ts';
import type { Roof } from '../roof/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import type { Wall } from '../wall/types.ts';

export type Edge = 'top' | 'bottom';
export const EDGES: readonly Edge[] = ['top', 'bottom'];

/** Volání příkazu jádra, které hranu posune. */
export interface EdgeCall {
  readonly command: 'wall.setHeight' | 'slab.update' | 'opening.update' | 'roof.update';
  readonly params: Record<string, unknown>;
}

/** Číslo v trackeru: název a od čeho se měří (hodnota = z − ref). */
export interface EdgeMeasure {
  readonly label: string;
  readonly ref: number;
}

type Target =
  | { kind: 'wall'; wall: Wall }
  | { kind: 'slab'; slab: Slab }
  | { kind: 'opening'; id: Id; host: Wall }
  | { kind: 'roof'; roof: Roof };

function targetOf(m: Model, id: Id): Target {
  const el = m.elements[id];
  if (el?.category === 'wall') return { kind: 'wall', wall: el };
  if (el?.category === 'slab') return { kind: 'slab', slab: el };
  if (el?.category === 'roof') return { kind: 'roof', roof: el };
  const o = m.openings[id];
  const host = o ? m.elements[o.hostId] : undefined;
  if (o && host?.category === 'wall') return { kind: 'opening', id, host };
  throw new CommandFailure('invalid', `Prvek ${id} nemá vodorovné hrany (stěna, deska, otvor, střecha)`);
}

/** Hrany prvku s úchopem: střecha jen referenční čáru, okno a dveře typu jen parapet; ostatní obě hrany. */
export function gripEdges(m: Model, id: Id): readonly Edge[] {
  return m.elements[id]?.category === 'roof' || m.openings[id]?.fill ? ['bottom'] : EDGES;
}

function roofOnly(edge: Edge) {
  if (edge !== 'bottom') throw new Error('Střecha má v řezu jen úchop referenční čáry (edge bottom)');
}

const elevation = (m: Model, storeyId: Id) => m.storeys[storeyId]?.elevation ?? 0;

/** Výška hrany nad ±0,000 tak, jak ji kreslí řez (stěna i s prodloužením k nosné desce). */
export function edgeLevel(m: Model, id: Id, edge: Edge): number {
  const t = targetOf(m, id);
  if (t.kind === 'wall') return wallHeight(m, t.wall)[edge];
  if (t.kind === 'slab') return slabLevels(m, t.slab)[edge];
  if (t.kind === 'roof') return (roofOnly(edge), roofGeometry(m, t.roof).refZ);
  const o = m.openings[t.id];
  if (!o) throw new Error(`Otvor ${t.id} neexistuje`);
  return openingLevels(m, o, t.host)[edge];
}

/** Co znamená číslo napsané do trackeru u hrany. */
export function edgeMeasure(m: Model, id: Id, edge: Edge): EdgeMeasure {
  const t = targetOf(m, id);
  if (t.kind === 'wall')
    return edge === 'top'
      ? { label: 'Výška', ref: wallHeight(m, t.wall).bottom }
      : { label: 'Spodek', ref: elevation(m, t.wall.storeyId) };
  if (t.kind === 'slab') {
    const e = elevation(m, t.slab.storeyId);
    return edge === 'top' ? { label: 'Horní líc', ref: e } : { label: 'Spodní líc', ref: e };
  }
  if (t.kind === 'roof') return { label: 'Ref. čára', ref: elevation(m, t.roof.storeyId) };
  // Parapet se měří od podlaží otvoru jako v info boxu (okna 52), ne od spodku stěny.
  if (edge === 'bottom')
    return { label: 'Parapet', ref: elevation(m, m.openings[t.id]?.storeyId ?? t.host.storeyId) };
  return { label: 'Výška otvoru', ref: edgeLevel(m, id, 'bottom') };
}

/** Nový vršek vazby tak, aby vršek stěny byl ve výšce z (vazba zůstane). */
function topAt(m: Model, w: Wall, z: number, bottom: number): HeightTop {
  const top = w.height.top;
  if (top.kind === 'height') return { kind: 'height', value: z - bottom };
  if (top.kind === 'slab') {
    const slab = m.elements[top.slabId];
    if (slab?.category !== 'slab') throw new Error(`Deska ${top.slabId} neexistuje`);
    return { ...top, offset: z - slabLevels(m, slab).bottom };
  }
  const level = storeyLevel(m, w.height.baseStoreyId, top.storeys) ?? 0;
  return { ...top, offset: z - level };
}

function wallCall(m: Model, w: Wall, edge: Edge, z: number): EdgeCall {
  const r = resolveHeight(m, w.height);
  const baseOffset = edge === 'bottom' ? z - elevation(m, w.storeyId) : w.height.baseOffset;
  const bottom = edge === 'bottom' ? z : r.bottom;
  // Spodek: vršek stojí – nespojená stěna změní výšku, vázaný vršek se nemění.
  const top =
    edge === 'top'
      ? topAt(m, w, z, bottom)
      : w.height.top.kind === 'height'
        ? topAt(m, w, r.top, bottom)
        : w.height.top;
  return { command: 'wall.setHeight', params: { wallIds: [w.id], height: { baseOffset, top } } };
}

/** Volání příkazu, které posune hranu `edge` prvku `id` na výšku z (mm nad ±0,000). */
export function edgeCall(m: Model, id: Id, edge: Edge, z: number): EdgeCall {
  const t = targetOf(m, id);
  if (t.kind === 'wall') return wallCall(m, t.wall, edge, z);
  if (t.kind === 'slab') {
    const lv = slabLevels(m, t.slab);
    const top = edge === 'top' ? z : z + lv.thickness;
    return {
      command: 'slab.update',
      params: { slabIds: [id], topOffset: top - elevation(m, t.slab.storeyId) },
    };
  }
  if (t.kind === 'roof') {
    roofOnly(edge);
    return {
      command: 'roof.update',
      params: { roofIds: [id], refOffset: z - elevation(m, t.roof.storeyId) },
    };
  }
  const o = m.openings[t.id];
  if (!o) throw new Error(`Otvor ${t.id} neexistuje`);
  // Okno a dveře: rozměr dává typ, parapet proto posune celý kus (jako Revit; bod 15 z 2026-12-24).
  if (o.fill) {
    if (edge === 'top') throw new Error('Výšku okna / dveří určuje typ – v řezu jde posunout jen parapet');
    return { command: 'opening.update', params: { openingIds: [id], sill: z - elevation(m, o.storeyId) } };
  }
  const lv = openingLevels(m, o, t.host);
  const bottom = edge === 'bottom' ? z : lv.bottom;
  const top = edge === 'top' ? z : lv.top;
  return {
    command: 'opening.update',
    params: { openingIds: [id], sill: bottom - elevation(m, o.storeyId), height: top - bottom },
  };
}

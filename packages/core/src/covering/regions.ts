// Plochy na líci stěny (prvky stavby 9, připomínky 2026-12-07 krok C): obdélníky přes výškové zóny
// s vlastním typem a vlastním počátkem spárořezu (Revit Split Face). Svislé hrany jsou navázané na začátek
// nebo konec líce, takže změna délky stěny plochu v koutě nechá v koutě (základ 14 – logicky, ne souřadnicí).
import type { Id } from '../ids/index.ts';
import type { Room } from '../room/types.ts';
import { faceKey, type CoveringRegion, type FaceSide, type RegionEdge } from './types.ts';

/** Rozsah plochy v rovině úseku líce (mm): u po líci, v nad čistou podlahou. */
export interface RegionSpan {
  readonly u0: number;
  readonly u1: number;
  readonly v0: number;
  readonly v1: number;
}

/** Plochy líce (v pořadí kreslení: pozdější leží nahoře); poškozené záznamy vynechá (hlásí je celistvost). */
export const regionsFor = (room: Room, wallId: Id, side: FaceSide): readonly CoveringRegion[] => {
  const list = room.coverings?.wallRegions?.[faceKey(wallId, side)];
  return Array.isArray(list) ? list.filter((r) => regionError(r) === null) : [];
};

/** Poloha hrany na líci délky `length`. */
export const edgeU = (e: RegionEdge, length: number): number => (e.from === 'start' ? e.d : length - e.d);

/** Hrana v bodě `u`: navázaná na zadaný konec, jinak na bližší konec líce. */
export function regionEdgeAt(u: number, length: number, from?: 'start' | 'end'): RegionEdge {
  const f = from ?? (u <= length / 2 ? 'start' : 'end');
  return { from: f, d: Math.round((f === 'start' ? u : length - u) * 10) / 10 };
}

/** Rozsah plochy na líci délky `length` a výšky `height`, oříznutý na líc; null = mimo líc. */
export function regionSpan(r: CoveringRegion, length: number, height: number): RegionSpan | null {
  const a = edgeU(r.u0, length);
  const b = edgeU(r.u1, length);
  const u0 = Math.max(0, Math.min(a, b));
  const u1 = Math.min(length, Math.max(a, b));
  const v1 = Math.min(height, r.v1 ?? height);
  const v0 = Math.max(0, r.v0);
  return u1 - u0 > 0.5 && v1 - v0 > 0.5 ? { u0, u1, v0, v1 } : null;
}

const isEdge = (e: unknown): boolean => {
  const x = e as Partial<RegionEdge> | null | undefined;
  return (x?.from === 'start' || x?.from === 'end') && typeof x.d === 'number' && x.d >= 0 && x.d < Infinity;
};

/** Kontrola plochy: tvar záznamu, kladné vzdálenosti hran, horní hrana nad spodní. */
export function regionError(r: CoveringRegion): string | null {
  const x = r as Partial<CoveringRegion> | null | undefined;
  if (typeof x?.id !== 'string' || !x.id) return 'Plocha musí mít id';
  if (!isEdge(x.u0) || !isEdge(x.u1)) return 'Hrany plochy musí ležet na líci (vzdálenost od konce ≥ 0)';
  if (typeof r.v0 !== 'number' || !(r.v0 >= 0)) return 'Spodní hrana plochy musí být nad podlahou (v0 ≥ 0)';
  if (r.v1 !== null && !(typeof r.v1 === 'number' && r.v1 > r.v0))
    return 'Horní hrana plochy musí být nad spodní';
  return null;
}

/** Další volné id plochy líce (`p1`, `p2`…). */
export function nextRegionId(list: readonly CoveringRegion[]): string {
  const max = list.reduce((m, r) => Math.max(m, Number(r.id.slice(1)) || 0), 0);
  return `p${max + 1}`;
}

/** Klíč počátku spárořezu plochy (`wallId:strana#id`). */
export const regionOriginKey = (wallId: Id, side: FaceSide, id: string): string =>
  `${faceKey(wallId, side)}#${id}`;

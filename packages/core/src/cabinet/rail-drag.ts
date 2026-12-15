// Tah šatní tyče v pohledu editoru (atyp A2, navrh-atyp-nabytek-2 3.7): výška osy po 10 mm, přichycení
// k typickým výškám 1 000 / 1 700 / 2 000 mm nad podlahou; free (Alt) = po 1 mm bez přichycení. Výška
// zůstane v přihrádce tyče.
import { RAIL_H, railOf, railRef } from './rails.ts';
import { laidSpaces } from './spaces.ts';
import type { Cabinet } from './types.ts';

/** Typické výšky osy šatní tyče nad podlahou (mm). */
export const RAIL_HEIGHTS = [1000, 1700, 2000] as const;

const fmt = (v: number) => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

/** Výška osy tyče `id` při tahu na `z` (od spodku skříně); null = tyč není nebo je výsuvná. */
export function railDragZ(
  c: Cabinet,
  id: string,
  z: number,
  free: boolean,
  tol: number,
): { z: number; label: string } | null {
  const r = railOf(c, id);
  const path = railRef(id).path.join();
  const rect = laidSpaces(c).spaces.find((x) => x.path.join() === path)?.rect;
  if (!r || r.kind !== 'fixed' || !rect) return null;
  const lo = rect.z0 + RAIL_H / 2;
  const hi = rect.z1 - RAIL_H / 2;
  const typical = RAIL_HEIGHTS.find((h) => Math.abs(h - c.elevation - z) <= tol);
  let v = free ? Math.round(z) : Math.round(z / 10) * 10;
  if (!free && typical !== undefined) v = typical - c.elevation;
  v = Math.min(Math.max(v, Math.ceil(lo)), Math.floor(hi));
  return { z: v, label: `osa ${fmt(v + c.elevation)} nad podlahou` };
}

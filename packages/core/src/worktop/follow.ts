// Pracovní deska po příkazu (E4e, základ 4 – geometrie k hostiteli): obrys jde za skříňkami sám (počítá se),
// smazaná skříňka z desky vypadne a deska bez skříněk zanikne s upozorněním (nikdy potichu – revize 39-1).
import type { Model } from '../model/types.ts';
import type { Worktop } from './types.ts';

export function followWorktops(before: Model, m: Model, notes?: string[]): Model {
  if (before.cabinets === m.cabinets || !Object.keys(m.worktops ?? {}).length) return m;
  let changed = false;
  const out: Record<string, Worktop> = {};
  for (const w of Object.values(m.worktops)) {
    const ids = w.cabinetIds.filter((id) => m.cabinets[id]);
    if (ids.length === w.cabinetIds.length) {
      out[w.id] = w;
      continue;
    }
    changed = true;
    // Spoj u smazané skříňky zaniká s ní (E4f / 2).
    const junctions = w.junctions?.filter((j) => m.cabinets[j.cabinetId]);
    if (ids.length) out[w.id] = { ...w, cabinetIds: ids, ...(junctions && { junctions }) };
    else notes?.push(`Pracovní deska ${w.mark} zanikla – pod ní už není žádná skříňka.`);
  }
  return changed ? { ...m, worktops: out } : m;
}

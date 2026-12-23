// Pracovní deska po příkazu (E4e, základ 4 – geometrie k hostiteli): obrys jde za skříňkami sám (počítá se),
// smazaná skříňka z desky vypadne a deska bez skříněk zanikne s upozorněním (nikdy potichu – revize 39-1).
import type { Model } from '../model/types.ts';
import { withCabinets, withMappedCutouts, worktopMotion } from './transform.ts';
import type { Worktop } from './types.ts';

/** Pohnuly se jen skříňky (deska nebyla ve výběru): ruční výřezy jdou s nimi, když je příkaz sám nezměnil. */
function withMotion(before: Model, m: Model, w: Worktop): Worktop {
  const was = before.worktops[w.id];
  if (!w.cutouts?.length || !was) return w;
  if (w !== was && w.cutouts !== was.cutouts) return w;
  const t = worktopMotion(before, m, w);
  return t ? withMappedCutouts(w, t) : w;
}

export function followWorktops(before: Model, m: Model, notes?: string[]): Model {
  if (before.cabinets === m.cabinets || !Object.keys(m.worktops ?? {}).length) return m;
  let changed = false;
  const out: Record<string, Worktop> = {};
  for (const w of Object.values(m.worktops)) {
    const ids = w.cabinetIds.filter((id) => m.cabinets[id]);
    if (ids.length === w.cabinetIds.length) {
      const next = withMotion(before, m, w);
      changed ||= next !== w;
      out[w.id] = next;
      continue;
    }
    changed = true;
    // Spoj u smazané skříňky zaniká s ní (E4f / 2), rohy se převedou do soustavy nové první skříňky.
    if (ids.length) out[w.id] = withMotion(before, m, withCabinets(before, w, ids));
    else notes?.push(`Pracovní deska ${w.mark} zanikla – pod ní už není žádná skříňka.`);
  }
  return changed ? { ...m, worktops: out } : m;
}

// Podhledy po příkazu (základ 4, 24): smazaná místnost nechá podhled na posledním místě s vlastním obrysem a vrstva
// Podhledy přijde do projektu až s prvním podhledem (projekt bez podhledů se nemění).
import { polygonsArea } from '../covering/polygon.ts';
import { omitIds } from '../model/update.ts';
import type { Model } from '../model/types.ts';
import { withCeilingLayer } from '../style/presets/ceiling-layer.ts';
import { roomPolys } from './solve.ts';
import type { Ceiling, CeilingOutline } from './types.ts';

/** Vlastní obrys podle místnosti (vypnutí vazby, smazaná místnost); null = místnost nemá obrys. */
export function ownOutline(m: Model, roomId: string): CeilingOutline | null {
  const room = m.rooms[roomId];
  const p = room && roomPolys(m, room)[0];
  if (!p || polygonsArea([p]) < 1) return null;
  return { kind: 'own', points: p.outer, ...(p.holes.length && { holes: p.holes }) };
}

const nameOf = (m: Model, c: Ceiling) => `Podhled ${m.ceilingTypes[c.typeId]?.mark ?? ''}`.trim();

export function followCeilings(before: Model, m: Model, notes?: string[]): Model {
  if (before.rooms === m.rooms && before.ceilings === m.ceilings) return m;
  let ceilings: Readonly<Record<string, Ceiling>> = { ...m.ceilings };
  let changed = false;
  for (const c of Object.values(m.ceilings)) {
    if (c.outline.kind !== 'room' || m.rooms[c.outline.roomId]) continue;
    const outline = ownOutline(before, c.outline.roomId);
    changed = true;
    if (outline) {
      ceilings = { ...ceilings, [c.id]: { ...c, outline } };
      notes?.push(`${nameOf(m, c)}: místnost zmizela, podhled zůstal s vlastním obrysem.`);
    } else {
      ceilings = omitIds(ceilings, [c.id]);
      notes?.push(`${nameOf(m, c)}: místnost bez obrysu zmizela, podhled se smazal s ní.`);
    }
  }
  const out = changed ? { ...m, ceilings } : m;
  if (!Object.keys(out.ceilings).length) return out;
  const display = withCeilingLayer(out.display);
  return display === out.display ? out : { ...out, display };
}

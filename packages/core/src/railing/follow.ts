// Navázaný úklid zábradlí po každém příkazu (jako otvory schodiště): úsek, jehož hostitel (schodiště, deska)
// zmizel, se z trasy vypustí; zábradlí bez úseků se smaže (Revit smaže zábradlí se schodištěm). Hostované
// úseky se jinak nepřepisují – trasa se počítá z hostitele při každém použití.
import type { Model } from '../model/types.ts';
import type { Railing, RailingSegment } from './types.ts';

const hostExists = (m: Model, s: RailingSegment): boolean =>
  s.kind === 'stair'
    ? !!m.stairs?.[s.stairId]
    : s.kind === 'slab-edge'
      ? m.elements[s.slabId]?.category === 'slab'
      : true;

export function followRailings(before: Model, after: Model): Model {
  const list = Object.values(after.railings ?? {});
  if (!list.length) return after;
  if (before.stairs === after.stairs && before.elements === after.elements) return after;
  let changed = false;
  const railings: Record<string, Railing> = {};
  for (const r of list) {
    const segments = r.segments.filter((s) => hostExists(after, s));
    if (segments.length === r.segments.length) {
      railings[r.id] = r;
      continue;
    }
    changed = true;
    if (segments.length) railings[r.id] = { ...r, segments };
  }
  return changed ? { ...after, railings } : after;
}

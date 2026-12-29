// Ručně upravený trám krovu jede se svou střechou (rozhodnutí 24. 12. 2026, bod 21): generátor ho nepřepisuje, takže by
// po posunu samotné střechy zůstal stát. Ostatní trámy krovu spočítá generátor nad střechou znovu.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { SelectionIds, Vec3 } from './types.ts';

/** Vybrané střechy a střechy vikýřů na nich. */
function roofsWithDormers(m: Model, roofIds: readonly Id[]): Set<Id> {
  const out = new Set(roofIds);
  for (const e of Object.values(m.elements)) {
    const g = e.category === 'roof' ? e.generator : undefined;
    const host = g && m.dormers[g.generatorId]?.roofId;
    if (host && out.has(host)) out.add(e.id);
  }
  return out;
}

/** Výběr doplněný o ručně upravené trámy krovů vybraných střech. */
export function withManualBeams(m: Model, sel: SelectionIds): SelectionIds {
  if (!sel.roofIds?.length) return sel;
  const roofs = roofsWithDormers(m, sel.roofIds);
  const manual = Object.values(m.elements).flatMap((e) => {
    const g = e.category === 'beam' ? e.generator : undefined;
    return g?.locked && roofs.has(m.roofFrames[g.generatorId]?.roofId ?? '') ? [e.id] : [];
  });
  return manual.length ? { ...sel, beamIds: [...new Set([...(sel.beamIds ?? []), ...manual])] } : sel;
}

/**
 * Střecha vikýře vybraná bez hlavní střechy zastoupí celý vikýř: posune se jeho otvorem (commands/dormer/move.ts)
 * i s čelem, boky a okny (zkušební stavby 3-8). Ručně upravená (zamčená) střecha a svislý posun zůstávají jen její.
 */
export function withWholeDormers(m: Model, sel: SelectionIds, v: Vec3): SelectionIds {
  if (!sel.roofIds?.length || Math.hypot(v.x, v.y) < 1e-6) return sel;
  const holes = new Map<Id, Id>();
  for (const id of sel.roofIds) {
    const g = m.elements[id]?.generator;
    const d = g && !g.locked ? m.dormers[g.generatorId] : undefined;
    if (!d || sel.roofIds.includes(d.roofId)) continue;
    const hole = Object.values(m.slabOpenings).find((o) => o.generator?.generatorId === d.id);
    if (hole && !hole.generator?.locked) holes.set(id, hole.id);
  }
  if (!holes.size) return sel;
  return {
    ...sel,
    roofIds: sel.roofIds.filter((id) => !holes.has(id)),
    slabOpeningIds: [...new Set([...(sel.slabOpeningIds ?? []), ...holes.values()])],
  };
}

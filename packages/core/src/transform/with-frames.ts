// Ručně upravený trám krovu jede se svou střechou (rozhodnutí 24. 12. 2026, bod 21): generátor ho nepřepisuje, takže by
// po posunu samotné střechy zůstal stát. Ostatní trámy krovu spočítá generátor nad střechou znovu.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { SelectionIds } from './types.ts';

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

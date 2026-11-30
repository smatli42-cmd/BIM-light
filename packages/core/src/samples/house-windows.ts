// Okna a dveře ukázkového domu (etapa 4): otvory domu dostanou výplň – typy ze šablon upravené na rozměr
// otvoru (O1 okno 1500 × 1500 dvoukřídlé, O2 jednokřídlé, O3 francouzské okno 2.NP se zábradlím, D1 vchodové,
// D2 vnitřní, D3 průchod). Bourané okno a nika zůstanou prázdné. Jen příkazy z registru.
import type { Opening } from '../opening/types.ts';
import type { SampleContext } from './types.ts';
import { sectionOpenings } from '../level-dim/opening.ts';

interface Fill {
  readonly template: string;
  readonly name: string;
  readonly match: (o: Opening) => boolean;
  readonly split?: boolean;
}

const FILLS: readonly Fill[] = [
  { template: 'okno-2k', name: 'Okno 1500 × 1500', match: (o) => o.width === 1500 && o.height === 1500 },
  { template: 'okno-1k', name: 'Okno 1200 × 1500', match: (o) => o.width === 1200 && o.height === 1500 },
  {
    template: 'okno-francouzske',
    name: 'Francouzské okno 2400',
    match: (o) => o.width === 2400,
    split: true,
  },
  { template: 'dvere-vchodove', name: 'Vchodové dveře 1000', match: (o) => o.width === 1000 && o.sill === 0 },
  { template: 'dvere-1k', name: 'Dveře 80/197', match: (o) => o.width === 800 && o.sill === 0 },
  { template: 'dvere-1k', name: 'Dveře 90/197 průchod', match: (o) => o.width === 900 && o.sill === 0 },
];

/** Přiřadí oknům a dveřím domu typy (rozměr typu = rozměr otvoru). */
export function houseWindows(c: SampleContext) {
  const ops = () =>
    Object.values(c.model.openings).filter(
      (o) => o.kind === 'through' && o.status !== 'demolished' && !o.fill,
    );
  for (const f of FILLS) {
    const hit = ops().filter(f.match);
    const first = hit[0];
    if (!first) continue;
    const [typeId] = c.run('windowType.create', { template: f.template, name: f.name });
    if (!typeId) continue;
    c.run('windowType.update', { typeId, width: first.width, height: first.height, sill: first.sill });
    if (f.template === 'dvere-vchodove') c.run('windowType.resetGrid', { typeId });
    if (f.split) c.run('windowType.splitPanel', { typeId, path: [], dir: 'cols' });
    c.run('opening.setFill', { openingIds: hit.map((o) => o.id), typeId });
  }
}

/**
 * Kóty oken a dveří podle ČSN 01 3420 (pokyn uživatele 2026-11-30): kóty celé stěny mají u otvorů zlomek
 * šířka / výška samy; sem patří výškové kóty parapetu a nadpraží v Řezu A a ve všech pohledech.
 */
export function houseOpeningLevels(c: SampleContext, sectionA: string) {
  const elevations = Object.values(c.model.sections).filter((s) => s.kind === 'elevation');
  for (const s of [c.model.sections[sectionA], ...elevations])
    if (s && sectionOpenings(c.model, s).length) c.run('levelDim.openings', { sectionId: s.id });
  // 2.NP: okna a dveře okótované příkazem Okótovat otvory (kóta šířky se zlomkem u každého otvoru).
  const ground = c.model.views[c.viewId]?.storeyId;
  for (const v of Object.values(c.model.views).filter((x) => x.storeyId !== ground)) {
    const ids = Object.values(c.model.openings)
      .filter((o) => o.storeyId === v.storeyId && o.fill)
      .map((o) => o.id);
    if (ids.length) c.run('dimension.openings', { openingIds: ids, viewId: v.id });
  }
}

// Okna a dveře ukázkového domu (etapa 4): otvory domu dostanou výplň – typy ze šablon upravené na rozměr
// otvoru (O1 okno 1500 × 1500 dvoukřídlé, O2 jednokřídlé, O3 francouzské okno 2.NP se zábradlím, D1 vchodové,
// D2 vnitřní, D3 průchod). Bourané okno a nika zůstanou prázdné. Jen příkazy z registru.
import type { Opening } from '../opening/types.ts';
import type { SampleContext } from './types.ts';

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

// Ukázka Inženýrské sítě (navrh-situace, etapa S3, maketa SI1): orientační sítě a polohopis pod koordinační situací a tři
// přípojky s ochranným pásmem. Dům, pozemek 2281/99, sítě i přípojky jsou vymyšlené, parcely jsou veřejná data ČÚZK.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { boxAround, siteSheetOf } from '../site-plan/sheets.ts';
import { NETWORK_LAYERS } from '../terrain/types.ts';
import { BOX, CENTER, FETCHED, house, parcelId } from './scenes-situace.ts';
import { SITUACE_NET } from './situace-net.ts';
import { SITUACE_PARCELS } from './situace-parcels.ts';
import type { Sample, SampleContext } from './types.ts';

function backdrops(c: SampleContext) {
  const parcels = SITUACE_PARCELS.map((p) => ({
    ...p,
    origin: p['number'] === '2281/99' ? 'other' : 'cuzk',
    fetched: FETCHED,
  }));
  c.run('site.setParcels', { parcels, box: BOX });
  const box = boxAround(CENTER, siteSheetOf('c3'));
  const image = (data: string, what: object) =>
    c.run('site.addBackdrop', { image: { box, data, origin: 'cuzk', fetched: FETCHED, ...what } });
  image(SITUACE_NET.survey, { kind: 'survey' });
  for (const layer of NETWORK_LAYERS)
    if (layer !== 'heat') image(SITUACE_NET[layer], { kind: 'network', layer });
}

/** Od západní stěny domu (x = 0) kolmo k ulici. */
function utilities(c: SampleContext) {
  const line = (kind: string, y: number, length: number, more: object) =>
    c.run('site.addUtility', { kind, points: [vec(0, y), vec(-length, y)], ...more });
  line('water', 1800, 12_400, { dn: 32, depth: 1.5 });
  line('sewer', 4800, 18_000, { dn: 160, depth: 2.2 });
  line('power', 9200, 8400, { depth: 0.8 });
}

export const SITUACE_NETWORKS_SCENE: Sample = {
  key: 'situace-site',
  title: 'Situace – inženýrské sítě, přípojky a ochranná pásma',
  kind: 'scena',
  date: '2026-12-25',
  description:
    'Obsah › Pohledy › Koordinační situace. V info boxu vypínej sítě po druzích, upozornění dole zůstane. Klik na síť se ' +
    'zeptá skutečné technické mapy na správce (jen s internetem). Klik na přípojku ukáže délku a ochranné pásmo, její ' +
    'body jdou táhnout. Moje přípojky › Nakreslit kreslí další, pozemky pod nimi nabídne označit jako dotčené. Výkres ' +
    'C.3 nese větu o vyjádření správců. Dům, pozemek 2281/99, sítě i přípojky jsou vymyšlené; parcely: ČÚZK, 2026, ' +
    'CC BY 4.0, upraveno.',
  build(c) {
    house(c);
    backdrops(c);
    utilities(c);
    c.run('site.setParcelRole', { role: 'subject', parcelIds: [parcelId(c, '2281/99')] });
    const viewId = c.run('situace.create', { preset: 'c3' })[0] as Id;
    c.run('situace.createSheet', { viewId });
  },
};

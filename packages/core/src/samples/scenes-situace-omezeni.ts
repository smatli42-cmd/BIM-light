// Ukázka Ochrany a omezení v místě (navrh-situace, etapa S4, maketa OM1): seznam pro pozemek v Riegrových sadech a výkres
// se seznamem. Údaje jsou odpovědi veřejných služeb z 25. 12. 2026; dům a pozemek 2281/99 jsou vymyšlené.
import type { Id } from '../ids/index.ts';
import type { LimitRow } from '../site-plan/limits/types.ts';
import { BOX, FETCHED, house, parcelId } from './scenes-situace.ts';
import { SITUACE_PARCELS } from './situace-parcels.ts';
import { SITUACE_PHOTO } from './situace-photo.ts';
import type { Sample } from './types.ts';

const AREAS = [{ code: 727164, name: 'Vinohrady', digital: true }];
const CHECKED = '2026-12-25';
const FOUND: readonly Pick<LimitRow, 'kind' | 'state' | 'text'>[] = [
  { kind: 'zone', state: 'yes', text: 'Vinohrady, Žižkov, Vršovice' },
  { kind: 'protection', state: 'yes', text: 'Ochranné pásmo památkové rezervace v hl. m. Praze' },
  { kind: 'monument', state: 'yes', text: '2 (škola, Riegrovy sady); přímo na místě Riegrovy sady' },
  { kind: 'archaeology', state: 'yes', text: 'ÚAN II, pásmo' },
  { kind: 'radon', state: 'info', text: 'střední, z mapy 1 : 50 000; pro stavbu změřit' },
  { kind: 'boreholes', state: 'info', text: '51 v databázi, nejbližší hloubky 15 a 1,1 m' },
  { kind: 'tree', state: 'yes', text: 'Dub uherský' },
  { kind: 'flood', state: 'no', text: 'mimo' },
  { kind: 'water', state: 'no', text: 'mimo' },
  { kind: 'nature', state: 'no', text: 'mimo' },
  { kind: 'ground', state: 'no', text: 'mimo' },
  { kind: 'soil', state: 'info', text: '22651' },
  { kind: 'plan', state: 'unknown', text: 'nezjištěno, viz národní geoportál' },
];

export const SITUACE_LIMITS_SCENE: Sample = {
  key: 'situace-omezeni',
  title: 'Situace – ochrany a omezení v místě',
  kind: 'scena',
  date: CHECKED,
  description:
    'Obsah › Pohledy › Koordinační situace, v info boxu Pozemky › Ochrany a omezení. Okno ukáže, co v místě platí, co ne ' +
    'a co se nezjistilo, se zdrojem a dnem. Zjistit znovu se zeptá veřejných služeb (jen s internetem). Vložit do ' +
    'výkresu přidá seznam na výkres, jeden už na výkrese je. Přehled nenahrazuje vyjádření úřadů. Dům a pozemek 2281/99 ' +
    'jsou vymyšlené; parcely a snímek: ČÚZK, 2026, CC BY 4.0, upraveno.',
  build(c) {
    house(c);
    const parcels = SITUACE_PARCELS.map((p) => ({ ...p, origin: p['number'] === '2281/99' ? 'other' : 'cuzk', fetched: FETCHED })); // prettier-ignore
    c.run('site.setParcels', { parcels, box: BOX, areas: AREAS });
    c.run('site.addBackdrop', { image: { box: BOX, data: SITUACE_PHOTO, origin: 'cuzk', fetched: FETCHED } });
    c.run('site.setParcelRole', { role: 'subject', parcelIds: [parcelId(c, '2281/99')] });
    const rows = FOUND.map((r) => ({ ...r, checked: CHECKED, origin: 'service' }));
    c.run('site.setLimits', { rows });
    const viewId = c.run('situace.create', { preset: 'c3' })[0] as Id;
    c.run('situace.createSheet', { viewId });
    c.run('situace.placeLimits', {});
  },
};

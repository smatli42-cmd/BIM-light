// Ukázka Výkresy situace (navrh-situace, etapa S2): výkresy C.1, C.2 a C.3 nad veřejnými daty ČÚZK, vymyšlený dům
// a pozemek 2281/99 jako v ukázce Situace, odstupy, legenda a tabulka pozemků.
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';
import { BOX, CENTER, FETCHED, house, parcelId } from './scenes-situace.ts';
import { SITUACE_MAP } from './situace-map.ts';
import { SITUACE_PARCELS } from './situace-parcels.ts';
import { SITUACE_PHOTO } from './situace-photo.ts';
import { SITUACE_TOPO } from './situace-topo.ts';

const DAY = '2026-12-24';
const FROM = { origin: 'cuzk', fetched: DAY };
/** Výřez C.1: 780 × 554 m, střed 108 m na východ od domu. */
const [X, Y] = [CENTER[0] + 108, CENTER[1]];
const WIDE = { x0: X - 390, y0: Y - 277, x1: X + 390, y1: Y + 277 };
/** Výřez katastrální mapy a ulic: C.2 kolem domu. */
const MAP = { x0: X - 178.5, y0: Y - 69.25, x1: X + 16.5, y1: Y + 69.25 };

function backdrops(c: SampleContext) {
  const ringsOf = (p: Record<string, unknown>) => p['rings'] as unknown[];
  const own = SITUACE_PARCELS.find((p) => p['number'] === '2281/99');
  const parcels = SITUACE_PARCELS.map((p) => ({
    ...p,
    // Vymyšlený pozemek je z parku vyříznutý.
    ...(own && p['number'] === '2281/1' && { rings: [...ringsOf(p), ringsOf(own)[0]] }),
    origin: p['number'] === '2281/99' ? 'other' : 'cuzk',
    fetched: FETCHED,
  }));
  c.run('site.setParcels', { parcels, box: BOX, areas: SITUACE_MAP.areas });
  c.run('terrain.create', { grid: { ...(SITUACE_MAP.heights as object), ...FROM } });
  c.run('site.addBackdrop', { image: { box: WIDE, data: SITUACE_TOPO, kind: 'map', ...FROM } });
  c.run('site.addBackdrop', {
    image: { box: BOX, data: SITUACE_PHOTO, origin: 'cuzk', fetched: FETCHED },
  });
  c.run('site.setCadastre', { cadastre: { ...(SITUACE_MAP.cadastre as object), box: MAP, ...FROM } });
  c.run('site.setNames', { names: { ...(SITUACE_MAP.names as object), box: MAP, ...FROM } });
}

function plots(c: SampleContext) {
  const mark = (role: string, numbers: readonly string[]) =>
    c.run('site.setParcelRole', { role, parcelIds: numbers.map((n) => parcelId(c, n)) });
  mark('subject', ['2281/99']);
  mark('affected', ['4117']);
  mark('neighbour', ['2281/1']);
  c.run('site.updateParcel', { parcelId: parcelId(c, '4117'), effect: 'sjezd, přípojky' });
}

export const SITUACE_SHEETS_SCENE: Sample = {
  key: 'situace-vykresy',
  title: 'Výkresy situace C.1, C.2 a C.3 s legendou a tabulkou pozemků',
  kind: 'scena',
  date: '2026-12-24',
  description:
    'Obsah › Výkresy › Situační výkresy: C.1 topografická mapa 1 : 2000, C.2 katastrální mapa 1 : 500, C.3 vrstevnice ' +
    'a odstupy 1 : 200. V info boxu výkresu vypni podklad – zmizí i z legendy. Obsah › Pohledy › Koordinační situace: ' +
    'posuň dům o 0,5 m a kóta odstupu od hranice se přepíše. Tlačítko Pozemky ukáže tabulku s výměrou a druhem ' +
    'z katastru; vlastníka dopíšeš sám. Dům a pozemek 2281/99 jsou vymyšlené, podklady: ČÚZK, 2026, CC BY 4.0, upraveno.',
  build(c) {
    house(c);
    backdrops(c);
    plots(c);
    const views = ['c1', 'c2', 'c3'].map((preset) => c.run('situace.create', { preset })[0] as Id);
    for (const viewId of views) c.run('situace.createSheet', { viewId });
    c.run('schedule.create', { source: 'plots', name: 'Pozemky' });
  },
};

// Testovací scéna řad sestavy (docs/navrh-nozky.md, etapa 2): vymyšlená místnost 10 × 8 m se společným soklem
// po obvodu – linka do L na nožkách s myčkou a pracovní deskou, ostrůvek zády k sobě, samostatný ostrůvek,
// linka do U s předsazeným soklem a rovná řada se zapuštěným. Jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

const [W, H] = [10000, 8000];
const D = 560;

/** Poloha skříně: bod, natočení a šířka; další parametry příkazu cabinet.create. */
type Place = readonly [
  x: number,
  y: number,
  angle: number,
  width: number,
  extra?: Readonly<Record<string, unknown>>,
];

function line(
  c: SampleContext,
  name: string,
  plinthStyle: string,
  places: readonly Place[],
  plinth: Readonly<Record<string, unknown>> = {},
) {
  const ids = places.map(([x, y, angle, width, extra]): Id => {
    const size = { width, height: 870, depth: D, plinth: 100, plinthStyle, shelves: 1 };
    const doors = width > 600 ? 2 : 1;
    const at = { storeyId: c.storeyId, point: vec(x, y), angle };
    return c.run('cabinet.create', { ...at, name: 'Spodní skříňka', doors, ...size, ...extra })[0] as Id;
  });
  const [id] = c.run('assembly.create', { memberIds: ids, name }) as [Id];
  c.run('assembly.addSharedPart', { assemblyId: id, kind: 'plinth', name: 'Sokl', ...plinth });
  return { id, ids };
}

/** Linka do L v pravém horním rohu: řada u horní stěny, myčka, zaslepený roh a rameno s volným koncem. */
function kitchen(c: SampleContext) {
  const top = H - D;
  const { ids } = line(c, 'Linka do L', 'legs', [
    [6464, top, 0, 900],
    [7364, top, 0, 636, { plinth: 0, doors: 0, shelves: 0, name: 'Skříňka s myčkou' }],
    [8000, top, 0, 900],
    [8900, top, 0, 1100, { doors: 0, name: 'Rohová skříňka' }],
    [W - D, top, 270, 900],
    [W - D, top - 900, 270, 900],
  ]);
  c.run('item.place', {
    template: 'dishwasher',
    mount: { kind: 'slot', cabinetId: ids[1], path: [] },
  });
  c.run('worktop.create', { cabinetIds: ids });
}

export const NOZKY_2_SCENE: Sample = {
  key: 'nozky-2',
  title: 'Sokl po řadách – linka do L a do U, volný konec, ostrůvek ze čtyř stran',
  kind: 'scena',
  date: '2026-12-22',
  description:
    'Místnost 10 × 8 m (vymyšlené rozměry). Vpravo nahoře linka do L na nožkách: lišta má v koutě pokos, u ' +
    'myčky se přeruší a na volných koncích se zalomí kolem boku se stejným odsazením 50 mm. Uprostřed ostrůvek ' +
    'zády k sobě a pod ním samostatný ostrůvek – sokl ze všech čtyř stran. Vlevo dole linka do U s předsazeným ' +
    'soklem (pravé rameno má sokl i za zády). Nahoře dvě stejné řady se zapuštěným soklem vedle sebe: vlevo sokl přes ' +
    'celou délku (všechny boky končí za ním), vpravo mezi krajními boky, které jdou až na zem. Zkus: dvojklik na linku do L, v editoru klikni na sokl a táhni konec na kolmém rameni; odsuň ' +
    'skříňku z konce řady nebo postav ke konci stěnu – sokl se přepočte; výkaz Dílce soklu sečte lišty s pokosy.',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(0, 0), vec(0, H), vec(W, H), vec(W, 0)],
      closed: true,
    });
    kitchen(c);
    line(c, 'Ostrůvek', 'legs', [
      [6600, 3600, 0, 900],
      [7500, 3600, 0, 900],
      [8400, 3600 + 2 * D, 180, 900],
      [7500, 3600 + 2 * D, 180, 900],
    ]);
    line(c, 'Samostatný ostrůvek', 'recessed', [
      [6600, 1500, 0, 900],
      [7500, 1500, 0, 900],
    ]);
    line(c, 'Linka do U', 'flush', [
      [3600, D, 180, 900],
      [2700, D, 180, 900],
      [1800, D, 180, 900],
      [900, D, 180, 900],
      [D, D, 90, 900],
      [3600 - D, D + 900, 270, 900],
    ]);
    // Obě varianty zapuštěného soklu vedle sebe (navrh-nozky 6.1).
    const row = (x: number): Place[] => [0, 900, 1800].map((d) => [x + d, H - D, 0, 900]);
    line(c, 'Sokl přes celou délku', 'recessed', row(200), { ends: 'full' });
    line(c, 'Sokl mezi krajní boky', 'recessed', row(3300), { ends: 'between' });
    c.run('view.setDetail', { viewId: c.viewId, detail: 'fine' });
    const cut = { direction: 'left', purpose: 'furniture', styleId: 'style-furniture', scale: 25 };
    c.run('section.create', { start: vec(6000, 5000), end: vec(9000, 5000), name: 'Ostrůvek', ...cut });
    c.run('schedule.create', { source: 'cabinet-parts', name: 'Dílce soklu' });
  },
};

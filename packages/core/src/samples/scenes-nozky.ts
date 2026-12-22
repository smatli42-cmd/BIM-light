// Testovací scéna soklu na nožkách (docs/navrh-nozky.md, etapa 1): vymyšlená kuchyňská linka od stěny ke stěně
// (vysoká skříň, spodní skříňky, myčka) se společnou soklovou lištou přerušenou u myčky a vedle samostatné
// skříňky – tři druhy soklu, 5 a 6 nožek a nožka před lištou. Jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

const LOW = { height: 870, depth: 560, plinth: 100 };

function cabinet(c: SampleContext, x: number, y: number, name: string, p: Record<string, unknown>): Id {
  const [id] = c.run('cabinet.create', { storeyId: c.storeyId, point: vec(x, y), name, ...LOW, ...p });
  return id as Id;
}

/** Linka 3600 mm: líc horní stěny y = 3000, zády ke stěně. */
function kitchen(c: SampleContext) {
  const y = 3000 - LOW.depth;
  const tall = cabinet(c, 0, y, 'Potravinová skříň', { width: 600, height: 2100, doors: 1, shelves: 4 });
  const base = cabinet(c, 600, y, 'Spodní skříňka', { width: 600, doors: 1, shelves: 1 });
  const dish = cabinet(c, 1200, y, 'Skříňka s myčkou', { width: 636, plinth: 0 });
  const wide = cabinet(c, 1836, y, 'Spodní skříňka', { width: 900, doors: 2, shelves: 1 });
  const last = cabinet(c, 2736, y, 'Rohová skříňka', { width: 864, doors: 0, shelves: 1 });
  c.run('item.place', { template: 'dishwasher', mount: { kind: 'slot', cabinetId: dish, path: [] } });
  const members = [tall, base, dish, wide, last];
  const [id] = c.run('assembly.create', { memberIds: members, name: 'Linka na nožkách' });
  c.run('assembly.setPlinthStyle', { id, style: 'legs', height: 100 });
  c.run('assembly.addSharedPart', { assemblyId: id, kind: 'plinth', name: 'Soklová lišta' });
}

/** Kolmá linka u pravé stěny (čelem doleva): její lišta se s první sejde v rohu na pokos. */
function corner(c: SampleContext) {
  const p = { width: 600, doors: 1, shelves: 1, angle: 270 };
  const members = [2440, 1840].map((y) => cabinet(c, 3600 - LOW.depth, y, 'Skříňka u stěny', p));
  const [id] = c.run('assembly.create', { memberIds: members, name: 'Linka v rohu' });
  c.run('assembly.setPlinthStyle', { id, style: 'legs', height: 100 });
  c.run('assembly.addSharedPart', { assemblyId: id, kind: 'plinth', name: 'Soklová lišta', returns: 'none' });
}

/** Samostatné skříňky: tři druhy soklu, 6 nožek a nožka před lištou (nález s opravou). */
function singles(c: SampleContext) {
  const one = { width: 600, doors: 1, shelves: 1 };
  cabinet(c, 0, 0, 'Na nožkách', { ...one, plinthStyle: 'legs' });
  cabinet(c, 800, 0, 'Zapuštěný sokl', one);
  cabinet(c, 1600, 0, 'Předsazený sokl', { ...one, plinthStyle: 'flush' });
  cabinet(c, 0, -1400, 'Široká – 6 nožek', { ...one, width: 1200, doors: 2, plinthStyle: 'legs' });
  const bad = { ...one, plinthStyle: 'legs', legs: { front: 30 } };
  cabinet(c, 1600, -1400, 'Nožka před soklem', bad);
}

export const NOZKY_SCENE: Sample = {
  key: 'nozky',
  title: 'Sokl na nožkách – kuchyňská linka s lištou přerušenou u myčky, počet nožek, tři druhy soklu',
  kind: 'scena',
  date: '2026-12-22',
  description:
    'Linka 3600 mm na nožkách (vymyšlené rozměry): potravinová skříň, spodní skříňky a myčka; společná soklová ' +
    'lišta je 50 mm za lícem čel a v šířce myčky se přeruší, v rohu s kolmou linkou se sejde na pokos. Dole samostatné skříňky: na nožkách, zapuštěný ' +
    'a předsazený sokl, šířka 1200 se 6 nožkami a skříňka s nožkou před lištou. Zkus: dvojklik na skříňku ' +
    '„Na nožkách“ – v panelu Sokl změň výšku, počet a zadní nožky; klikni v čele na nožku a táhni ji; ' +
    'u skříňky „Nožka před soklem“ stiskni Opravit. Řez nožkami ukáže nožky, klip a kótu 90–120, výkaz ' +
    'Dílce nábytku sečte nožky a klipy.',
  build(c) {
    // Po směru hodin = vnitřní líc místnosti 3600 × 5400.
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(0, -2400), vec(0, 3000), vec(3600, 3000), vec(3600, -2400)],
      closed: true,
    });
    kitchen(c);
    corner(c);
    singles(c);
    const cut = { direction: 'left', purpose: 'furniture' };
    // Nožky, klip a kóta rozsahu jsou jen v jemné podrobnosti – tu má sada Nábytek.
    const look = { styleId: 'style-furniture', scale: 25 };
    c.run('section.create', {
      ...{ start: vec(50, 700), end: vec(50, -200), name: 'Řez nožkami', ...cut, ...look },
    });
    c.run('view.setDetail', { viewId: c.viewId, detail: 'fine' });
    c.run('section.create', { start: vec(0, 1800), end: vec(3600, 1800), name: 'Linka', ...cut });
    c.run('schedule.create', { source: 'cabinet-parts', name: 'Dílce a nožky' });
  },
};

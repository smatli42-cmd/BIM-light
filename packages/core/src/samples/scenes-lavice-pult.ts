// Testovací scéna „lavice, pult a doplňky na bok“ (menu nábytku E3, E4, E6 – STAV-nabytek-atyp): lavice s opěrákem i bez,
// recepční pult, volná deska na podpěrách, police na konzolích, háčky, lišta, zrcadlo a polička na bocích skříně
// z obou stran a stoly se zaoblenou, oválnou a vlastní deskou. Vymyšlené rozměry, jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

type Make = (template: string, x: number, y: number, more: object) => string;

/** Skříň s doplňky na bocích a na příčce. */
function wardrobe(c: SampleContext, make: Make): void {
  const id = make('open-back', 6300, 3582, {
    mark: 'S1',
    name: 'Skříň s doplňky',
    width: 1000,
    height: 2000,
  });
  c.run('cabinet.setKit', { cabinetId: id, depth: 400 });
  const board = (name: string) => c.model.cabinets[id]?.boards.find((b) => b.name === name)?.id;
  const add = (host: string | undefined, side: string, p: object) =>
    c.run('cabinet.addFitting', { cabinetId: id, host, side, ...p });
  add(board('bok levý'), 'left', { kind: 'hook', count: 3, z: 1600 });
  add(board('bok pravý'), 'right', { kind: 'hangerRail', length: 300, z: 1750 });
  c.run('cabinet.addAccessory', {
    ...{ cabinetId: id, kind: 'mirror', host: board('bok pravý'), side: 'right' },
    ...{ width: 300, height: 900, z: 700 },
  });
  c.run('cabinet.addAccessory', {
    ...{ cabinetId: id, kind: 'shelf', host: board('bok levý'), side: 'left', depth: 200, z: 1100 },
  });
}

/** Tři stoly s jiným tvarem desky; druhý a třetí po změně rozměru. */
function tables(c: SampleContext): void {
  const table = (mark: string, x: number, p: object) =>
    c.run('cabinet.createTable', {
      ...{ storeyId: c.storeyId, point: vec(x, -1500), mark, width: 1400, depth: 800, height: 750, ...p },
    })[0];
  table('T1', 300, { shape: 'rounded', radius: 120 });
  const oval = table('T2', 2300, { shape: 'oval', base: 'legs' });
  c.run('cabinet.setTable', { cabinetId: oval, width: 1800 });
  const own = table('T3', 4900, {
    shape: 'contour',
    contour: {
      points: [vec(0, 0), vec(1400, 0), vec(1400, 500), vec(1100, 800), vec(0, 800)],
      bulges: [0, 0, 0.4142, 0, 0],
    },
  });
  c.run('cabinet.setTable', { cabinetId: own, width: 1600, topThickness: 30 });
}

/** Dlouhý stůl s dřevěnými nohami dál od konců než od boků, středním párem nohou a příčným lubem. */
function longTable(c: SampleContext): void {
  const cabinetId = c.run('cabinet.createTable', {
    ...{ storeyId: c.storeyId, point: vec(300, -5100), mark: 'T6', name: 'Dlouhý stůl' },
    ...{ width: 2800, depth: 900, height: 750, template: 'hranol-60x60', inset: 300, insetSide: 60 },
  })[0];
  for (const y of [90, 810]) c.run('cabinet.addTableLeg', { cabinetId, x: 1400, y });
  c.run('cabinet.addTableLeg', { cabinetId, kind: 'rail', x: 1400, y: 450 });
}

/** Stůl na rámu X, kulatý stůl, židle a křeslo pro panel nového menu. */
function seating(c: SampleContext): void {
  const at = { storeyId: c.storeyId };
  const table = (p: object) => c.run('cabinet.createTable', { ...at, height: 750, ...p });
  table({ point: vec(300, -3600), mark: 'T4', width: 1800, depth: 900, basePart: { template: 'x-frame' } });
  table({ point: vec(3000, -3600), mark: 'T5', width: 1100, shape: 'round', base: 'pedestal' });
  c.run('item.place', { ...at, template: 'chair', point: vec(5000, -3000) });
  c.run('item.place', { ...at, template: 'armchair', point: vec(6300, -3000) });
}

export const LAVICE_PULT_SCENE: Sample = {
  key: 'lavice-pult',
  title: 'Lavice, recepční pult, volná deska, stoly a doplňky na boku skříně',
  kind: 'scena',
  date: '2026-12-26',
  description:
    'Lavice L1 s čalouněným sedákem a opěrákem (sed 450), lavice L2 bez opěráku se zásuvkami, recepční pult P1 ' +
    '(práce 750, zvýšená deska 1100, místo na nohy vedle zásuvek), volná deska D1 na podpěrách a police K1 na ' +
    'konzolích. Skříň S1 má na levém boku zvenku háčky a poličku, na pravém věšákovou lištu a zrcadlo. Stoly: T1 ' +
    'zaoblené rohy, T2 ovál rozšířený na 1800, T3 vlastní obrys rozšířený na 1600 – tvar zůstal, T4 na dvou rámech X, T5 kulatý s centrální nohou; vedle židle a křeslo. T6 dlouhý s dřevěnými nohami 300 od konců a 60 od boků, středním párem nohou a příčným lubem: v editoru klikni na nohu. Zkus: Nábytek › ' +
    'Skříně › Lavice nebo Pulty a desky, vyber lavici a změň šířku – sedák i opěrák jdou s ní. AI: „udělej lavici ' +
    '1600 s opěrákem, na bok skříně dej tři háčky“.',
  build(c) {
    c.run('wall.chain', {
      ...{ storeyId: c.storeyId, typeId: c.type('Zdivo 300') },
      points: [vec(0, 0), vec(0, 4000), vec(8200, 4000)],
    });
    const make: Make = (template, x, y, more) =>
      c.run('cabinet.createFromTemplate', {
        ...{ template, storeyId: c.storeyId, point: vec(x, y), ...more },
      })[0] as string;
    make('bench', 400, 3500, { mark: 'L1', width: 1600 });
    make('bench', 2300, 3550, { mark: 'L2', width: 1200, depth: 450, backrest: false, storage: 'drawers' });
    make('shelf-wall', 2300, 3750, { mark: 'K1', width: 1200, elevation: 1400 });
    make('top-supports', 3900, 3300, { mark: 'D1', width: 1700 });
    make('counter', 1200, 900, { mark: 'P1', width: 2200 });
    wardrobe(c, make);
    tables(c);
    seating(c);
    longTable(c);
  },
};

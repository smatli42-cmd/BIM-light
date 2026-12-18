// Testovací scéna vestavných spotřebičů S1–S3 (docs/STAV-nabytek-spotrebice.md): rovná kuchyňská linka u horní
// stěny – skříňka s troubou nad zásuvkou, skříňka pod varnou desku, skříňka pro myčku s integrovaným čelem
// a skříňka se zásuvkami; pracovní deska přes všechny, varná deska s výřezem a samostatná digestoř (bez vazby
// na desku, výška 650 nad pracovní deskou). Trouba jde do skříňky bez cesty – přihrádku vybere jádro. Pohled Linka
// a výkaz Spotřebiče. Jen příkazy z registru, data vymyšlená (výrobce „Výrobce A“).
import { builtinOf } from '../item/template-for.ts';
import { wallNear } from '../cabinet/place.ts';
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

const BOX = { height: 870, depth: 600 };

/** Skříňka zády ke stěně u bodu (bod = střed šířky). */
function base(c: SampleContext, p: Vec2, width: number, plinth = 100): Id {
  const wall = wallNear(c.model, c.storeyId, p, 1000);
  if (!wall) throw new Error('Scéna spotřebiče: chybí stěna u skříňky');
  const [id] = c.run('cabinet.create', {
    wallId: wall.id,
    point: p,
    width,
    plinth,
    ...BOX,
    name: 'Kuchyňská',
  });
  return id as Id;
}

export function applianceKitchen(c: SampleContext) {
  c.run('wall.chain', {
    storeyId: c.storeyId,
    typeId: c.type('Zdivo 300'),
    points: [vec(0, 0), vec(4200, 0), vec(4200, 3200), vec(0, 3200)],
    closed: true,
  });
  // Líc horní stěny y = 2900. Zleva: trouba (600), pod varnou deskou (600), myčka (636), zásuvky (600).
  const oven = base(c, vec(600, 2800), 600);
  const hobBase = base(c, vec(1200, 2800), 600);
  const dish = base(c, vec(1818, 2800), 636, 0);
  const drawers = base(c, vec(2436, 2800), 600);
  c.run('appliance.library', {});
  const types = Object.values(c.model.itemTypes);
  const ovenType = types.find((t) => builtinOf(t.source) === 'oven');
  if (ovenType) c.run('appliance.setType', { typeId: ovenType.id, maker: 'Výrobce A', code: 'BO-600' });
  // Trouba nad zásuvkou (nika 564 × 590), myčka do celé skříňky bez soklu (nika 600 × 834).
  c.run('cabinet.splitSpace', { cabinetId: oven, path: [], dir: 'rows' });
  c.run('cabinet.setSpaceSize', { cabinetId: oven, path: [0], size: 590 });
  c.run('cabinet.setSpace', { cabinetId: oven, path: [1], front: 'drawers', drawers: 1 });
  c.run('item.place', { template: 'oven', mount: { kind: 'slot', cabinetId: oven } });
  c.run('item.place', { template: 'dishwasher', mount: { kind: 'slot', cabinetId: dish, path: [] } });
  c.run('cabinet.setSpace', { cabinetId: hobBase, path: [], front: 'drawers', drawers: 3 });
  c.run('cabinet.setSpace', { cabinetId: drawers, path: [], front: 'drawers', drawers: 3 });
  const [worktop] = c.run('worktop.create', { cabinetIds: [oven, hobBase, dish, drawers] });
  // Varná deska nad skříňkou pod ní (zadní hrana 60 před stěnou); digestoř zády ke stěně, sama o sobě.
  c.run('item.place', { template: 'hob', storeyId: c.storeyId, point: vec(1200, 2840) });
  c.run('item.place', { template: 'hood', storeyId: c.storeyId, point: vec(1200, 2900) });
  return { cabinets: [oven, hobBase, dish, drawers], worktop };
}

export const APPLIANCES_SCENE: Sample = {
  key: 'spotrebice',
  title: 'Spotřebiče S1–S3 – trouba a myčka v přihrádkách, varná deska s výřezem, digestoř, výkaz',
  kind: 'scena',
  date: '2026-12-14',
  description:
    'Kuchyňská linka: trouba nad zásuvkou (typ T1 s výrobcem), myčka s integrovaným čelem, varná deska ' +
    'na pracovní desce s výřezem a samostatná digestoř 650 mm nad pracovní deskou (čárkovaně). Zkus: ' +
    'klikni na troubu – info box ukáže druh, niku a skříň; Duplikovat typ dá troubě ' +
    'vlastní typ T2 k přejmenování; rozšiř skříňku s troubou – objeví se hláška niky; smaž ji – trouba ' +
    'zůstane volně stát s upozorněním. Nástrojem Předmět (trouba) klikni do skříňky – náhled ukáže přihrádku. ' +
    'Posuň varnou desku – výřez jde s ní, digestoř stojí. Pohled Linka: myčka za čelem čárkovaně. ' +
    'Projekt › Výkazy › Spotřebiče.',
  build(c) {
    applianceKitchen(c);
    c.run('section.create', {
      start: vec(200, 1800),
      end: vec(3000, 1800),
      direction: 'left',
      name: 'Linka',
    });
    c.run('schedule.create', { source: 'appliances', name: 'Spotřebiče' });
  },
};

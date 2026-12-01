// Testovací scény schodiště S1 (katalog-schodiste, 2026-12-01): místnost 7 × 4 m, 2.NP se ŽB stropem 250
// a otvorem nad schodištěm; rovné jednoramenné a dvouramenné U s podestou z 1.NP do 2.NP. V S1 je schodiště
// vidět jen ve 3D (kresba v půdorysu, nástroj a info box v S2). Jen příkazy z registru, data vymyšlená.
import { vec } from '../geometry/index.ts';
import { rect } from './scene-helpers.ts';
import type { Sample, SampleContext } from './types.ts';

/** Místnost, 2.NP a strop nad 1.NP s otvorem `hole`; vrátí id 2.NP. */
function room(c: SampleContext, hole: ReturnType<typeof vec>[]): string {
  rect(c, 'Zdivo 300', 7000, 4000);
  const [upper = ''] = c.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  c.run('slab.create', {
    storeyId: upper,
    typeId: c.slabType('ŽB strop 250'),
    rect: { a: vec(0, 0), b: vec(7000, 4000) },
    topOffset: 0,
  });
  c.run('slabOpening.create', { storeyId: upper, outline: hole });
  return upper;
}

const TRY =
  'Zkus: 1) Přepni na 3D (ŽB monolitická deska 150, stupně 18 × 166,7/296). 2) Kontroly ČSN přes AI / konzoli: ' +
  "__bim.query('stair.list', {}) – checks (2h + b, výška stupně, sklon, stupňů v rameni, šířka ramene, podchodná " +
  "výška) a label. 3) __bim.run('stair.update', { stairId, width: 800 }) – výstraha šířky ramene (RD nejméně " +
  "900), Ctrl+Z vrátí. 4) __bim.run('storey.update', …) s jinou výškou 2.NP – stupně se přepočítají. " +
  'Kresba v půdorysu, nástroj a info box přijdou v etapě S2.';

export const STAIR_STRAIGHT_SCENE: Sample = {
  key: 'schodiste-rovne',
  title: 'Schodiště S1 – rovné jednoramenné z 1.NP do 2.NP, výpočet a kontroly ČSN',
  kind: 'scena',
  date: '2026-12-01',
  description:
    'Rovné schodiště šířky 1000 podél stěny, výška z 1.NP do 2.NP (3000), typ „Schodiště 170/290“; ve stropě ' +
    `otvor, aby vyšla podchodná výška. ${TRY}`,
  build(c) {
    room(c, [vec(1400, 350), vec(6100, 350), vec(6100, 1450), vec(1400, 1450)]);
    c.run('stair.createPreset', {
      storeyId: c.storeyId,
      shape: 'straight',
      origin: vec(900, 900),
      width: 1000,
    });
  },
};

export const STAIR_U_SCENE: Sample = {
  key: 'schodiste-u',
  title: 'Schodiště S1 – dvouramenné lomené s podestou (U), výpočet a kontroly ČSN',
  kind: 'scena',
  date: '2026-12-01',
  description:
    'Dvouramenné schodiště s podestou a zrcadlem 100, ramena 9 + 9 stupňů, šířka 1000, z 1.NP do 2.NP; otvor ' +
    `ve stropě do L nad horním ramenem a podestou. ${TRY}`,
  build(c) {
    const hole = [
      vec(1350, 350),
      vec(4250, 350),
      vec(4250, 2550),
      vec(700, 2550),
      vec(700, 1450),
      vec(1350, 1450),
    ];
    room(c, hole);
    c.run('stair.createPreset', {
      storeyId: c.storeyId,
      shape: 'U-landing',
      origin: vec(900, 900),
      direction: 0,
      turn: 'left',
      width: 1000,
      gap: 100,
    });
  },
};

// Testovací scény schodiště S2 (katalog-schodiste 19–26, 2026-12-01): kresba v půdorysu podle ČSN 01 3420
// a otvor ve stropě ze schodiště. Jen příkazy z registru, data vymyšlená.
import { vec } from '../geometry/index.ts';
import { stairRoom } from './scenes-schodiste.ts';
import type { Sample } from './types.ts';

export const STAIR_PLAN_SCENE: Sample = {
  key: 'schodiste-pudorys',
  title: 'Schodiště S2 – kresba v půdorysu (ČSN 01 3420): zlom v rovině řezu, výstupní čára, popis, čísla',
  kind: 'scena',
  date: '2026-12-01',
  description:
    'Schodiště do L s podestou z 1.NP do 2.NP, půdorys 1.NP v jemné podrobnosti. Zkus: 1) 1.NP – část pod ' +
    'rovinou řezu plně, nad ní čárkovaně, dvojitá šikmá čára řezu (30°), výstupní čára s kroužkem na první ' +
    'podstupnici a šipkou na výstupu, popis „18 × 166,7/296“, čísla stupňů. 2) Přepni podrobnost (Zobrazení ⋯) ' +
    '– střední bez čísel, hrubá bez popisu. 3) 2.NP – celé schodiště plně pod podlahou a otvor ve stropě. ' +
    "4) Konzole: __bim.run('stairType.update', { typeId, plan: { show: 'below', cutLine: 'single', cutAngle: 45 } }) " +
    '– jen část pod rovinou a jednoduchá čára řezu; Ctrl+Z vrátí. 5) Řez A podél prvního ramene – zuby stupňů ' +
    'a deska ramene v řezu, druhé rameno v pohledu.',
  build(c) {
    stairRoom(c);
    c.run('stair.createPreset', {
      storeyId: c.storeyId,
      shape: 'L-landing',
      origin: vec(900, 900),
      direction: 0,
      turn: 'left',
      width: 1000,
    });
    c.run('view.setDetail', { viewId: c.viewId, detail: 'fine' });
    c.run('section.create', { start: vec(-500, 900), end: vec(7500, 900), direction: 'left' });
  },
};

export const STAIR_HOLE_SCENE: Sample = {
  key: 'schodiste-otvor',
  title: 'Schodiště S2 – otvor ve stropě vyřízne schodiště samo, podchodná výška, zámek ruční úpravy',
  kind: 'scena',
  date: '2026-12-01',
  description:
    'Dvouramenné schodiště U pod ŽB stropem 2.NP. Otvor ve stropě vyřízlo schodiště tam, kde by podchodná výška ' +
    '(1500 + 750 / cos α, ČSN 73 4130) nevyšla – obrys bez úhlopříček (ČSN 01 3420). Zkus: 1) 2.NP – otvor ' +
    "nad horním ramenem a podestou. 2) Konzole: __bim.run('stair.update', { stairId, width: 1200 }) – otvor se " +
    'přepočítá. 3) Vyber otvor v 2.NP a posuň uzel obrysu – otvor se zamkne (dál se nemění) a ' +
    "__bim.query('stair.list', {}) hlásí podchodnou výšku. 4) 3D – schodiště prochází otvorem.",
  build(c) {
    stairRoom(c);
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

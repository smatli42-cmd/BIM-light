// Testovací scéna – zabíhavé stupně (S4a): do L, do U, trojramenné s podestou v prvním a zabíhavými stupni
// ve druhém lomu a ocelové do L s bočními schodnicemi, každé se zábradlím po obou stranách. Jen příkazy
// z registru, data vymyšlená.
import { vec } from '../geometry/index.ts';
import type { Sample } from './types.ts';

export const STAIR_WINDERS_SCENE: Sample = {
  key: 'schodiste-zabihave',
  title: 'Schodiště se zabíhavými stupni – do L, do U, podesta a zabíhavé na různých lomech, ocelové',
  kind: 'scena',
  date: '2026-12-04',
  description:
    'Čtyři schodiště z 1.NP do 2.NP: do L a do U se zabíhavými stupni, trojramenné s podestou v prvním lomu ' +
    'a zabíhavými stupni ve druhém, ocelové do L s bočními schodnicemi (metoda rozvinutí). Zkus: 1) Půdorys ' +
    '1.NP v jemné podrobnosti – kosé stupně, výstupní čára s obloukem v lomu, čísla stupňů, zlom v rovině ' +
    'řezu. 2) Vyber schodiště – Kontrola ČSN ukáže nejužší zabíhavý stupeň (nejméně 130); ve Výstupní čáře ' +
    'přepni Lom 1 / Lom 2 (podesta / zabíhavé) a Vyrovnání stupňů. 3) 3D a řez A – kosé stupně, zábradlí sleduje okraj. ' +
    '4) Nástroj Schodiště (Shift+S) › Předvolba › do L / do U se zabíhavými stupni.',
  build(c) {
    c.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const sid = c.storeyId;
    // Stěna za nástupy schodišť (líc 50 mm od okraje ramen).
    c.line(vec(-1000, -700), vec(19000, -700));
    c.run('stair.createPreset', { storeyId: sid, shape: 'L-winders', origin: vec(0, 0), railings: 'both' });
    c.run('stair.createPreset', {
      storeyId: sid,
      shape: 'U-winders',
      origin: vec(5000, 0),
      gap: 200,
      railings: 'both',
    });
    c.run('stair.create', {
      storeyId: sid,
      points: [vec(10000, 0), vec(12600, 0), vec(12600, 2400), vec(10000, 2400)],
      corners: ['landing', 'winders'],
      railings: 'both',
    });
    const [typeId] = c.run('stairType.create', { from: 'bocni-schodnice' });
    c.run('stair.createPreset', {
      storeyId: sid,
      shape: 'L-winders',
      origin: vec(15000, 0),
      typeId,
      winderMethod: 'developed',
      railings: 'both',
    });
    c.run('view.setDetail', { viewId: c.viewId, detail: 'fine' });
    c.run('section.create', { start: vec(-1000, 800), end: vec(19000, 800), direction: 'left' });
  },
};

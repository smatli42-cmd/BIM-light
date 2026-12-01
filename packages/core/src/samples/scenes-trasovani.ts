// Testovací scéna k připomínce uživatele 2026-12-01 (trasování): pod 1.NP je 1.PP s jiným půdorysem – sklep
// se třemi místnostmi, příčkami a deskou světlíku. V 1.NP jsou jen dvě stěny; zbytek se dokreslí podle šedého odkazu
// s přichytáváním k rohům a lícům stěn sklepa. Vymyšlený domek. Jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import type { Sample } from './types.ts';

export const TRACE_SCENE: Sample = {
  key: 'trasovani',
  title: 'Trasování podlaží (šedý odkaz, přichytávání)',
  kind: 'scena',
  date: '2026-12-01',
  description:
    'Aktivní je 1.NP (jen dvě stěny), pod ním 1.PP se sklepem. Zapni Trasování (Shift+F2 nebo ikona ve ' +
    'spodní liště): sklep se ukáže šedě, výplně světle šedě, bez šraf. Nakresli stěnu (W) – kurzor se ' +
    'přichytí k rohům, lícům, osám a středům stěn sklepa i k rohu desky, popisek končí „· odkaz“. Prvky ' +
    'odkazu nejde vybrat. V nabídce „Níž · 1.PP“ zkus intenzitu (odstín šedi), přichytávání k prvkům odkazu ' +
    'vypni / zapni, ⇄ prohodí odkaz s aktivním. Obnov stránku (F5): trasování zůstane zapnuté.',
  build(c) {
    const [pp] = c.run('storey.insert', { storeyId: c.storeyId, where: 'below', height: 2700 });
    if (!pp) return;
    const height = (storeyId: string, value: number) => ({
      baseStoreyId: storeyId,
      baseOffset: 0,
      top: { kind: 'height', value },
    });
    c.run('wall.chain', {
      storeyId: pp,
      typeId: c.type('Zdivo 300'),
      points: [vec(0, 0), vec(10000, 0), vec(10000, 8000), vec(0, 8000)],
      closed: true,
      height: height(pp, 2700),
    });
    const inner = (a: { x: number; y: number }, b: { x: number; y: number }) =>
      c.run('wall.create', {
        storeyId: pp,
        typeId: c.type('Příčka 125'),
        path: { kind: 'line', start: a, end: b },
        height: height(pp, 2700),
        autoConnect: true,
      });
    inner(vec(4000, 0), vec(4000, 8000));
    inner(vec(4000, 4500), vec(10000, 4500));
    c.run('room.create', { storeyId: pp, point: vec(2000, 4000), name: 'Sklep' });
    c.run('room.create', { storeyId: pp, point: vec(7000, 2000), name: 'Kotelna' });
    c.run('room.create', { storeyId: pp, point: vec(7000, 6000), name: 'Prádelna' });
    // Deska světlíku před kotelnou: roh a hrany desky odkazu jsou také body přichycení.
    const rect = { a: vec(10300, 1500), b: vec(11800, 3500) };
    c.run('slab.create', { storeyId: pp, typeId: c.slabType('ŽB strop 250'), rect });
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(0, 8000), vec(0, 0), vec(6000, 0)],
      height: height(c.storeyId, 3000),
    });
  },
};

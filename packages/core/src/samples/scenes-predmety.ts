// Testovací scéna volného nábytku P1 (docs/navrh-volny-nabytek.md, STAV-predmety): jeden velký pokoj (obývák, jídelna, spaní).
// Pohovka rovná u stěny, jídelní stůl se 4 židlemi, druhý kus stolu delší se 6 židlemi (parametry u kusu),
// postel 1600 zády ke stěně, samostatná židle s područkami zrcadlově; pohled na pohovku a řez přes stůl.
// Jen příkazy z registru, data vymyšlená.
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

function flat(c: SampleContext) {
  const typeId = c.type('Zdivo 300');
  c.run('wall.chain', {
    storeyId: c.storeyId,
    typeId,
    points: [vec(0, 0), vec(9000, 0), vec(9000, 6000), vec(0, 6000)],
    closed: true,
  });
}

export const ITEMS_SCENE: Sample = {
  key: 'predmety',
  title: 'Volný nábytek P1 – židle, stůl, pohovka a postel jako předměty se značkou ve 3 podrobnostech',
  kind: 'scena',
  date: '2026-12-12',
  description:
    'Velký pokoj s obývákem, jídelnou a ložnicí (zapni ?flags=predmety). Pohovka 2200 u horní stěny, jídelní stůl S1 se 4 ' +
    'židlemi a jeho delší kus se 6 židlemi (rozměry jsou u kusu, typ zůstává), postel 1600 zády ke stěně ' +
    'vpravo, židle s područkami zrcadlově. Zkus: Zobrazení › podrobnost hrubá / střední / jemná (obrys → ' +
    'značka → nohy čárkovaně, dělení sedáků, přehyb přikrývky); klikni na předmět – info box ukáže typ a ' +
    'rozměry kusu; nástroj Předmět vloží další kus; Pohled na pohovku a Řez přes stůl ukážou značky ' +
    'zepředu a z boku; &3d ukáže tělesa.',
  build(c) {
    flat(c);
    const at = (x: number, y: number) => ({ storeyId: c.storeyId, point: vec(x, y) });
    // Pohovka zády k horní stěně (líc 5700 – stěny jdou dovnitř obrysu), čelem dolů.
    c.run('item.place', { template: 'sofa', ...at(3000, 5700), params: { width: 2200 } });
    c.run('item.place', { template: 'table', ...at(1500, 2400) });
    c.run('item.place', { template: 'table', ...at(4100, 2400), params: { width: 2000, chairs: 6 } });
    // Postel hlavou k pravé stěně (líc 8700) – natočení −90° = čelo k −x.
    c.run('item.place', { template: 'bed', ...at(8700, 3000), rotation: -90 });
    c.run('item.place', { template: 'chair', ...at(5000, 5700), mirrored: true, params: { arms: true } });
    c.run('section.create', {
      start: vec(1000, 3000),
      end: vec(5000, 3000),
      direction: 'left',
      name: 'Pohled na pohovku',
    });
    c.run('section.create', {
      start: vec(4100, 500),
      end: vec(4100, 3000),
      direction: 'left',
      kind: 'section',
      name: 'Řez přes stůl',
    });
  },
};

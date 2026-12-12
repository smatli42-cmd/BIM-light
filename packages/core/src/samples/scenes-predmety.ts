// Testovací scéna volného nábytku P1 + P2 (docs/navrh-volny-nabytek.md, STAV-predmety): jeden velký pokoj
// (obývák, jídelna, spaní). Pohovka rovná u stěny s křeslem a konferenčním stolkem (vlastní oválná značka typu),
// TV stolek, jídelní stůl se 4 židlemi, druhý kus stolu delší se 6 židlemi (parametry u kusu), postel 1600 zády
// ke stěně s nočními stolky, komoda, židle s područkami zrcadlově; pohled na pohovku a řez přes stůl kreslí
// tělesa. Jen příkazy z registru, data vymyšlená.
import type { SymbolShape } from '../item/types.ts';
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

type At = (x: number, y: number) => { storeyId: string; point: { x: number; y: number } };

/** Oválná deska 1000 × 600 (dva půlkruhy a dvě rovné hrany) a váza uprostřed jako výplň. */
const OVAL: SymbolShape[] = [
  { kind: 'arc', center: vec(300, 300), r: 300, from: 90, to: 270, role: 'outline' },
  { kind: 'arc', center: vec(700, 300), r: 300, from: -90, to: 90, role: 'outline' },
  { kind: 'line', points: [vec(300, 0), vec(700, 0)], closed: false, role: 'outline' },
  { kind: 'line', points: [vec(300, 600), vec(700, 600)], closed: false, role: 'outline' },
  { kind: 'fill', points: [vec(450, 250), vec(550, 250), vec(550, 350), vec(450, 350)] },
];

function living(c: SampleContext, at: At) {
  c.run('item.place', { template: 'armchair', ...at(5900, 5700) });
  const [table] = c.run('item.place', { template: 'coffeeTable', ...at(3000, 4400) });
  const typeId = c.model.items[table as string]?.typeId as string;
  for (const detail of ['medium', 'fine'])
    c.run('itemType.setSymbol', { typeId, detail, shapes: OVAL, width: 1000, depth: 600 });
  // TV stolek u levé stěny (líc 300), čelem do pokoje (+x).
  c.run('item.place', { template: 'tvStand', ...at(300, 4800), rotation: 90 });
}

function bedroom(c: SampleContext, at: At) {
  // Postel hlavou k pravé stěně (líc 8700) – natočení −90° = čelo k −x; noční stolky po stranách.
  c.run('item.place', { template: 'bed', ...at(8700, 3000), rotation: -90 });
  for (const y of [1800, 4200])
    c.run('item.place', { template: 'nightstand', ...at(8700, y), rotation: -90 });
  // Komoda u dolní stěny (líc 300), čelem nahoru (+y).
  c.run('item.place', { template: 'dresser', ...at(7000, 300), rotation: 180 });
}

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
  title: 'Volný nábytek – předměty se značkou ve 3 podrobnostech, pohled a řez z těles, vlastní značka typu',
  kind: 'scena',
  date: '2026-12-12',
  description:
    'Velký pokoj s obývákem, jídelnou a ložnicí (zapni ?flags=predmety). Pohovka 2200 u horní stěny s křeslem, ' +
    'konferenčním stolkem a TV stolkem, jídelní stůl S1 se 4 ' +
    'židlemi a jeho delší kus se 6 židlemi (rozměry jsou u kusu, typ zůstává), postel 1600 zády ke stěně ' +
    'vpravo s nočními stolky, komoda, židle s područkami zrcadlově. Zkus: Zobrazení › podrobnost hrubá / střední / jemná (obrys → ' +
    'značka → nohy čárkovaně, dělení sedáků, přehyb přikrývky); klikni na předmět – info box ukáže typ a ' +
    'rozměry kusu, Upravit značku… otevře editor značky typu (konferenční stolek má vlastní oválnou značku); ' +
    'nástroj Předmět vloží další kus (11 šablon); Pohled na pohovku a Řez přes stůl kreslí tělesa předmětů; ' +
    '&3d ukáže tělesa.',
  build(c) {
    flat(c);
    const at = (x: number, y: number) => ({ storeyId: c.storeyId, point: vec(x, y) });
    // Pohovka zády k horní stěně (líc 5700 – stěny jdou dovnitř obrysu), čelem dolů.
    c.run('item.place', { template: 'sofa', ...at(3000, 5700), params: { width: 2200 } });
    c.run('item.place', { template: 'table', ...at(1500, 2400) });
    c.run('item.place', { template: 'table', ...at(4100, 2400), params: { width: 2000, chairs: 6 } });
    living(c, at);
    bedroom(c, at);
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

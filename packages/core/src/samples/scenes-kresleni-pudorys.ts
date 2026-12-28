// Testovací scéna RK7 (docs/standard-rucni-kresleni.md 2.6, 2.8, 2.9): kresba, texty, značka a střecha na přesné
// míry od stěn, řada dlaždic a příček k rozmístění a texty dvou velikostí ke srovnání účařím. Vymyšlené rozměry.
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

const ring = (x0: number, y0: number, x1: number, y1: number) => ({
  points: [vec(x0, y0), vec(x1, y0), vec(x1, y1), vec(x0, y1)],
  bulges: [0, 0, 0, 0],
  closed: true,
});

/** Místnost 8 × 5 m (vnitřní líce od 0,0) a v ní kresba 850 mm od levé nebo spodní stěny. */
function roomWithDrafts(c: SampleContext) {
  const st = { storeyId: c.storeyId };
  const points = [vec(0, 0), vec(0, 5000), vec(8000, 5000), vec(8000, 0)];
  c.run('wall.chain', { ...st, typeId: c.type('Zdivo 300'), points, closed: true });
  const draw = (shape: object, extra: object = {}) => c.run('draft.create', { ...st, shape, ...extra });
  draw({ kind: 'line', a: vec(3000, 850), b: vec(7000, 850) }, { pen: 3 });
  draw({ kind: 'polyline', path: ring(850, 1500, 2050, 2700) }, { pen: 2 });
  draw({ kind: 'text', at: vec(850, 4000), text: 'Kuchyň', height: 5 });
  draw({ kind: 'text', at: vec(3200, 4180), text: 'jídelní kout', height: 2.5 });
  draw({ kind: 'line', a: vec(5200, 4000), b: vec(7600, 4000) }, { pen: 1 });
  const [blockId] = c.run('block.create', { name: 'Květináč', purpose: 'symbol', units: 'model' });
  c.run('draft.create', { blockId, shape: { kind: 'circle', center: vec(0, 0), radius: 300 }, pen: 1 });
  c.run('symbol.place', { ...st, blockId, at: vec(3500, 2000) });
}

/** Pod domem řada pěti dlaždic 600 × 600 s různými mezerami a čtyři příčky 100 mm. */
function rows(c: SampleContext) {
  const st = { storeyId: c.storeyId };
  for (const x of [0, 700, 2400, 3300, 5400])
    c.run('draft.create', {
      ...st,
      shape: { kind: 'polyline', path: ring(x, -3000, x + 600, -2400) },
      pen: 2,
    });
  for (const x of [0, 900, 3100, 6000])
    c.run('wall.chain', { ...st, typeId: c.type('Zdivo 300'), points: [vec(x, -6500), vec(x, -4500)] });
}

/** Přístřešek 850 mm od pravé stěny domu. */
function carport(c: SampleContext) {
  const typeId = Object.values(c.model.roofTypes).find((t) => t.mark === 'R1')?.id ?? '';
  c.run('roof.create', {
    ...{ storeyId: c.storeyId, typeId, shape: 'shed', slope: 5, refOffset: 2400, overhang: 0 },
    rect: { a: vec(9150, 0), b: vec(12150, 5000) },
  });
}

export const PLAN_DRAWING_SCENE: Sample = {
  key: 'kresleni-pudorys',
  title: 'Kreslení v půdorysu: čísla u kresby, Rozmístit, účaří',
  kind: 'scena',
  date: '2026-12-28',
  description:
    'Zkus (adresa s ?flags=kresleni-pudorys): klikni na čáru v místnosti – modré číslo 850 ke stěně přepiš na ' +
    '1000 a Enter, čára se posune o 150. Stejně text, obdélník, značka a střecha přístřešku vpravo. Tahem ' +
    'rámečku vyber pět dlaždic pod domem a dej Pole ▾ › Rozmístit rovnoměrně: krajní stojí, mezery jsou stejné. ' +
    'Totéž se čtyřmi příčkami. Text „jídelní kout“ táhni k textu „Kuchyň“ nebo na čáru vpravo – chytí se účařím.',
  build(c) {
    roomWithDrafts(c);
    rows(c);
    carport(c);
  },
};

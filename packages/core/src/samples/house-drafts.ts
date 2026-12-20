// 2D kresba v ukázkovém domě (základ 22, docs/STAV-kresba-2d.md): v půdorysu 1.NP dlažba terasy před domem
// (šrafa s ostrůvkem pro strom), obruba terasy a čerchovaná osa vstupu; jen příkazy draft.create.
import { vec } from '../geometry/index.ts';
import type { SampleContext } from './types.ts';

const ring = (x0: number, y0: number, x1: number, y1: number) => ({
  points: [vec(x0, y0), vec(x1, y0), vec(x1, y1), vec(x0, y1)],
  bulges: [0, 0, 0, 0],
  closed: true,
});

export function houseDrafts(c: SampleContext, W: number) {
  const st = { storeyId: c.storeyId };
  // Terasa 6 × 2,5 m před jižní stěnou: šrafa dlažby, otvor pro strom (kruhový ostrůvek dvěma oblouky).
  const tree = { points: [vec(4200, -1700), vec(5000, -1700)], bulges: [1, 1], closed: true };
  c.run('draft.create', {
    ...st,
    shape: {
      kind: 'hatch',
      boundary: ring(1000, -3000, 7000, -500),
      holes: [tree],
      hatchId: 'hatch.dilce',
      hatchPen: 1,
      fillColor: null,
      outline: true,
    },
    pen: 2,
  });
  c.run('draft.create', {
    ...st,
    shape: { kind: 'circle', center: vec(4600, -1700), radius: 600 },
    pen: 1,
    lineType: 'dashed',
  });
  // Značka 2D (návrh Značky 2D, Z1): strom ø 1,2 m v ostrůvku, skupina anotací Štafáž (Projekt ji skryje).
  const [strom] = c.run('block.create', {
    name: 'Strom – shora',
    purpose: 'symbol',
    units: 'model',
    category: 'sc-vegetation',
    direction: 'top',
  });
  c.run('draft.create', {
    blockId: strom,
    shape: { kind: 'circle', center: vec(0, 0), radius: 550 },
    pen: 1,
  });
  c.run('symbol.place', { ...st, blockId: strom, at: vec(4600, -1700) });
  // Osa vstupu (čerchovaná) přes celou šířku domu.
  c.run('draft.create', {
    ...st,
    shape: { kind: 'line', a: vec(-1000, -1750), b: vec(W + 1000, -1750) },
    pen: 1,
    lineType: 'dash-dot',
  });
}

import { describe, expect, it } from 'vitest';
import { compareOutlines, type CmpDrawingOutline, type CmpModelPart } from './compare.ts';

const P = 'navrh-pdf-podklad 6.2 / PM4';
const rect = (x0: number, y0: number, x1: number, y1: number) => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];
const part = (partId: string, r: number[][], hidden?: boolean): CmpModelPart => ({
  partId,
  name: partId,
  points: r,
  ...(hidden ? { hidden } : {}),
});
const MODEL = [
  part('deska', rect(0, 725, 3000, 750)),
  part('bok levý', rect(0, 0, 18, 725)),
  part('bok pravý', rect(2982, 0, 3000, 725)),
  part('zadní', rect(0, 0, 3000, 700), true),
];
const DRAWING: CmpDrawingOutline[] = [
  { id: 1, points: rect(0, 725, 3000, 750) },
  { id: 2, points: rect(0, 0, 18, 725) },
  { id: 3, points: rect(2982, 0, 3000, 725) },
];

describe(`${P}: compareOutlines`, () => {
  it(`${P}: shodné obrysy – odchylka 0, nic nechybí, zakrytý díl se nepočítá`, () => {
    const r = compareOutlines(MODEL, DRAWING, { view: 'front' });
    expect(r.match).toBe(true);
    expect(r.maxDev).toBe(0);
    expect(r.pairs.map((p) => [p.partId, p.outlineId])).toEqual(
      expect.arrayContaining([
        ['deska', 1],
        ['bok levý', 2],
      ]),
    );
    expect(r.pairs[0]).toMatchObject({ width: [3000, 3000], height: [25, 25] });
    expect(r.worst).toBeNull();
  });

  it(`${P}: posunutý bok – hlášený směr, velikost a hrana výkresu; ostatní díly drží posun 0`, () => {
    const moved = MODEL.map((p) => (p.partId === 'bok levý' ? part('bok levý', rect(-40, 0, -22, 725)) : p));
    const r = compareOutlines(moved, DRAWING, { view: 'front' });
    expect(r.shift).toEqual([0, 0]);
    expect(r.match).toBe(false);
    expect(r.worst).toMatch(/^bok levý vlevo 40 mm \(hrana \d\)$/);
    expect(r.pairs.find((p) => p.partId === 'bok levý')).toMatchObject({ maxDev: 40, move: [40, 0] });
    expect(r.pairs.filter((p) => 'move' in p)).toHaveLength(1);
  });

  it(`${P}: v půdorysu je druhá osa hloubka – posun slovy vzadu / vpředu, ne nahoru / dolů`, () => {
    const plan = [part('deska', rect(0, 0, 3000, 800)), part('lamela', rect(100, 100, 120, 140))];
    const dwg = [
      { id: 1, points: rect(0, 0, 3000, 800) },
      { id: 2, points: rect(100, 140, 120, 180) },
    ];
    expect(compareOutlines(plan, dwg, { view: 'plan' }).worst).toMatch(/^lamela vpředu 40 mm/);
    expect(compareOutlines(plan, dwg, { view: 'front' }).worst).toMatch(/^lamela dolů 40 mm/);
  });

  it(`${P}: obrys výkresu bez bodů se nepáruje a nerozbije výsledek (žádné NaN)`, () => {
    const r = compareOutlines(MODEL, [...DRAWING, { id: 9, points: [] }], { view: 'front' });
    expect(r.match).toBe(true);
    expect(JSON.stringify(r)).not.toMatch(/NaN|null,null|Infinity/);
  });

  it(`${P}: výkres posunutý celý (jiný počátek rámce) – align auto ho srovná, frame ne`, () => {
    const off = DRAWING.map((d) => ({
      ...d,
      points: d.points.map(([x, y]) => [(x ?? 0) + 500, (y ?? 0) - 100]),
    }));
    expect(compareOutlines(MODEL, off, { view: 'front' })).toMatchObject({ match: true, shift: [-500, 100] });
    expect(compareOutlines(MODEL, off, { view: 'front', align: 'frame' }).match).toBe(false);
  });

  it(`${P}: chybějící díl v modelu je missing, díl navíc je extra; oblouk výkresu se porovná po křivce`, () => {
    const r = compareOutlines(MODEL.slice(0, 2), DRAWING, { view: 'front' });
    expect(r.missing).toEqual([{ outlineId: 3, size: '18 × 725', at: [2991, 362.5] }]);
    const arc: CmpDrawingOutline = {
      id: 9,
      points: [
        [0, 0],
        [100, 0],
        [100, 100],
      ],
      bulges: [0, 0, 0.4142],
    };
    const tri = compareOutlines(
      [
        part('roh', [
          [0, 0],
          [100, 0],
          [100, 100],
        ]),
      ],
      [arc],
      { view: 'plan' },
    );
    expect(tri.pairs[0]?.maxDev).toBeGreaterThan(10);
    expect(
      compareOutlines([...MODEL, part('police', rect(18, 300, 2982, 318))], DRAWING, { view: 'front' }).extra,
    ).toEqual([{ partId: 'police', name: 'police', size: '2964 × 18', at: [1500, 309] }]);
  });
});

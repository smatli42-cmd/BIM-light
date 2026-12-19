// Porovnání model × výkres po testu obslužného pultu (fronta-nalezu-2 PM5-11, PM5-12, PK-4): srovnání podle
// největších dílů (lamely nepřehlasují desku), viditelné kusy dílu zvlášť a výpis chybějících obrysů jen
// v ploše prvku a s limitem. Vymyšlené obdélníky v mm.
import { describe, expect, it } from 'vitest';
import { compareOutlines, type CmpDrawingOutline, type CmpModelPart } from './compare.ts';

const P = 'fronta-nalezu-2';
const rect = (x0: number, y0: number, x1: number, y1: number) => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];
const part = (name: string, r: number[]): CmpModelPart => ({
  partId: name,
  name,
  points: rect(r[0]!, r[1]!, r[2]!, r[3]!),
});
const outline = (id: number, r: number[], dx = 0): CmpDrawingOutline => ({
  id,
  points: rect(r[0]! + dx, r[1]!, r[2]! + dx, r[3]!),
});
const DESK = [0, 0, 3000, 700];
const slat = (i: number) => [160 + i * 200, -40, 180 + i * 200, 0];
const SLATS = Array.from({ length: 14 }, (_, i) => slat(i));
const model = [part('deska', DESK), ...SLATS.map((s, i) => part(`lamela ${i + 1}`, s))];

describe(`${P}: srovnání a výpis pdf_compare`, () => {
  it(`${P} PM5-11: lamely výkresu o 20 mm vedle – deska sedí, hlášené jsou lamely, ne posun celku`, () => {
    // 14 lamel proti 1 desce: medián všech párů posunul celý pohled o 20 mm a deska pak „nesedí“.
    const drawing = [outline(1, DESK), ...SLATS.map((s, i) => outline(i + 2, s, 20))];
    const r = compareOutlines(model, drawing, { view: 'plan' });
    expect(r.shift).toEqual([0, 0]);
    expect(r.pairs.find((p) => p.name === 'deska')?.ok).toBe(true);
    expect(r.match).toBe(false);
  });

  it(`${P} PM5-11: navíc obrys stejné velikosti jako deska (police jinde) – srovná se podle desky na místě`, () => {
    const drawing = [
      outline(1, [0, 900, 3000, 1600]),
      outline(2, DESK, 500),
      ...SLATS.map((s, i) => outline(i + 3, s, 500)),
    ];
    const r = compareOutlines(model, drawing, { view: 'plan' });
    expect(r.shift).toEqual([-500, 0]);
    expect(r.pairs.every((p) => p.ok)).toBe(true);
    expect(r.pairs).toHaveLength(15);
  });

  it(`${P} PM5-12: díl rozdělený lamelami – každý viditelný kus se páruje zvlášť`, () => {
    const strip = (x0: number, x1: number) => ({ points: rect(x0, 0, x1, 600), holes: [] });
    const panel: CmpModelPart = {
      partId: 'd9',
      name: 'panel',
      points: rect(0, 0, 1000, 600),
      visible: { ...strip(0, 400), pieces: [strip(0, 400), strip(500, 1000)] },
    };
    const r = compareOutlines([panel], [outline(1, [0, 0, 400, 600]), outline(2, [500, 0, 1000, 600])], {
      view: 'front',
      align: 'frame',
    });
    expect(r.pairs.map((p) => p.name).sort()).toEqual(['panel (část 1)', 'panel (část 2)']);
    expect(r.match).toBe(true);
  });

  it(`${P} PK-4: chybějící obrysy jen v ploše prvku a nejvýš limit, zbytek jako počet`, () => {
    const far = Array.from({ length: 30 }, (_, i) =>
      outline(100 + i, [10000 + i * 100, 0, 10050 + i * 100, 50]),
    );
    const near = SLATS.map((s, i) => outline(i + 2, s));
    const r = compareOutlines([part('deska', DESK)], [outline(1, DESK), ...near, ...far], {
      view: 'plan',
      align: 'frame',
      limit: 10,
    });
    expect(r.missing).toHaveLength(10);
    expect(r.missingMore).toBe(4);
    expect(r.outside).toBe(30);
  });
  it(`${P} PM5-11: 300 stejných lamel – kandidáti posunu se sloučí, porovnání nezamrzne`, () => {
    // Kontrola rozdílu: každá lamela výkresu byla kandidátem pro 3 největší díly = 900 plných párování.
    const many = Array.from({ length: 300 }, (_, i) => [i * 40, 0, i * 40 + 20, 600]);
    const t0 = Date.now();
    const r = compareOutlines(
      many.map((s, i) => part(`lamela ${i + 1}`, s)),
      many.map((s, i) => outline(i + 1, s)),
      { view: 'front' },
    );
    expect(Date.now() - t0).toBeLessThan(1500);
    expect(r.shift).toEqual([0, 0]);
    expect(r.match).toBe(true);
  });
  it(`${P} PK2-1: bez obrysů výkresu nebo bez párů – verdict unverified s důvodem, ne shoda`, () => {
    const none = compareOutlines(model, [], { view: 'plan' });
    expect(none).toMatchObject({ match: false, verdict: 'unverified' });
    expect(none.reason).toMatch(/obrys/);
    const far = compareOutlines(model, [outline(1, [0, 0, 50, 50])], { view: 'plan', align: 'frame' });
    expect(far.verdict).toBe('unverified');
    const ok = compareOutlines(model, [outline(1, DESK), ...SLATS.map((s, i) => outline(i + 2, s))], {
      view: 'plan',
    });
    expect(ok).toMatchObject({ match: true, verdict: 'ok' });
  });
});

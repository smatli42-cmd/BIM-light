// Hlídač čtečky PDF (navrh-pdf-podklad 1.5, PM1): pdf.js je zamčené na přesnou verzi a čtečka spoléhá na tvar
// jeho seznamu operátorů (constructPath, matice textu, volitelný obsah). Při povýšení verze tu spadne, co se změnilo.
import { describe, expect, it } from 'vitest';
import { version } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { openPdf, readLayers, readPage } from './read.ts';
import { arcOps, makePdf, type Shape } from './test-pdf.ts';

const P = 'navrh-pdf-podklad 1.5 / PM1 (čtečka PDF)';
const shapes: Shape[] = [
  {
    layer: 'NABYTEK',
    color: '#0000ff',
    width: 0.35,
    dash: [3, 1.5],
    path: [
      ['m', 20, 30],
      ['l', 120, 30],
    ],
  },
  { layer: 'NABYTEK', color: '#0000ff', path: [['m', 50, 100], ...arcOps([50, 140], 40, -90, 0)] },
  { layer: 'POPIS', color: '#000000', text: { str: 'PUDORYS 1:25', at: [30, 251], size: 4 } },
];

describe(`${P}`, () => {
  it(`${P}: verze pdf.js je zamčená (změna = projít tento test a read.ts)`, () => {
    expect(version).toBe('6.5.438');
  });

  it(`${P}: čára, oblouk z křivek a text v mm papíru s hladinou, barvou, tloušťkou a čárkováním`, async () => {
    const doc = await openPdf(await makePdf(shapes, { layers: true }));
    const raw = await readPage(doc, 1, await readLayers(doc));
    expect(raw.size.w).toBeCloseTo(420, 1);
    expect(raw.size.h).toBeCloseTo(297, 1);
    expect(raw.layers.map((l) => l.name).sort()).toEqual(['NABYTEK', 'POPIS']);
    const [line, arc] = raw.paths;
    expect(line).toMatchObject({ layer: 'NABYTEK', color: '#0000ff', paint: 'stroke' });
    expect(line?.width).toBeCloseTo(0.35, 3);
    expect(line?.dash?.[0]).toBeCloseTo(3, 3);
    const seg = line?.subpaths[0]?.[0];
    // Generátor zapisuje měřítko mm → pt zaokrouhlené; odchylka ~0,002 mm je pod tolerancí čištění 0,05 mm.
    [seg?.a.x, seg?.a.y, seg?.b.x, seg?.b.y].forEach((x, i) =>
      expect(x).toBeCloseTo([20, 30, 120, 30][i] ?? 0, 2),
    );
    const curve = arc?.subpaths[0]?.[0];
    expect(curve?.c1).toBeDefined();
    expect(curve?.b.x).toBeCloseTo(90, 2);
    expect(curve?.b.y).toBeCloseTo(140, 2);
    const t = raw.texts[0];
    expect(t).toMatchObject({ layer: 'POPIS', str: 'PUDORYS 1:25', angle: 0 });
    expect(t?.at.x).toBeCloseTo(30, 2);
    expect(t?.at.y).toBeCloseTo(251, 2);
    expect(t?.height).toBeCloseTo(4, 2);
  });
});

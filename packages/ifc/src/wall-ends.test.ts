// Konec vyšší stěny nad nižší napojenou stěnou v IFC: těleso a objem jako ve výkazu (docs/STAV-napojeni.md 15 a 16).
import { describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { wallQuantities } from '@bim-light/core';
import { fixture, type Fixture } from '../../core/src/testing/fixture.ts';
import { exportIfc } from './export.ts';
import { ifcReader, stepProblems } from './testing.ts';

const v = (x: number, y: number) => ({ x, y });
const height = (f: Fixture, value: number, baseOffset = 0) => ({
  baseStoreyId: f.storeyId,
  baseOffset,
  top: { kind: 'height', value },
});

/** Objemy stěn (m³) v souboru a ve výkazu, od největšího. */
async function volumes(f: Fixture) {
  const text = exportIfc(f.model);
  expect(stepProblems(text)).toEqual([]);
  const ifc = (await ifcReader())(text);
  const down = (a: number, b: number) => b - a;
  const file = ifc.lines(WebIFC.IFCWALL).map((w) => ifc.body(w.expressID).volume / 1e9);
  const bill = Object.values(f.model.elements).flatMap((e) =>
    e.category === 'wall' ? [wallQuantities(f.model, e, 0).volume] : [],
  );
  return { file: file.sort(down), bill: bill.sort(down) };
}

describe('STAV-napojeni 15 a 16: konce stěn v IFC', () => {
  it('STAV-napojeni 15 / díly v přímce: vyšší díl rozdělené stěny má v IFC jen svou délku', async () => {
    const f = fixture();
    const a = f.line(v(0, 0), v(8000, 0), { height: height(f, 2600) });
    f.run('wall.split', { wallId: a, point: v(3000, 0) });
    f.run('wall.setHeight', {
      wallIds: [a],
      height: { baseOffset: 0, top: { kind: 'height', value: 4000 } },
    });
    const { file, bill } = await volumes(f);
    expect(file).toHaveLength(2);
    expect(file[0]).toBeCloseTo(5 * 0.3 * 2.6, 3);
    expect(file[1]).toBeCloseTo(3 * 0.3 * 4, 3);
    file.forEach((x, i) => expect(x).toBeCloseTo(bill[i] as number, 4));
  });

  it('STAV-napojeni 16 / stěna nad nižší stěnou: příčka v IFC do vyšší zdi nezasahuje', async () => {
    const f = fixture();
    const low = f.line(v(8000, 0), v(0, 0), { height: height(f, 1000) });
    f.line(v(6000, -100), v(0, -100), { height: height(f, 2200, 1000) });
    f.line(v(3000, 3000), v(3000, 0), {
      typeId: f.type('Příčka 125'),
      height: height(f, 2600),
      connections: [{ end: 'end', wallId: low, at: 'ATPATH' }],
    });
    const { file, bill } = await volumes(f);
    file.forEach((x, i) => expect(x).toBeCloseTo(bill[i] as number, 4));
    // Dole 3 m k nízké zdi, nad ní 3,1 m k líci vyšší zdi (povrchy příčky jdou dole stejně daleko).
    expect(file.at(-1)).toBeCloseTo(0.125 * (3 * 1 + 3.1 * 1.6), 2);
  });
});

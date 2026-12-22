// Čtečka DXF (docs/navrh-znacky-2d.md 9.1): obrys šrafy z volné křivky a meze, které drží program živý.
import { expect, it } from 'vitest';
import { dxfBlock, dxfEntity, dxfFile, dxfInsert, dxfLine } from '../samples/dxf-ukazka.ts';
import { readDxf } from './drawing.ts';
import { WHOLE_DRAWING } from './types.ts';

const whole = (entities: string, blocks = '') =>
  readDxf(dxfFile({ entities, blocks })).sources.find((x) => x.block === WHOLE_DRAWING)!;
const pt = (c: number, x: number, y: number) =>
  [
    [c, x],
    [c + 10, y],
  ] as const;

it('ED8 4: šrafa s volnou křivkou podle AutoCADu 2010+ (kód 97 a prokládané body) před další hranou', () => {
  for (const fit of [
    [[97, 0]],
    [[97, 2], ...pt(11, 0, 0), ...pt(11, 100, 0), ...pt(12, 1, 1), ...pt(13, 1, -1)],
  ]) {
    const s = whole(
      dxfEntity(
        'HATCH',
        '0',
        [2, 'SOLID'],
        [70, 1],
        [91, 1],
        [92, 1],
        [93, 2],
        [72, 4],
        [94, 3],
        [73, 0],
        [74, 0],
        [95, 8],
        [96, 4],
        ...[0, 0, 0, 0, 1, 1, 1, 1].map((k) => [40, k] as const),
        ...pt(10, 0, 0),
        ...pt(10, 0, 80),
        ...pt(10, 100, 80),
        ...pt(10, 100, 0),
        ...(fit as [number, number][]),
        [72, 1],
        ...pt(10, 100, 0),
        ...pt(11, 0, 0),
        [97, 0],
        [75, 0],
      ),
    );
    expect(s.skipped).toEqual({});
    expect(s.items).toHaveLength(1);
    expect(s.box?.max.y).toBeCloseTo(60, 0);
  }
});

it('9.1: pole prázdných bloků v poli skončí hláškou, ne zamrznutím', () => {
  const blocks = dxfBlock('e', '') + dxfBlock('b', dxfInsert('e', 0, 0, [70, 5000]));
  const s = whole(dxfInsert('b', 0, 0, [70, 5000]) + dxfLine('0', 0, 0, 1, 1), blocks);
  expect(s.error).toMatch(/vnořených/);
});

it('9.1: šrafa s přemírou obrysů se přeskočí a ohlásí', () => {
  const loops = Array.from(
    { length: 2001 },
    () =>
      [
        [92, 2],
        [93, 0],
      ] as const,
  ).flat();
  const s = whole(dxfEntity('HATCH', '0', [70, 1], [91, 2001], ...loops) + dxfLine('0', 0, 0, 1, 1));
  expect(s.skipped).toEqual({ 'HATCH – poškozené': 1 });
  expect(s.items).toHaveLength(1);
});

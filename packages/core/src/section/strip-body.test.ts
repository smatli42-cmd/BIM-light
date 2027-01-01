// Izolace v ostění okna patří ke kusu své vrstvy, kterého se dotýká (čelo vikýře má parapet a nadpraží zvlášť).
import { expect, it } from 'vitest';
import { planePolygon } from '../covering/polygon.ts';
import { vec } from '../geometry/index.ts';
import { stripBody } from './cut-bands.ts';
import type { CutPiece } from './cut.ts';

const piece = (u0: number, u1: number, z0: number, z1: number, more: object = {}) =>
  ({
    elementId: 'w',
    materialId: 'eps',
    layer: 1,
    shapes: planePolygon([vec(u0, z0), vec(u1, z0), vec(u1, z1), vec(u0, z1)]),
    ...more,
  }) as unknown as CutPiece;

it('nález 1. 1. 2027 / nadezdívka pod rohem vikýře: izolace v ostění se spojí s nadpražím, ne s parapetem', () => {
  const [sill, lintel, core] = [
    piece(0, 60, 0, 900),
    piece(0, 60, 2370, 2590),
    piece(60, 75, 2400, 2590, { materialId: 'x', layer: 2 }),
  ];
  const strip = piece(60, 94, 2370, 2400, { strip: true });
  expect(stripBody([sill, core, lintel, strip], strip)).toBe(2);
  expect(stripBody([sill, core, strip], strip)).toBe(0);
  expect(stripBody([core, strip], strip)).toBe(-1);
});

// Fakta výkresu PDF (fronta-nalezu-2 PM5-8, PK-12): řada lamel kreslená jen čarami.
import { describe, expect, it } from 'vitest';
import { findLineRows } from './facts-line-rows.ts';
import type { RefItem } from './types.ts';

const P = 'fronta-nalezu-2 PM5-8';
let id = 0;
const line = (x0: number, y0: number, x1: number, y1: number): RefItem => ({
  id: ++id,
  kind: 'line',
  layer: 'L',
  color: '#000000',
  width: 0.25,
  dash: null,
  a: { x: x0, y: y0 },
  b: { x: x1, y: y1 },
});

describe(`${P}: findLineRows`, () => {
  it(`${P}: 51 svislých čar v pravidelné rozteči je řada (pitch, délka, osa)`, () => {
    // měřítko 1:20, rozteč 2 mm papíru = 40 mm, výška 20 mm papíru = 400 mm
    const lines = Array.from({ length: 51 }, (_, i) => line(10 + i * 2, 5, 10 + i * 2, 25));
    const frame = [line(0, 0, 200, 0), line(0, 30, 200, 30)];
    const rows = findLineRows([...frame, ...lines], 20, 0.05);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ lines: 51, pitch: 40, steps: [40], length: 400, axis: 'x' });
    expect(rows[0]?.ids).toHaveLength(51);
  });

  it(`${P}: lamela + mezera (střídavé rozestupy) dá pitch = součet a steps obou rozměrů`, () => {
    const xs = Array.from({ length: 10 }, (_, i) => [i * 5, i * 5 + 2]).flat();
    const rows = findLineRows(
      xs.map((x) => line(5, 100 + x, 45, 100 + x)),
      10,
      0.05,
    );
    expect(rows[0]).toMatchObject({ lines: 20, pitch: 50, steps: [20, 30], length: 400, axis: 'y' });
  });

  it(`${P}: čáry různé délky ani nepravidelné rozestupy řadu nedají`, () => {
    const xs = [0, 3, 4, 9, 15, 16, 30];
    expect(
      findLineRows(
        xs.map((x) => line(x, 0, x, 10)),
        1,
        0.05,
      ),
    ).toEqual([]);
    expect(
      findLineRows(
        [0, 2, 4, 6, 8].map((x, i) => line(x, 0, x, 10 + i * 3)),
        1,
        0.05,
      ),
    ).toEqual([]);
  });

  it(`${P}: uzavřené obdélníky lamel řadu čar nedají (hlásí je řady obrysů), id v řadě bez dvojic`, () => {
    const rect = (x: number): RefItem => ({
      id: ++id,
      kind: 'polyline',
      layer: 'L',
      color: '#000000',
      width: 0.25,
      dash: null,
      closed: true,
      points: [
        { x, y: 0 },
        { x: x + 1, y: 0 },
        { x: x + 1, y: 20 },
        { x, y: 20 },
      ],
      bulges: [0, 0, 0, 0],
    });
    expect(
      findLineRows(
        Array.from({ length: 8 }, (_, i) => rect(i * 5)),
        1,
        0.05,
      ),
    ).toEqual([]);
    const zig = Array.from({ length: 8 }, (_, i) => line(i * 4, 0, i * 4, 20));
    const rows = findLineRows(
      [...zig, { ...(zig[0] as RefItem), a: { x: 0, y: 0 }, b: { x: 0, y: 20 } }],
      1,
      0.05,
    );
    expect(new Set(rows[0]?.ids).size).toBe(rows[0]?.ids.length);
  });
});

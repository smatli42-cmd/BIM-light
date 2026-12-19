// fronta-nalezu-2 PM5-7: díl částečně zakrytý bližším dílem má vedle celého obrysu i viditelnou část
// (deska stolu pod horní deskou pultu = L); pdf_compare porovnává tu, ne celý díl.
import { describe, expect, it } from 'vitest';
import { compareOutlines } from '../ref-sheet/compare.ts';
import { visiblePart } from './visible.ts';

const P = 'fronta-nalezu-2 PM5-7';
const sq = (x0: number, y0: number, x1: number, y1: number) => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
];
const raw = (partId: string, points: { x: number; y: number }[], near: number) => ({
  elementId: 'E',
  partId,
  name: partId,
  points,
  holes: [],
  area: 0,
  box: { x0: 0, y0: 0, x1: 0, y1: 0 },
  near,
});

describe(`${P}: viditelná část zakrytého dílu`, () => {
  const top = raw('horní deska', sq(0, 0, 1000, 300), -1100);
  const desk = raw('deska stolu', sq(0, 0, 2000, 800), -750);

  it(`${P}: deska pod horní deskou → viditelný L (plocha bez zakryté části), nezakrytý díl bez visible`, () => {
    const v = visiblePart(desk, [top, desk]);
    expect(v?.area).toBe(2000 * 800 - 1000 * 300);
    expect(v?.points).toHaveLength(6);
    expect(visiblePart(top, [top, desk])).toBeNull();
  });

  it(`${P}: compare páruje výkres (L) s viditelnou částí, ne s celým dílem`, () => {
    const L = [
      [1000, 0],
      [2000, 0],
      [2000, 800],
      [0, 800],
      [0, 300],
      [1000, 300],
    ];
    const v = visiblePart(desk, [top, desk]);
    const toArr = (r: readonly { x: number; y: number }[]) => r.map((p) => [p.x, p.y]);
    const parts = [
      { partId: 'top', name: 'horní deska', points: toArr(top.points) },
      {
        partId: 'desk',
        name: 'deska stolu',
        points: toArr(desk.points),
        visible: { points: toArr(v!.points) },
      },
    ];
    const dwg = [
      { id: 1, points: toArr(top.points) },
      { id: 2, points: L },
    ];
    const r = compareOutlines(parts, dwg, { view: 'plan', align: 'frame' });
    expect(r.maxDev).toBe(0);
    expect(r.match).toBe(true);
  });
});

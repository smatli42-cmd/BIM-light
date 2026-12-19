// Scéna PS5 (navrh-p2b-sablony 6.3, akceptační list PS5 / 8): stolek s policí ze vzoru jazyka a stůl s deskou
// z výkresu – obrys desky uložený jako body [x, y] kusu, čelo se zaoblením vpředu; model je celistvý.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { itemShape } from '../item/frame.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { buildSample, findSample } from './index.ts';

describe('navrh-p2b-sablony PS5: scéna AI cesty', () => {
  it('navrh-p2b-sablony / PS5 / 8: stolek 1200 × 600 × 420 a stůl 1600 × 800 s deskou z výkresu, oblouky u čela', () => {
    const m = buildSample(findSample('sablony-ai')!, sequentialIds());
    const sizes = Object.values(m.items)
      .map((i) => itemShape(m, i))
      .map((s) => [s?.width, s?.depth, s?.height])
      .sort((a, b) => (a[0] ?? 0) - (b[0] ?? 0));
    expect(sizes).toEqual([
      [1200, 600, 420],
      [1600, 800, 750],
    ]);
    const desk = Object.values(m.itemTemplates).find((t) => t.name === 'Stůl s deskou z výkresu');
    const shape = desk!.parts[0]!.shape;
    if (shape.kind !== 'extrusion' || !('points' in shape.contour)) throw new Error('deska není obrys');
    const { points, bulges } = shape.contour;
    expect(points.every((p) => Array.isArray(p))).toBe(true);
    // Oblouky (nenulové vyboulení) začínají u čela kusu (velké y), ne u zad.
    const arcStarts = (bulges ?? []).flatMap((b, i) => (b ? [Number(points[i]![1])] : []));
    expect(arcStarts).toHaveLength(2);
    expect(Math.min(...arcStarts)).toBeGreaterThanOrEqual(650);
    expect(checkIntegrity(m)).toEqual([]);
  });
});

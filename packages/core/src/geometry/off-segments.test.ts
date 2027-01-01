// Úsečka bez částí na jiných úsečkách: nedotčené konce zůstanou tytéž body, aby na ně navázala další hrana.
import { expect, it } from 'vitest';
import { offSegments } from './off-segments.ts';

it('editor-typu-skladby / čára vrstvy: zakrytý prostředek rozdělí úsečku a krajní body zůstanou tytéž', () => {
  const [a, b] = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
  ];
  const parts = offSegments(
    a,
    b,
    [
      [
        { x: 40, y: 1 },
        { x: 60, y: 1 },
      ],
    ],
    2,
  );
  expect(parts.map(([p, q]) => [p.x, q.x])).toEqual([
    [0, 40],
    [60, 100],
  ]);
  expect(parts[0]![0]).toBe(a);
  expect(parts[1]![1]).toBe(b);
});

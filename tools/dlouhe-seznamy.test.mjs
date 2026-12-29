// Revize 12-29: `Math.min(...seznam)` a `push(...seznam)` nad ~100 000 prvky spadnou. V souborech, kde seznam
// roste s celým modelem, se proto prochází (`minOf`, `maxOf`, `pushAll` z geometry/long-list.ts).
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const WHOLE_MODEL = [
  'commands/group/create.ts',
  'integrity/check.ts',
  'schedule/compute.ts',
  'section/content.ts:function bounds',
  'section/draw.ts:function extent',
  'section/elevations.ts',
  'section/storey-levels.ts',
  'symbol/geometry.ts:function boundsOf',
  'terrain/house-place.ts',
];

it.each(WHOLE_MODEL)('revize 12-29: %s nepředává seznam celého modelu jako parametry funkce', (where) => {
  const [file, from] = where.split(':');
  const text = readFileSync(`packages/core/src/${file}`, 'utf8');
  const start = from ? text.indexOf(from) : 0;
  expect(start).toBeGreaterThanOrEqual(0);
  const part = from ? text.slice(start, text.indexOf('\n}', start)) : text;
  expect(part).not.toMatch(/Math\.(min|max)\(\s*\.\.\.|\.push\(\s*\.\.\./);
});

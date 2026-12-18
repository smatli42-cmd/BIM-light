// Scéna vlastní šablony předmětů PS2 + J6 (navrh-p2b-sablony 4.3, navrh-jednotny-predmet 5.1): dva stolky ze
// šablony jako data, zásuvka v boku komody s výřezem v dílci; model je celistvý.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { itemShape } from '../item/frame.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { buildSample, findSample } from './index.ts';

describe('navrh-p2b-sablony PS2: scéna šablony', () => {
  it('navrh-p2b-sablony / PS2 + J6: stolky 1200 a 1600 bez police, zásuvka vyřízne bok komody', () => {
    const m = buildSample(findSample('sablony')!, sequentialIds());
    expect(Object.keys(m.itemTemplates)).toHaveLength(2);
    const widths = Object.values(m.items)
      .map((i) => itemShape(m, i)?.width)
      .sort((a, b) => (a ?? 0) - (b ?? 0));
    expect(widths).toEqual([80, 1200, 1600]);
    const [cab] = Object.values(m.cabinets);
    const side = cab!.boards.find((b) => b.gen === 'side-r');
    expect(side?.cutouts).toHaveLength(1);
    expect(checkIntegrity(m)).toEqual([]);
  });
});

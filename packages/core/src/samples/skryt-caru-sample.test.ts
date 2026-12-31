// Ukázka „skryt-caru“ (docs/STAV-skryt-caru.md): čára mezi podlažími chybí na jednom pohledu a na listu, na druhém ne.
import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { hiddenLineInfos } from '../line-hide/drawing.ts';
import { drawnOn } from '../line-hide/testing.ts';
import { drawSection } from '../section/draw.ts';
import { sourceDrawing } from '../sheet/source.ts';
import { buildSample } from './build.ts';
import { findSample } from './index.ts';

const R = 'STAV-skryt-caru';

describe('Ukázka Skrýt čáru', () => {
  it(`${R} 1, 6: čára mezi podlažími chybí jen na pohledu Jižní, i na listu; na Východním je 6,6 m`, () => {
    const sample = findSample('skryt-caru');
    if (!sample) throw new Error('Ukázka chybí');
    const m = buildSample(sample, sequentialIds());
    const named = (name: string) => Object.values(m.sections).find((x) => x.name === name)?.id ?? '';
    const [front, side] = [named('Jižní'), named('Východní')];
    const line = (id: string) => drawnOn(drawSection(m, id), 'y', 3000);
    expect(line(front)).toEqual([]);
    expect(line(side)).toEqual([[3000, 9600]]);
    const onSheet = sourceDrawing(m, { kind: 'section', id: front });
    expect(onSheet && drawnOn(onSheet, 'y', 3000)).toEqual([]);
    const [info] = hiddenLineInfos(m, front);
    expect(info).toMatchObject({ state: 'hidden', length: 8600 });
  });
});

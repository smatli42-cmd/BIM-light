import { describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { drawSection } from '../section/draw.ts';
import { buildSample, findSample } from './index.ts';

describe('pokyn uživatele 2026-11-30: scéna výškové kóty šipkou', () => {
  it('vzor uživatele / scéna: detail R1 – šipka +7,951 na horním líci, šipka na hranici vrstev, praporek, popis R1', () => {
    const m = buildSample(findSample('vyskova-sipka')!, sequentialIds());
    const dims = Object.values(m.levelDims);
    expect(dims.map((d) => d.marker ?? 'flag')).toEqual(['arrow', 'arrow', 'flag']);
    expect(Object.values(m.compositionTags)).toHaveLength(1);
    const sec = Object.values(m.sections).find((s) => s.kind === 'section')!;
    const texts = drawSection(m, sec.id)
      .primitives.filter((p) => dims.some((d) => d.id === p.source.dimensionId))
      .flatMap((p) => (p.kind === 'text' ? [p.text] : []));
    expect(texts).toEqual(['+7,951', '+7,701', '+7,441']);
  });
});

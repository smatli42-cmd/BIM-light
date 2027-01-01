import { describe, expect, it } from 'vitest';
import { Editor } from '../commands/editor.ts';
import { createCoreRegistry } from '../commands/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, SAMPLES } from '../samples/index.ts';
import { drawSection } from '../section/draw.ts';
import { drawingEdges } from './edges.ts';
import { hiddenLineInfos } from './index.ts';

describe('skrytá čára okapu', () => {
  it('STAV-skryt-caru 3: čára okapu se hned po skrytí hlásí jako skrytá, drobné zbytky u čel ji neukážou', () => {
    const m = buildSample(
      SAMPLES.find((s) => s.key === 'odvodneni')!,
      sequentialIds(),
    );
    const ed = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds() });
    const { id } = Object.values(m.sections).find((s) => s.name === 'Severní')!;
    const at = { x: 9300, y: 4278.29 };
    const long = () =>
      drawingEdges(ed.model, drawSection(ed.model, id)).filter(
        ({ seg: [a, b] }) =>
          Math.abs(a.y - at.y) < 0.2 && Math.abs(b.y - at.y) < 0.2 && Math.abs(a.x - b.x) > 2,
      );
    expect(long()).not.toEqual([]);
    expect(ed.execute('view.hideLine', { viewId: id, at }).ok).toBe(true);
    expect(long()).toEqual([]);
    expect(hiddenLineInfos(ed.model, id).map((i) => i.state)).toEqual(['hidden']);
  });
});

import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Beam } from '../beam/types.ts';
import { buildSample, findSample } from './index.ts';

const P = 'připomínky krov 2026-11-29';

function scene() {
  const s = findSample('krov-pasky');
  if (!s) throw new Error('Chybí ukázka krov-pasky');
  const newId = sequentialIds();
  return new Editor(buildSample(s, newId), { registry: createCoreRegistry(), newId });
}

const beams = (ed: Editor, role: string) =>
  Object.values(ed.model.elements).filter((e): e is Beam => e.category === 'beam' && e.role === role);

describe(`${P} / scéna krov-pasky`, () => {
  it(`${P} / krov-pasky: pásky s uloženým umístěním, kleština, kóty v půdorysu i v řezu`, () => {
    const ed = scene();
    const braces = beams(ed, 'brace');
    expect(braces).toHaveLength(10);
    expect(braces.every((b) => b.place?.kind === 'brace')).toBe(true);
    expect(beams(ed, 'collar').filter((b) => b.place?.kind === 'collar')).toHaveLength(2);
    expect(Object.keys(ed.model.dimensions)).toHaveLength(2);
    expect(Object.keys(ed.model.sectionDims)).toHaveLength(2);
  });

  it(`${P} / krov-pasky: kóta posune sloupek a jeho pásky jdou s ním`, () => {
    const ed = scene();
    const [dimId] = Object.keys(ed.model.dimensions);
    const r = ed.execute('dimension.setValue', { dimensionId: dimId, value: 3000, moveRef: 1 });
    expect(r.ok).toBe(true);
    const post = beams(ed, 'post').find((b) => b.start.x === 3070);
    expect(post).toBeDefined();
    const own = beams(ed, 'brace').filter((b) => b.place?.kind === 'brace' && b.place.postId === post?.id);
    expect(own.map((b) => b.end.x).sort((a, b) => a - b)).toEqual([2184.9, 3955.1]);
  });
});

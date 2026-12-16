// AI scénář profilu ED5 – nálezy kontroly rozdílu (docs/STAV-editor-2d.md, ED5): přejmenování bloku profilu
// a kontrola převrácení při protažení jen z obrysu.
import { describe, expect, it } from 'vitest';
import { must } from './scenario-helpers.ts';
import { E, line, setup, two } from './scenario-ed5-helpers.ts';

describe(`AI scénář: ${E} – kontrola rozdílu`, () => {
  it(`${E} kontrola rozdílu: blok profilu přejmenuje jen profile.update (volné jméno), block.update ho odmítne`, () => {
    const c = setup();
    c.ai.call('block.create', { name: 'Lišta' });
    const [pid, bid] = two(c.ai.call<string[]>('profile.create', { name: 'Profil' }));
    expect(c.error('block.update', { blockId: bid, name: 'Jiný' })).toMatch(/kresba profilu/);
    c.ai.call('profile.update', { profileId: pid, name: 'Lišta' });
    const names = c.ai.call<{ blocks: { name: string }[] }>('block.list').blocks.map((b) => b.name);
    expect(names.sort()).toEqual(['Lišta', 'Lišta (2)']);
  });

  it(`${E} kontrola rozdílu: protažení převrácením odmítne, text vedle tvaru mu nevadí`, () => {
    const c = setup();
    const [, bid] = two(
      c.ai.call<string[]>('profile.create', {
        contour: {
          points: [
            { x: 0, y: 0 },
            { x: 100, y: 0 },
            { x: 100, y: 20 },
            { x: 0, y: 20 },
          ],
        },
      }),
    );
    const outline = must(c.drafts(bid)[0]).id;
    c.ai.call('draft.create', {
      blockId: bid,
      shape: { kind: 'text', at: { x: 40, y: 50 }, text: 'popis', height: 3 },
    });
    const ref = (vertex: number) => ({ kind: 'draft', draftId: outline, vertex });
    const [w] = c.ai.call<string[]>('block.addDim', {
      blockId: bid,
      orientation: 'horizontal',
      a: ref(0),
      b: ref(1),
      offset: -10,
    });
    c.ai.call('block.setDimValue', { blockId: bid, dimId: w, value: 10 });
    const [inner] = c.ai.call<string[]>('block.addDim', {
      blockId: bid,
      orientation: 'vertical',
      a: ref(1),
      b: ref(2),
      offset: 30,
    });
    expect(c.error('block.setDimValue', { blockId: bid, dimId: inner, value: 0.1 })).toBe('');
    const g = c.create(bid, line({ x: 50, y: 0 }, { x: 50, y: 20 }));
    const [mid] = c.ai.call<string[]>('block.addDim', {
      blockId: bid,
      orientation: 'horizontal',
      a: ref(0),
      b: { kind: 'draft', draftId: g, vertex: 0 },
      offset: -20,
    });
    expect(c.error('block.setDimValue', { blockId: bid, dimId: mid, value: 1 })).toMatch(/převrátil/);
  });
});

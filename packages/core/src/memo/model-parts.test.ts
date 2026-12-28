import { describe, expect, it } from 'vitest';
import { houseEditor } from '../draw-cache/house.ts';
import type { Model } from '../model/types.ts';
import { trackModel } from '../solids-3d/scene-track.ts';
import { sameParts } from './model-parts.ts';

describe('fronta 11-2: mezipaměť podle částí modelu', () => {
  it('fronta 11-2: změna vynechané části vrátí dřívější model, změna jiné části model sám', () => {
    const m = houseEditor().editor.model;
    const same = sameParts(['dimensions']);
    expect(same(m)).toBe(m);
    const dims: Model = { ...m, dimensions: {} };
    expect(same(dims)).toBe(m);
    const walls: Model = { ...dims, elements: { ...m.elements } };
    expect(same(walls)).toBe(walls);
    // Zpět a Znovu: každý model dál vrací svůj.
    expect(same(m)).toBe(m);
    expect(same({ ...walls, dimensions: m.dimensions })).toBe(walls);
  });

  it('fronta 11-2: nová část modelu se porovnává sama a značka mimo data rozliší jinak stejné modely', () => {
    const m = houseEditor().editor.model;
    const same = sameParts(['dimensions']);
    same(m);
    const extra = { ...m, novinka: {} } as Model;
    expect(same(extra)).toBe(extra);
    const special = { ...m };
    const marked = sameParts(['dimensions'], (x) => x === special);
    marked(m);
    expect(marked(special)).toBe(special);
    expect(marked({ ...m })).toBe(m);
  });

  it('fronta 11-2: drží nejvýš daný počet modelů, vypadne nejdéle nepoužitý', () => {
    const m = houseEditor().editor.model;
    const same = sameParts(['dimensions'], undefined, 2);
    const other = (): Model => ({ ...m, elements: { ...m.elements } });
    const [a, b, c] = [other(), other(), other()];
    [a, b, { ...a }, c].forEach((x) => same(x));
    expect(same({ ...a })).toBe(a);
    const again = { ...b };
    expect(same(again)).toBe(again);
  });

  it('fronta 11-2: model zapisující čtení projde beze čtení (3D by jinak záviselo na všem)', () => {
    const { model, reads } = trackModel(houseEditor().editor.model);
    expect(sameParts(['dimensions'])(model)).toBe(model);
    expect(reads.size).toBe(0);
  });
});

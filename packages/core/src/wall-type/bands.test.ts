// Příkazy výškových pásů a zakončení (docs/editor-typu-skladby.md, akceptační list 1, 2, 5).
import { describe, expect, it } from 'vitest';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { materialId, plainType, plinthType } from '../testing/stacked-wall.ts';
import type { Id } from '../ids/index.ts';
import { bandRecess, bandThickness } from '../wall/layers.ts';

const DOC = 'editor-typu-skladby / pásy';
const type = (f: Fixture, id: Id) => {
  const t = f.model.wallTypes[id];
  if (!t) throw new Error('typ chybí');
  return t;
};
const heights = (f: Fixture, id: Id) => type(f, id).bands.map((b) => b.height);
const recess = (f: Fixture, id: Id, i: number) => {
  const { bands } = type(f, id);
  return bandRecess(bands.at(-1) as (typeof bands)[number], bands[i] as (typeof bands)[number]);
};
const error = (f: Fixture, name: string, params: unknown) => {
  const r = f.editor.execute(name, params);
  return r.ok ? '' : r.error.message;
};

describe(`${DOC}: výškové pásy v typu stěny`, () => {
  it(`${DOC} 1: přidat pás = sokl 300 a hlavní pás ve zbytku, stejné vrstvy, vlastní skladba, jeden krok Zpět`, () => {
    const f = fixture();
    const id = plainType(f);
    const before = f.model;
    f.run('wallType.addBand', { typeId: id });
    const [low, main] = type(f, id).bands;
    expect(heights(f, id)).toEqual([300, null]);
    expect(low?.layers).toEqual(main?.layers);
    expect(low?.compositionId).not.toBe(main?.compositionId);
    expect(f.model.compositions[low?.compositionId as Id]?.name).toBe('Obvodová 480 – sokl');
    f.editor.undo();
    expect(f.model).toBe(before);
  });

  it(`${DOC} 1: rozdělit 800 → 400 + 400, změnit výšku 300 → 500, smazat (výšku převezme pás nad ním)`, () => {
    const f = fixture();
    const id = plinthType(f, 'Se soklem', 800);
    f.run('wallType.splitBand', { typeId: id, bandIndex: 0 });
    expect(heights(f, id)).toEqual([400, 400, null]);
    f.run('wallType.setBand', { typeId: id, bandIndex: 0, height: 500 });
    expect(heights(f, id)).toEqual([500, 400, null]);
    f.run('wallType.removeBand', { typeId: id, bandIndex: 0 });
    expect(heights(f, id)).toEqual([900, null]);
    f.run('wallType.removeBand', { typeId: id, bandIndex: 1 });
    expect(heights(f, id)).toEqual([null]);
    expect(type(f, id).bands[0]?.layers[2]?.materialId).toBe(materialId(f, 'insulation-xps'));
    expect(error(f, 'wallType.removeBand', { typeId: id, bandIndex: 0 })).toMatch(/aspoň jeden/);
  });

  it(`${DOC} 1: vrstvy pásu se mění zvlášť, hlavní pás zůstane`, () => {
    const f = fixture();
    const id = plinthType(f);
    const xps = materialId(f, 'insulation-xps');
    expect(type(f, id).bands.map((b) => b.layers[2]?.materialId === xps)).toEqual([true, false]);
  });

  it(`${DOC} 2: ustoupení 20 dá XPS 140, 0 vrátí 160; pás bez izolace se posune celý`, () => {
    const f = fixture();
    const id = plinthType(f);
    expect(type(f, id).bands[0]?.layers[2]?.thickness).toBe(140);
    expect(recess(f, id, 0)).toBe(20);
    f.run('wallType.setBand', { typeId: id, bandIndex: 0, recess: 0 });
    expect(type(f, id).bands[0]?.layers[2]?.thickness).toBe(160);
    const plain = f.type('Zdivo 300');
    f.run('wallType.addBand', { typeId: plain });
    f.run('wallType.setBand', { typeId: plain, bandIndex: 0, recess: 30 });
    expect(type(f, plain).bands[0]).toMatchObject({ offset: -30 });
    expect(bandThickness(type(f, plain).bands[0] as never)).toBe(300);
    f.run('wallType.setBand', { typeId: plain, bandIndex: 0, recess: 0 });
    expect(type(f, plain).bands[0]).not.toHaveProperty('offset');
    expect(error(f, 'wallType.setBand', { typeId: id, bandIndex: 0, recess: 200 })).toMatch(
      /větší než izolace/,
    );
    expect(error(f, 'wallType.setBand', { typeId: id, bandIndex: 1, height: 500 })).toMatch(/zbytek výšky/);
  });

  it(`${DOC} 2: ustoupení nezmění jiný typ se stejnou skladbou`, () => {
    const f = fixture();
    const id = plinthType(f);
    const other = plainType(f, 'Jiná');
    const shared = type(f, id).bands[0]?.compositionId as Id;
    f.run('wallType.setComposition', { typeId: other, compositionId: shared });
    f.run('wallType.setBand', { typeId: id, bandIndex: 0, recess: 50 });
    expect(type(f, other).bands[0]?.layers[2]?.thickness).toBe(140);
    expect(type(f, id).bands[0]?.layers[2]?.thickness).toBe(110);
  });

  it(`${DOC} 1: smazání hlavního pásu přepočte posuny k novému hlavnímu`, () => {
    const f = fixture();
    const id = f.type('Zdivo 300');
    f.run('wallType.addBand', { typeId: id });
    f.run('wallType.addBand', { typeId: id });
    f.run('wallType.setBand', { typeId: id, bandIndex: 0, offset: -30 });
    f.run('wallType.setBand', { typeId: id, bandIndex: 1, offset: 10 });
    f.run('wallType.removeBand', { typeId: id, bandIndex: 2 });
    expect(type(f, id).bands.map((b) => [b.height, b.offset])).toEqual([
      [300, -40],
      [null, undefined],
    ]);
  });

  it(`${DOC} 5: zakončení se uloží, výchozí „obě“ se neukládá; kopie typu a změna tloušťky je zachovají`, () => {
    const f = fixture();
    const id = plinthType(f);
    f.run('wallType.setWrap', { typeId: id, openings: 'none', ends: 'exterior' });
    expect(type(f, id)).toMatchObject({ wrapOpenings: 'none', wrapEnds: 'exterior' });
    const [copy] = f.run('wallType.duplicate', { typeId: id });
    expect(type(f, copy as Id)).toMatchObject({ wrapOpenings: 'none', wrapEnds: 'exterior' });
    expect(heights(f, copy as Id)).toEqual([300, null]);
    const w = f.line({ x: 0, y: 0 }, { x: 4000, y: 0 }, { typeId: id });
    f.run('wall.setThickness', { wallIds: [w], thickness: 530 });
    expect(type(f, f.wall(w).typeId)).toMatchObject({ wrapOpenings: 'none', wrapEnds: 'exterior' });
    expect(type(f, f.wall(w).typeId).bands.map(bandThickness)).toEqual([510, 530]);
    f.run('wallType.setWrap', { typeId: id, openings: 'both', ends: 'both' });
    expect(type(f, id)).not.toHaveProperty('wrapOpenings');
    expect(type(f, id)).not.toHaveProperty('wrapEnds');
  });
});

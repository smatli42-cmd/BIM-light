// Štítky zařizovacích předmětů (docs/navrh-zarizovaci-predmety, maketa Hotový půdorys; akceptační list
// STAV-zarizovaci-predmety Z6 6).
import { describe, expect, it } from 'vitest';
import { must } from '../ai/scenario-helpers.ts';
import { drawView } from '../view/draw-view.ts';
import type { Id } from '../ids/index.ts';
import { mockupBath } from './test-bath.ts';
import { fixtureTags, fixtureTagState } from './tags.ts';

const T = 'navrh-zarizovaci-predmety 6';

function bath() {
  const c = mockupBath();
  const room = () => must(c.ai.model().rooms[c.roomId]);
  const tag = (o: object = {}) => c.ai.call<Id[]>('fixture.tag', { roomId: c.roomId, ...o });
  const tags = () =>
    fixtureTags(c.ai.model(), room()).flatMap((d) =>
      d.shape.kind === 'label'
        ? [{ id: d.id, text: d.shape.text, at: d.shape.elbow, of: d.shape.link?.elementId }]
        : [],
    );
  const of = (id: Id) => must(tags().find((t) => t.of === id));
  const state = () => fixtureTagState(c.ai.model(), room());
  return { ...c, tag, tags, of, state };
}

describe(`${T}: štítky v půdorysu`, () => {
  it(`${T}: každý předmět dostane označení, podruhé jen nový, remove je smaže`, () => {
    const c = bath();
    expect(c.state()).toBe('none');
    expect(c.tag()).toHaveLength(3);
    expect([
      c.state(),
      c
        .tags()
        .map((t) => t.text)
        .sort(),
    ]).toEqual(['all', ['SP1', 'U1', 'WC1']]);
    c.place('washer', 'right', 300);
    expect(c.state()).toBe('some');
    expect(c.tag()).toHaveLength(1);
    c.tag({ remove: true });
    expect([c.state(), c.tags().length]).toEqual(['none', 0]);
  });

  it(`${T}: štítek stojí před předmětem, u sprchy na její ploše, a nekryje sousední štítek`, () => {
    const c = bath();
    c.ai.call('view.setMany', { viewIds: Object.keys(c.ai.model().views), scale: 50 });
    c.tag();
    const [wc, basin, shower] = [c.of(c.wc).at, c.of(c.basin).at, c.of(c.shower).at];
    expect(wc.x).toBeCloseTo(1350, 3);
    expect(wc.y).toBeLessThan(2000 - 530);
    expect(basin.y).toBeLessThan(2000 - 450);
    // Rámeček se vejde mezi zástěnu a stěnu.
    expect(shower.x).toBeLessThan(900 - 100);
    expect([shower.x > 0 && shower.x < 900, shower.y > 800 && shower.y < 2000]).toEqual([true, true]);
  });

  it(`${T}: štítek jde s předmětem i s novým označením typu a zmizí s ním`, () => {
    const c = bath();
    c.tag();
    const before = c.of(c.wc).at.x;
    c.ai.call('element.setDistance', { elementId: c.wc, side: 'left', value: 500 });
    expect(c.of(c.wc).at.x - before).toBeCloseTo(50, 3);
    c.ai.call('label.setMark', { labelId: c.of(c.wc).id, mark: 'WC7' });
    const m = c.ai.model();
    expect(m.itemTypes[must(m.items[c.wc]).typeId]?.mark).toBe('WC7');
    const texts = drawView(m, must(Object.keys(m.views)[0])).primitives.flatMap((p) =>
      p.kind === 'text' ? [p.text] : [],
    );
    expect(texts).toContain('WC7');
    c.ai.call('item.delete', { itemIds: [c.wc] });
    expect(c.tags().map((t) => t.of)).not.toContain(c.wc);
  });

  it(`${T}: vlastní typ dostane jen vybraný štítek`, () => {
    const c = bath();
    c.tag();
    const labelId = c.of(c.wc).id;
    const [typeId = ''] = c.ai.call<Id[]>('labelType.duplicate', {
      typeId: 'label-fixture-mark',
      labelIds: [labelId],
    });
    const typeOf = (id: Id) => {
      const s = must(c.ai.model().drafts[id]).shape;
      return s.kind === 'label' ? s.link?.typeId : undefined;
    };
    expect([typeOf(labelId), typeOf(c.of(c.basin).id)]).toEqual([typeId, undefined]);
    c.ai.call('label.setType', { labelIds: [labelId], typeId: null });
    expect(typeOf(labelId)).toBeUndefined();
  });

  it(`${T}: místnost bez předmětů řekne proč`, () => {
    const c = bath();
    c.ai.call('item.delete', { itemIds: [c.wc, c.basin, c.shower] });
    expect(() => c.tag()).toThrow(/není žádný zařizovací předmět/);
  });
});

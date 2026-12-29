// Štítky zařizovacích předmětů (docs/navrh-zarizovaci-predmety, maketa Hotový půdorys; akceptační list
// STAV-zarizovaci-predmety Z6 6).
import { describe, expect, it } from 'vitest';
import { must } from '../ai/scenario-helpers.ts';
import { Editor } from '../commands/editor.ts';
import { createCoreRegistry } from '../commands/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { BUILTIN_LABEL_TYPES } from '../label/builtin.ts';
import { closedShape } from '../label/closed-shape.ts';
import { allRoomGeometry } from '../room/queries.ts';
import { stampBox } from '../room/stamp-box.ts';
import { buildSample } from '../samples/build.ts';
import { findSample } from '../samples/index.ts';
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
    ]).toEqual(['all', ['S1', 'U1', 'WC1']]);
    c.place('washer', 'right', 300);
    expect(c.state()).toBe('some');
    expect(c.tag()).toHaveLength(1);
    c.tag({ remove: true });
    expect([c.state(), c.tags().length]).toEqual(['none', 0]);
  });

  it(`${T}: rámeček štítku má zaoblené rohy jako maketa, rámeček u nábytku zůstane s ostrými`, () => {
    const tag = must(BUILTIN_LABEL_TYPES.find((t) => t.id === 'label-fixture-mark'));
    const line = { row: 0, text: 'WC1', height: 2, bold: false, place: 'in' as const };
    const outline = (target: typeof tag.target) =>
      must(closedShape({ ...tag, target }, [line] as never, false).outline ?? undefined);
    const [round, sharp] = [outline('fixture'), outline('furniture')];
    expect([round.length, sharp.length]).toEqual([20, 4]);
    const top = (o: typeof round) => Math.max(...o.map((p) => p.y));
    expect(top(round)).toBeCloseTo(top(sharp), 9);
    expect(Math.max(...round.map((p) => p.x))).toBeCloseTo(Math.max(...sharp.map((p) => p.x)), 9);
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

  it(`${T}: štítek nekryje název místnosti, ani když mu zbývá jen místo u dveří`, () => {
    const m = buildSample(must(findSample('koupelna-osa')), sequentialIds());
    const room2 = must(Object.values(m.rooms).find((r) => r.name === 'Koupelna 2'));
    const editor = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(5000) });
    expect(editor.execute('fixture.tag', { roomId: room2.id }).ok).toBe(true);
    const view = must(Object.values(editor.model.views).find((v) => v.storeyId === room2.storeyId));
    const geo = allRoomGeometry(editor.model, room2.storeyId).get(room2.id);
    const stamp = stampBox(editor.model, view, room2, geo);
    if (!stamp) throw new Error('Místnost nemá razítko');
    const under = fixtureTags(editor.model, room2).filter((d) => {
      const at = d.shape.kind === 'label' ? d.shape.elbow : stamp.at;
      return Math.abs(at.x - stamp.at.x) < stamp.halfW && Math.abs(at.y - stamp.at.y) < stamp.halfH;
    });
    expect(under).toEqual([]);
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

  it(`${T}: jeden štítek jde založit i příkazem draft.create`, () => {
    const c = bath();
    const at = { x: 1350, y: 1000 };
    c.ai.call('draft.create', {
      storeyId: c.storeyId,
      shape: { kind: 'label', tip: at, elbow: at, text: '', link: { elementId: c.wc, spot: 'fixture' } },
    });
    expect(c.tags()).toMatchObject([{ text: 'WC1', at }]);
  });

  it(`${T}: místnost bez předmětů řekne proč`, () => {
    const c = bath();
    c.ai.call('item.delete', { itemIds: [c.wc, c.basin, c.shower] });
    expect(() => c.tag()).toThrow(/není žádný zařizovací předmět/);
  });
});

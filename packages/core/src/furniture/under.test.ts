// Pořadí nábytku pod kurzorem v půdorysu (uživatel 2026-12-22: „nenašel jsem volbu na desku, zapuštěné a pod desku“ –
// klik na umyvadlo vybíral skříň): co leží nahoře na druhém, má přednost.
import { describe, expect, it } from 'vitest';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { sectionPickAt } from '../section/pick.ts';
import { furnitureUnder } from './under.ts';

const N = 'základ 19 osazení 13';
const BOX = { width: 900, height: 760, depth: 600, plinth: 100 };

function stand() {
  const f = fixture();
  const cab = (x: number, extra = {}) =>
    f.run('cabinet.create', { storeyId: f.storeyId, point: { x, y: 0 }, ...BOX, top: 'rails', ...extra })[0]!;
  const cabinet = cab(0);
  const [worktop] = f.run('worktop.create', { cabinetIds: [cabinet] });
  return { f, cab, cabinet, worktop: worktop! };
}
const under = (f: Fixture, x: number, y: number, inside = false) =>
  furnitureUnder(f.model, f.model.views[f.viewId]!, { x, y }, 5, inside).map((h) => h.id);
const put = (f: Fixture, template: string, extra = {}) =>
  f.run('item.place', { template, storeyId: f.storeyId, point: { x: 450, y: 490 }, ...extra })[0]!;

describe(`${N}: klik vybere předmět, který leží nahoře`, () => {
  it.each(['top', 'recessed', 'under'])(`${N}: umyvadlo osazené %s je první, vedle něj skříň`, (kind) => {
    const { f, cabinet, worktop } = stand();
    const id = put(f, 'washbasinTop', { seating: { kind } });
    expect(under(f, 450, 300)).toEqual([id, cabinet]);
    expect(under(f, 450, 300, true)).toEqual([id, cabinet, worktop]);
    expect(under(f, 60, 60)).toEqual([cabinet]);
  });

  it(`${N}: dřez a varná deska v desce, předmět stojící na desce volně i s uložením`, () => {
    for (const template of ['sink', 'hob', 'printer']) {
      const { f, cabinet } = stand();
      const id = put(f, template, template === 'printer' ? { mount: { kind: 'face', side: 'top' } } : {});
      expect(under(f, 450, 300)).toEqual([id, cabinet]);
      f.run('item.update', { itemId: id, mount: { kind: 'free' } });
      if (template === 'printer') expect(under(f, 450, 300)).toEqual([id, cabinet]);
    }
  });

  it(`${N}: závěsná skříňka nad umyvadlem ho nezakryje, nástavec na skříňce má přednost před ní`, () => {
    const { f, cab, cabinet } = stand();
    const id = put(f, 'washbasinTop');
    const wall = cab(0, { elevation: 1500, plinth: 0, height: 600 });
    expect(under(f, 450, 300)[0]).toBe(id);
    expect(under(f, 60, 60)).toEqual([cabinet, wall]);
    const top = Math.max(...f.model.cabinets[wall]!.boards.map((b) => b.z + b.thickness));
    const upper = cab(0, { elevation: 1500 + top, plinth: 0, height: 400 });
    expect(under(f, 60, 60)[0]).toBe(upper);
  });

  it(`${N}: předmět na polici uvnitř skříně zůstane za skříní, na horním dílci je první`, () => {
    const f = fixture();
    const extra = { storeyId: f.storeyId, point: { x: 0, y: 0 }, ...BOX, top: 'board', shelves: 1 };
    const [cabinet] = f.run('cabinet.create', extra);
    const flat = f.model.cabinets[cabinet!]!.boards.filter(
      (b) => b.orientation !== 'front' && b.orientation !== 'side',
    ).sort((a, b) => a.z - b.z);
    const on = (boardId: string) =>
      put(f, 'printer', { mount: { kind: 'face', side: 'top', host: { board: [cabinet!, boardId] } } });
    const inside = on(flat[0]!.id);
    expect(under(f, 450, 300)).toEqual([cabinet, inside]);
    const above = on(flat.at(-1)!.id);
    expect(under(f, 450, 300)).toEqual([above, cabinet, inside]);
  });

  it(`${N}: židle pod deskou stolu zůstane až za stolem`, () => {
    const { f, cabinet } = stand();
    const id = put(f, 'chair');
    expect(under(f, 450, 300)).toEqual([cabinet, id]);
  });

  it(`${N}: v řezu a v pohledu vybere klik do umyvadla umyvadlo`, () => {
    const { f, cabinet } = stand();
    const id = put(f, 'washbasinTop', { seating: { kind: 'recessed', above: 60 } });
    const make = (kind: string, y: number) => {
      const p = { start: { x: -500, y }, end: { x: 1500, y }, direction: 'left', kind };
      const [sec] = f.run('section.create', p);
      return f.model.sections[sec!]!;
    };
    const it0 = f.model.items[id]!;
    const rim = it0.elevation + 140 - 10;
    // V řezu středem je u x = 450 za prázdnou mísou její zadní stěna.
    expect(sectionPickAt(f.model, make('section', 300), { x: 950, y: rim }, 20)[0]).toBe(id);
    const front = make('elevation', -800);
    expect(sectionPickAt(f.model, front, { x: 950, y: rim }, 5)[0]).toBe(id);
    expect(sectionPickAt(f.model, front, { x: 950, y: 400 }, 5)[0]).toBe(cabinet);
  });
});

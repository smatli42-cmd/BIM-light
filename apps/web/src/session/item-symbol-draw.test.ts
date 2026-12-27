// Standard ručního kreslení, etapa RK5: značka typu předmětu se kreslí v okně Editoru 2D, tedy společným
// kreslicím motorem. Hlídá schopnosti, které malému editoru značek chyběly (délka a úhel číslem, Backspace,
// Shift), a to, co uměl (přichycení k podkladu těles, uzavření klikem na první bod, uložení značky, Zpět).
import { buildSample, findSample, paperDrafts, sequentialIds, type Vec2 } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Editor2DInput } from '../interaction/editor2d/host.ts';
import { closeEditor2D, editor2dBlock } from './editor2d.ts';
import { editItemSymbol } from './item-symbol.ts';
import { Session } from './session.ts';

const R = 'standard-rucni-kresleni RK5';

function setup(tool: 'draftLine' | 'draftPolyline') {
  const s = new Session(buildSample(findSample('zarizovaci-predmety')!, sequentialIds()));
  const typeId = Object.values(s.model.itemTypes)[0]!.id;
  expect(editItemSymbol(s, typeId, 'medium')).toBe(true);
  const id = editor2dBlock(s)!;
  const h = new Editor2DInput(s, id);
  h.v.resize(1000, 800);
  h.fit();
  const all = () => paperDrafts(s.model, 'block', id);
  const known = new Set(all().map((d) => d.id));
  const added = () => all().filter((d) => !known.has(d.id));
  s.setTool(tool);
  const move = (p: Vec2, shift = false, alt = true) => h.move(h.v.toScreen(p), shift, alt);
  const click = (p: Vec2, shift = false, alt = true) => {
    move(p, shift, alt);
    h.down(h.v.toScreen(p), 0, shift, alt);
    h.up();
  };
  const type = (...keys: string[]) =>
    keys.forEach((key) =>
      h.key({ key, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false } as KeyboardEvent),
    );
  return { s, typeId, h, all, added, move, click, type };
}

describe(`${R}: značka předmětu v Editoru 2D`, () => {
  it(`${R}: délka číslem a Enter; Shift drží 0° / 90°`, () => {
    const { added, move, click, type } = setup('draftLine');
    click({ x: 100, y: 100 });
    move({ x: 200, y: 108 }, true, false);
    type('1', '5', '0', 'Enter');
    const a = added()[0]?.shape;
    if (a?.kind !== 'line') throw new Error('čára chybí');
    expect(a.b.x - a.a.x).toBeCloseTo(150);
    expect(a.b.y).toBeCloseTo(a.a.y);
  });

  it(`${R}: Backspace ubere poslední bod, klik na první bod řetěz uzavře`, () => {
    const { h, added, click, type } = setup('draftPolyline');
    click({ x: 50, y: 50 });
    click({ x: 250, y: 50 });
    click({ x: 250, y: 200 });
    click({ x: 90, y: 260 });
    type('Backspace');
    expect(h.draft.tool?.points).toHaveLength(3);
    click({ x: 50, y: 50 });
    const a = added()[0]?.shape;
    if (a?.kind !== 'polyline') throw new Error('řetěz chybí');
    expect(a.path.closed).toBe(true);
    expect(a.path.points).toHaveLength(3);
  });

  it(`${R}: bod se přichytí ke kresbě značky a podkladu těles, Alt přichycení vypne`, () => {
    const { h, all, move } = setup('draftLine');
    const p = all().flatMap((d) =>
      d.shape.kind === 'polyline' ? d.shape.path.points : d.shape.kind === 'line' ? [d.shape.a] : [],
    )[0]!;
    const near = { x: p.x + h.v.px(3), y: p.y + h.v.px(3) };
    move(near, false, false);
    expect(h.draft.tool?.label).not.toBeNull();
    expect(h.draft.tool?.cur).not.toEqual(h.v.toWorld(h.v.toScreen(near)));
    move(near);
    expect(h.draft.tool?.label).toBeNull();
  });

  it(`${R}: Hotovo uloží vlastní značku typu jedním krokem Zpět`, () => {
    const { s, typeId, click } = setup('draftLine');
    expect(s.model.itemTypes[typeId]?.planSymbols?.medium).toBeUndefined();
    click({ x: 50, y: 50 });
    click({ x: 250, y: 50 });
    closeEditor2D(s, true);
    expect(s.model.itemTypes[typeId]?.planSymbols?.medium).toBeTruthy();
    s.undo();
    expect(s.model.itemTypes[typeId]?.planSymbols?.medium).toBeUndefined();
  });
});

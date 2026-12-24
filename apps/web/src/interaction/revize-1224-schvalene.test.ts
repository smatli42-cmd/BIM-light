// Revize 2026-12-24, body schválené k opravě: klik mimo číslo kóty (36), Stěna z čáry (38), 2D symboly (39).
import type { Id, Vec2, Wall } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Viewport } from '../canvas/viewport.ts';
import { closeEditor2D, newSymbol } from '../session/editor2d.ts';
import { Session } from '../session/session.ts';
import { activate } from '../session/windows.ts';
import { Controller } from './controller.ts';
import { tempDimViews } from './temp-layout.ts';
import { editTemp } from './value-edit.ts';

/** Půdorys 0,1 px/mm ovládaný body v mm. */
function plan() {
  const s = new Session();
  s.viewport.s = 0.1;
  const c = new Controller(s);
  const raw = (p: Vec2, alt = false) => ({
    ...s.viewport.toScreen(p),
    button: 0,
    shift: false,
    ctrl: false,
    alt,
  });
  const make = (name: string, params: unknown): Id => {
    const r = s.run(name, params);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return r.created[0] as Id;
  };
  const wall = (a: Vec2, b: Vec2) =>
    make('wall.create', {
      storeyId: s.storeyId,
      typeId: s.wallTypeId,
      path: { kind: 'line', start: a, end: b },
    });
  const click = (p: Vec2, alt = false) => (c.move(raw(p, alt)), c.down(raw(p, alt)), c.up(raw(p, alt)));
  return { s, c, make, wall, click };
}

describe('revize 2026-12-24 / RR-27: klik mimo rozepsané číslo kóty', () => {
  function editing() {
    const x = plan();
    const id = x.wall({ x: 0, y: 0 }, { x: 4000, y: 0 });
    x.s.selection.only('wallIds', [id]);
    const view = tempDimViews(x.s).find((v) => v.temp.kind === 'length');
    if (!view) throw new Error('dočasná kóta délky chybí');
    editTemp(x.s, view);
    const length = () => {
      const p = (x.s.model.elements[id] as Wall).path;
      return Math.round(Math.hypot(p.end.x - p.start.x, p.end.y - p.start.y));
    };
    return { ...x, length };
  }
  const AWAY = { x: 9000, y: 9000 };

  it('RR-27: klik jinam číslo potvrdí a pole zavře, je to jeden krok Zpět', () => {
    const { s, click, length } = editing();
    s.valueEdit!.typed = '3000';
    click(AWAY);
    expect(length()).toBe(3000);
    expect(s.valueEdit).toBeNull();
    s.undo();
    expect(length()).toBe(4000);
  });

  it('RR-27: číslo potvrdí i klik do druhého okna s jiným podlažím', () => {
    const { s, make, length } = editing();
    const storeyId = make('storey.insert', { storeyId: s.storeyId, where: 'above' });
    const other = Object.values(s.model.views).find((v) => v.storeyId === storeyId);
    s.windows.push({ viewId: other!.id, viewport: new Viewport() });
    s.valueEdit!.typed = '3000';
    activate(s, 1);
    expect(length()).toBe(3000);
    expect(s.storeyId).toBe(storeyId);
  });

  it('RR-27: nepřepsané číslo klik jen zavře a model se nezmění (RR-102)', () => {
    const { s, click } = editing();
    const before = s.model;
    s.valueEdit!.typed = s.valueEdit!.value;
    click(AWAY);
    expect(s.model).toBe(before);
    expect(s.valueEdit).toBeNull();
  });
});

describe('revize 2026-12-24 / 38: Stěna z čáry', () => {
  it('38: nová stěna převezme zvolenou referenční čáru a stranu', () => {
    const { s, make, click } = plan();
    make('draft.create', {
      storeyId: s.storeyId,
      shape: { kind: 'line', a: { x: 0, y: 0 }, b: { x: 4000, y: 0 } },
    });
    s.setTool('pickline');
    s.wallRefLine = 'axis';
    s.wallSide = 'right';
    click({ x: 2000, y: 0 });
    const [w] = Object.values(s.model.elements) as Wall[];
    expect(w).toMatchObject({ referenceLine: 'axis', side: 'right' });
  });
});

describe('revize 2026-12-24 / 39: vkládání 2D symbolů', () => {
  function symbols() {
    const x = plan();
    const id = newSymbol(x.s) as Id;
    x.make('draft.create', {
      blockId: id,
      shape: { kind: 'line', a: { x: 0, y: 0 }, b: { x: 5, y: 0 } },
    });
    closeEditor2D(x.s, true);
    x.wall({ x: 0, y: 0 }, { x: 4000, y: 0 });
    x.s.setTool('symbol');
    const placed = () => Object.values(x.s.model.symbols);
    return { ...x, placed };
  }

  it('39: bod vložení se přichytí ke konci stěny, s Alt zůstane pod myší', () => {
    const { s, click, c, placed } = symbols();
    click({ x: 4030, y: 20 });
    c.key({ key: 'Enter', shift: false, ctrl: false, alt: false });
    expect(placed()[0]?.at).toEqual({ x: 4000, y: 0 });
    expect(s.tool.id).toBe('symbol');
    click({ x: 4030, y: 20 }, true);
    c.key({ key: 'Enter', shift: false, ctrl: false, alt: false });
    expect(placed()[1]?.at.x).toBeCloseTo(4030);
    expect(placed()[1]?.at.y).toBeCloseTo(20);
  });

  it('39: druhý klik natočí symbol po krocích 15° a ukáže přichycení', () => {
    const { s, click, placed } = symbols();
    click({ x: 4030, y: 20 });
    expect(s.tool.overlay().snap?.label).toBeTruthy();
    click({ x: 6000, y: 2020 });
    expect(placed()[0]?.angleDeg).toBe(45);
  });
});

// Okno nad dlouhým prázdným otvorem jiné stěny (vikýř): klik, zvýraznění, Tab a pravé tlačítko v půdorysu.
import type { Id, Vec2 } from '@bim-light/core';
import { expect, it } from 'vitest';
import { Session } from '../../../session/session.ts';
import { Controller } from '../../controller.ts';

const V = 'nálezy z praxe 1. 1. 2027 / výběr okna ve vikýři';

function plan() {
  const s = new Session();
  s.viewport.s = 0.1;
  const c = new Controller(s);
  const run = (name: string, params: unknown): Id => {
    const r = s.run(name, params);
    if (!r.ok) throw new Error(`${name}: ${r.error.message}`);
    return r.created[0] as Id;
  };
  const wall = () =>
    run('wall.create', {
      storeyId: s.storeyId,
      typeId: Object.keys(s.model.wallTypes)[0],
      path: { kind: 'line', start: { x: 0, y: 0 }, end: { x: 10000, y: 0 } },
    });
  const hole = run('opening.create', { wallId: wall(), offset: 200, width: 9600 });
  const window = run('window.place', { wallId: wall(), template: 'okno-1k', offset: 2000, sill: 900 });
  s.selection.clear();
  const raw = (p: Vec2, button: number) => ({
    ...{ ...s.viewport.toScreen(p), button },
    ...{ shift: false, ctrl: false, alt: false },
  });
  return {
    ...{ s, c, hole, window },
    press: (p: Vec2, button = 0) => (c.move(raw(p, button)), c.down(raw(p, button)), c.up(raw(p, button))),
    hover: (p: Vec2) => c.move(raw(p, 0)),
    tab: () => c.key({ key: 'Tab', shift: false, ctrl: false, alt: false }),
  };
}
const ON = { x: 2300, y: 150 };

it(`${V}: klik vybere okno, mimo okna prázdný otvor`, () => {
  const t = plan();
  t.press(ON);
  expect(t.s.selection.openings).toEqual([t.window]);
  t.s.selection.clear();
  t.press({ x: 8000, y: 150 });
  expect(t.s.selection.openings).toEqual([t.hole]);
});

it(`${V}: Tab dojde na prázdný otvor, klik ho vybere a pravé tlačítko ho nechá vybraný`, () => {
  const t = plan();
  t.hover(ON);
  t.tab();
  t.press(ON);
  expect(t.s.selection.openings).toEqual([t.hole]);
  t.press(ON, 2);
  expect(t.s.selection.openings).toEqual([t.hole]);
  t.s.selection.clear();
  t.press(ON, 2);
  expect(t.s.selection.openings).toEqual([t.window]);
});

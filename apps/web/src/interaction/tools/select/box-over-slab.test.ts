// Zkušební stavby 4-4: rámeček výběru začatý v místnosti nesmí posunout desku pod ní.
import type { Vec2 } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from '../../../session/session.ts';
import type { PointerInfo } from '../../types.ts';
import { SelectTool } from './select-tool.ts';

function setup() {
  const s = new Session();
  const run = (name: string, p: Record<string, unknown>) => {
    const r = s.run(name, { storeyId: s.storeyId, ...p });
    return r.ok ? (r.created[0] as string) : '';
  };
  const typeId = Object.keys(s.model.slabTypes)[0];
  const slab = run('slab.create', { typeId, rect: { a: { x: 0, y: 0 }, b: { x: 8000, y: 6000 } } });
  const path = { kind: 'line', start: { x: 3000, y: 1000 }, end: { x: 3000, y: 4000 } };
  const wall = run('wall.create', { typeId: s.wallTypeId, path });
  s.selection.clear();
  const tool = new SelectTool(s);
  const at = (world: Vec2): PointerInfo => ({
    screen: s.viewport.toScreen(world),
    world,
    button: 0,
    shift: false,
    ctrl: false,
    alt: false,
  });
  const drag = (a: Vec2, b: Vec2) => {
    tool.down(at(a));
    tool.move(at({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }));
    tool.move(at(b));
    tool.up(at(b));
  };
  const origin = () => {
    const e = s.model.elements[slab];
    return e?.category === 'slab' ? e.outline[0] : null;
  };
  return { s, slab, wall, drag, origin };
}

describe('zkušební stavby 4-4 / pravidla-interakce, Výběr: tažení z prázdného místa = rámeček', () => {
  it('tah z plochy nevybrané desky vybere rámečkem a desku neposune', () => {
    const { s, wall, drag, origin } = setup();
    drag({ x: 1500, y: 500 }, { x: 4500, y: 4500 });
    expect(origin()).toEqual({ x: 0, y: 0 });
    expect(s.selection.walls).toEqual([wall]);
    expect(s.selection.slabs).toEqual([]);
  });

  it('klik desku vybere a vybraná se tahem z plochy posune', () => {
    const { s, slab, drag, origin } = setup();
    drag({ x: 6000, y: 3000 }, { x: 6000, y: 3000 });
    expect(s.selection.slabs).toEqual([slab]);
    drag({ x: 6000, y: 3000 }, { x: 7000, y: 3000 });
    expect(origin()).toEqual({ x: 1000, y: 0 });
  });
});

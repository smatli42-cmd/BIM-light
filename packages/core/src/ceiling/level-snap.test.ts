// Přichycení úrovně při tahu (maketa podhledů): stěna a osa místnosti do 130 mm, osa stolu, jinak krok 50 mm.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { dragLevelBox, snapLevelBox, tablesUnder } from './level-snap.ts';
import { flat } from './testing.ts';

const P = 'navrh-podhledy P3: přichycení';
const at = (x0: number, y0: number, w = 1800, d = 900) => ({ x0, y0, x1: x0 + w, y1: y0 + d });

function setup() {
  const t = flat();
  const id = t.add({ clearHeight: 2650 });
  return { ...t, s: t.ceiling(id) };
}

describe(P, () => {
  it(`${P} ke stěně do 130 mm, dál krok po 50 mm`, () => {
    const { s } = setup();
    const near = snapLevelBox(s, [], at(120, 1012));
    expect([near.box.x0, near.box.y0, near.label]).toEqual([0, 1000, 'stěna']);
    expect(near.guides).toHaveLength(1);
    const far = snapLevelBox(s, [], at(140, 1012));
    expect([far.box.x0, far.label]).toEqual([150, null]);
    // Pravá stěna: ke stěně jde pravá strana.
    expect(snapLevelBox(s, [], at(7200 - 1800 + 90, 1012)).box.x1).toBe(7200);
  });

  it(`${P} středem na osu místnosti v obou směrech`, () => {
    const { s } = setup();
    const r = snapLevelBox(s, [], at(2700 + 100, 2050 - 100));
    expect(r.box).toEqual(at(2700, 2050));
    expect([r.label, r.guides.length]).toEqual(['osa místnosti', 2]);
  });

  it(`${P} na osu stolu pod úrovní`, () => {
    const { s, f, room } = setup();
    f.run('item.place', { storeyId: room().storeyId, template: 'table', point: vec(1900, 2300) });
    const tables = tablesUnder(f.model, s);
    expect(tables).toHaveLength(1);
    const r = snapLevelBox(s, tables, at(1000 + 80, 1850 - 60));
    expect([r.label, (r.box.x0 + r.box.x1) / 2]).toEqual(['osa stolu', 1900]);
  });

  it(`${P} úroveň tahem nevyjede z podhledu a kreslený obdélník končí na stěně`, () => {
    const { s } = setup();
    expect(snapLevelBox(s, [], at(-900, 1000)).box.x0).toBe(0);
    expect(dragLevelBox(s.plan, vec(90, 3480), vec(3610, 4950))).toEqual({
      x0: 0,
      y0: 3500,
      x1: 3600,
      y1: 5000,
    });
  });
});

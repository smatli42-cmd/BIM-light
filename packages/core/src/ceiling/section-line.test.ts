// Řez podhledem pro rozvržení Dvě okna (maketa podhledů): kudy vede, který hotový se použije a jaký výřez ukáže.
import { describe, expect, it } from 'vitest';
import type { Section } from '../section/types.ts';
import { ceilingSectionBox, ceilingSectionLine, sectionThrough } from './section-line.ts';
import { flat, living } from './testing.ts';

const P = 'navrh-podhledy maketa dvě okna';

describe(P, () => {
  it(`${P}: řez jde kratším směrem místnosti a středem ostrůvku, bez něj středem podhledu`, () => {
    const t = living();
    expect(ceilingSectionLine(t.s())).toEqual([
      { x: 1900, y: -700 },
      { x: 1900, y: 5700 },
    ]);
    const f = flat();
    expect(ceilingSectionLine(f.ceiling(f.add({ clearHeight: 2600 })))[0].x).toBe(3600);
  });

  it(`${P}: použije hotový řez, který podhledem prochází; vedle vedený řez ani pohled ne`, () => {
    const t = living();
    const make = (x: number, kind = 'section') =>
      t.f.run('section.create', { kind, start: { x, y: -700 }, end: { x, y: 5700 } })[0];
    make(9000);
    make(2000, 'elevation');
    expect(sectionThrough(t.f.model, t.s())).toBeNull();
    const id = make(3000);
    expect(sectionThrough(t.f.model, t.s())?.id).toBe(id);
  });

  it(`${P}: výřez ukazuje jen horní část místnosti se stropem a celou šířku podhledu`, () => {
    const t = living();
    const [start, end] = ceilingSectionLine(t.s());
    const [id] = t.f.run('section.create', { start, end });
    const box = ceilingSectionBox(t.s(), t.f.model.sections[id ?? ''] as Section);
    const { structure } = t.s();
    expect(box).toEqual({ x0: 0, x1: 6400, y0: structure - 1240, y1: structure + 320 });
  });
});

// Zakončení vrstev typu stěny na volném konci a u otvoru (docs/editor-typu-skladby.md, akceptační list 5).
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import { height3000, plainType } from '../testing/stacked-wall.ts';
import { wallGeometry } from '../wall/geometry.ts';
import type { LayerWrap } from '../wall/types.ts';

const DOC = 'editor-typu-skladby / pásy';
const v = (x: number, y: number) => ({ x, y });

/** Stěna 480 (omítky 10 mm) podél x, vně nahoře, s dveřmi 1500–2500. */
function scene(wrap: { openings?: LayerWrap; ends?: LayerWrap }, alongLeft = true) {
  const f = fixture();
  const typeId = plainType(f);
  if (wrap.openings || wrap.ends) f.run('wallType.setWrap', { typeId, ...wrap });
  const ends = alongLeft ? [v(0, 0), v(4000, 0)] : [v(4000, 0), v(0, 0)];
  const wall = f.line(ends[0] as never, ends[1] as never, {
    typeId,
    height: height3000(f),
    side: alongLeft ? 'left' : 'right',
  });
  f.run('opening.create', { wallId: wall, offset: 1500, width: 1000, height: 2100, sill: 0 });
  const g = wallGeometry(f.model, f.wall(wall));
  /** Vrstva (pořadí ve skladbě) v bodě půdorysu; −1 = nic. */
  const at = (x: number, y: number) =>
    g.layers.findIndex((l) =>
      l.polygons.some((r) =>
        r.reduce((inside, p, i) => {
          const q = r[(i + 1) % r.length] ?? p;
          const hit = p.y > y !== q.y > y && x < p.x + ((q.x - p.x) * (y - p.y)) / (q.y - p.y);
          return hit ? !inside : inside;
        }, false),
      ),
    );
  return { g, at };
}
/** Vrstvy těsně u hrany `x` napříč stěnou: vnitřní omítka, zdivo, izolace, vnější omítka. */
const across = (at: (x: number, y: number) => number, x: number) => [5, 150, 400, 475].map((y) => at(x, y));

describe(`${DOC}: zakončení vrstev`, () => {
  it(`${DOC} 5: volný konec – žádné, vnější, vnitřní; obě = dnešní kresba`, () => {
    for (const left of [true, false]) {
      expect(across(scene({ ends: 'none' }, left).at, 5)).toEqual([0, 1, 2, 3]);
      expect(across(scene({ ends: 'exterior' }, left).at, 5)).toEqual([3, 3, 3, 3]);
      expect(across(scene({ ends: 'interior' }, left).at, 5)).toEqual([0, 0, 0, 0]);
    }
    const both = scene({ ends: 'both' });
    expect(both.g.layers.map((l) => l.polygons)).toEqual(scene({}).g.layers.map((l) => l.polygons));
  });

  it(`${DOC} 5: ostění otvoru – žádné, vnější, vnitřní; hloubka vrstev uvnitř stěny se nemění`, () => {
    expect(across(scene({ openings: 'none' }).at, 1505)).toEqual([-1, -1, -1, -1]);
    expect(across(scene({ openings: 'none' }).at, 1495)).toEqual([0, 1, 2, 3]);
    expect(across(scene({ openings: 'exterior' }).at, 1505)).toEqual([3, 3, 3, 3]);
    expect(across(scene({ openings: 'interior' }).at, 2495)).toEqual([0, 0, 0, 0]);
    expect(across(scene({ openings: 'exterior' }).at, 1000)).toEqual([0, 1, 2, 3]);
    // Volba u otvoru se netýká volného konce a naopak.
    expect(across(scene({ openings: 'none' }).at, 5)).toEqual(across(scene({}).at, 5));
    expect(across(scene({ ends: 'none' }).at, 1505)).toEqual(across(scene({}).at, 1505));
  });
});

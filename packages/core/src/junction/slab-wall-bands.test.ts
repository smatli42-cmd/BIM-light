// Deska přes hranici soklu a hlavního pásu stěny (fronta R1225-2).
import { describe, expect, it } from 'vitest';
import { clipRect, planePolygon, polygonsArea } from '../covering/polygon.ts';
import { vec } from '../geometry/index.ts';
import { SLABS_SOURCE } from '../schedule/source-slabs.ts';
import { slabCut, wallCut } from '../section/cut.ts';
import { sectionFrame } from '../section/frame.ts';
import type { Slab } from '../slab/types.ts';
import { slabSolids } from '../solids-3d/slab-solids.ts';
import { fixture } from '../testing/fixture.ts';
import { height3000, plinthType, solidsM3 } from '../testing/stacked-wall.ts';

const frame = sectionFrame({ points: [vec(3000, -3000), vec(3000, 3000)], direction: 'left', depth: null });

/** Stěna 6 m se soklem 300 mm (líc soklu o 20 mm za hlavním pásem) a ŽB strop 250 (s omítkou 260 mm) s vrškem `topOffset`. */
function scene(topOffset: number) {
  const f = fixture();
  const wall = f.line(vec(0, 0), vec(6000, 0), { typeId: plinthType(f), height: height3000(f) });
  const typeId = Object.values(f.model.slabTypes).find((t) => t.name === 'ŽB strop 250')!.id;
  const rect = { a: vec(1000, -2000), b: vec(5000, 2000) };
  const [id = ''] = f.run('slab.create', { storeyId: f.storeyId, typeId, rect, topOffset });
  const slab = f.model.elements[id] as Slab;
  const pieces = slabCut(f.model, slab, frame, null);
  const walls = wallCut(f.model, f.wall(wall), frame, null);
  const filter = { storeyIds: [], statuses: [], variants: 'all' };
  const rows = SLABS_SOURCE.rows(f.model, { filter, minOpeningArea: 0 } as never);
  const cutArea = pieces.reduce((s, p) => s + polygonsArea(p.shapes), 0);
  return {
    f,
    pieces,
    walls,
    cutArea,
    volume: rows[0]!.volume as number,
    solids: solidsM3(slabSolids(f.model, slab)),
  };
}

describe('fronta R1225-2: deska přes hranici soklu a hlavního pásu', () => {
  it('v řezu se deska se stěnou nikde nepřekrývá ani od ní neodstupuje', () => {
    const { pieces, walls } = scene(400);
    const both = pieces.flatMap((p) =>
      walls.flatMap((w) =>
        p.shapes.flatMap((a) => w.shapes.map((b) => polygonsArea(clipRect(planePolygon(a.outer), b.outer)))),
      ),
    );
    expect(Math.max(...both)).toBeLessThan(1);
    // Výška desky 140–400 přes celou šířku 4 m = deska + stěna beze zbytku.
    const slot = [vec(1000, 140), vec(5000, 140), vec(5000, 400), vec(1000, 400)];
    const inSlot = [...pieces, ...walls].reduce((s, p) => s + polygonsArea(clipRect(p.shapes, slot)), 0);
    expect(inSlot).toBeCloseTo(4000 * 260, -1);
  });

  it('výkaz, 3D a řez dávají stejný objem; pod hranicí i nad ní má deska svůj výřez', () => {
    const { cutArea, volume, solids } = scene(400);
    expect(volume).toBeCloseTo((cutArea * 4000) / 1e9, 4);
    expect(solids).toBeCloseTo(volume, 4);
    // Zateplení a omítka: sokl 160 mm × (140 + 10), hlavní pás 100 mm × (160 + 10).
    expect(volume).toBeCloseTo((4 * (4 * 260 - 0.15 * 160 - 0.17 * 100)) / 1000, 4);
  });

  it('deska celá v jednom pásu se nedělí', () => {
    const { pieces } = scene(1000);
    expect(pieces.every((p) => p.shapes.every((s) => s.outer.length === 4))).toBe(true);
  });
});

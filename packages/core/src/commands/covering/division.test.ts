// Příkazy dělení ploch (návrh `docs/navrh-deleni-ploch.md` 3.6) na severní stěně testovací koupelny
// (3000 × 3000, okno 900 × 600 v parapetu 1500, zóny sokl do 100 / obklad do 2100 / malba).
import { describe, expect, it } from 'vitest';
import { roomSurfaces } from '../../covering/surfaces.ts';
import { roomTiling } from '../../covering/tiles.ts';
import { coveringDivision } from '../../queries/covering-division.ts';
import { testBath } from '../../room-elevation/test-room.ts';
import { fixture } from '../../testing/fixture.ts';
import { tileLookOf } from '../../testing/tile-look.ts';

interface Part {
  id: string;
  typeId: string | null;
  cells: string[];
  box: { u0: number; u1: number; v0: number; v1: number };
  shape: string;
  area: number;
  neighbours: string[];
}

function setup() {
  const f = fixture();
  const b = testBath(f);
  const room = () => f.model.rooms[b.roomId]!;
  const s = roomSurfaces(f.model, room()).find((x) => x.place === 'wall' && x.wallId === b.north)!;
  const face = { roomId: b.roomId, surface: `${s.wallId}:${s.side}` };
  const parts = () => (coveringDivision.run(f.model, face) as { runs: { parts: Part[] }[] }).runs[0]!.parts;
  const part = (id: string) => parts().find((p) => p.id === id)!;
  const window = Object.values(f.model.openings).find((o) => o.hostId === b.north)!;
  return { f, b, room, face, parts, part, window };
}

describe('navrh-deleni-ploch / příkazy dělení', () => {
  it('3.6: mřížka 2 × 2 v zóně obkladu = čtyři díly, m² bez okna, sousedé přes hranu', () => {
    const { f, face, parts } = setup();
    expect(f.run('covering.divideGrid', { ...face, zone: 1, cols: 2, rows: 2 })).toEqual(
      expect.arrayContaining(['p1', 'p2', 'p3', 'p4']),
    );
    const ps = parts();
    expect(ps.map((p) => [p.id, p.box])).toEqual([
      ['p1', { u0: 0, u1: 1500, v0: 100, v1: 1100 }],
      ['p2', { u0: 1500, u1: 3000, v0: 100, v1: 1100 }],
      ['p3', { u0: 0, u1: 1500, v0: 1100, v1: 2100 }],
      ['p4', { u0: 1500, u1: 3000, v0: 1100, v1: 2100 }],
    ]);
    expect(ps.map((p) => p.area)).toEqual([1.5, 1.5, 1.2, 1.26]);
    expect(ps[0]!.neighbours).toEqual(expect.arrayContaining(['p2', 'p3']));
    expect(ps[0]!.neighbours).not.toContain('p4');
  });

  it('sloučit jde jen díly se společnou hranou (roh nestačí)', () => {
    const { f, face } = setup();
    f.run('covering.divideGrid', { ...face, zone: 1, cols: 2, rows: 2 });
    const r = f.editor.execute('covering.mergeParts', { ...face, parts: ['p1', 'p4'] });
    expect(r.ok).toBe(false);
  });

  it('příklad uživatele: 2 × 2, tři díly sloučit do L s obkladem, čtvrtý mozaika; L má jeden spárořez', () => {
    const { f, face, part, room, b } = setup();
    f.run('covering.divideGrid', { ...face, zone: 1, cols: 2, rows: 2 });
    f.run('covering.mergeParts', { ...face, parts: ['p1', 'p2', 'p3'], typeId: 'cov-tiling-300x600' });
    const [mosaic] = f.run('coveringType.create', {
      name: 'Mozaika 50',
      kind: 'tiling',
      appearanceId: tileLookOf(f, { width: 50, height: 50, joint: 2 }),
      align: 'center',
    });
    f.run('covering.setPart', { ...face, partId: 'p4', typeId: mosaic });
    const l = part('p1');
    expect(l.shape).toBe('polygon');
    expect(l.area).toBeCloseTo(1.5 + 1.5 + 1.2, 2);
    expect(l.box).toEqual({ u0: 0, u1: 3000, v0: 100, v1: 2100 });
    expect(part('p2')).toBeUndefined();
    expect(part('p4').typeId).toBe(mosaic);
    // Spárořez L: jedna plocha s klíčem počátku dílu, obrys L (bez okna) dává stejnou plochu.
    const t = roomTiling(f.model, room()).filter(
      (x) => x.surface.wallId === b.north && x.surface.region === 'p1',
    );
    expect(t).toHaveLength(1);
    expect(t[0]!.originKey).toBe(`${face.surface}#p1/p0`);
    expect(t[0]!.surface.area / 1e6).toBeCloseTo(l.area, 2);
  });

  it('podpisy buněk stojí i po posunu okna; jedno Zpět vrátí sloučení', () => {
    const { f, face, parts, window } = setup();
    f.run('covering.divideGrid', { ...face, zone: 1, cols: 2, rows: 2 });
    f.run('covering.mergeParts', { ...face, parts: ['p1', 'p2'] });
    const before = parts().map((p) => [p.id, p.cells, p.box]);
    f.run('opening.move', { openingIds: [window.id], distance: 400 });
    expect(parts().map((p) => [p.id, p.cells, p.box])).toEqual(before);
    f.editor.undo();
    f.editor.undo();
    expect(parts().map((p) => p.id)).toEqual(['p1', 'p2', 'p3', 'p4']);
  });

  it('Zrušit dělení více dílů najednou (Delete na výběru) = jeden krok Zpět', () => {
    const { f, face, parts } = setup();
    f.run('covering.divideGrid', { ...face, zone: 1, cols: 2, rows: 2 });
    f.run('covering.unmergePart', { ...face, partIds: ['p1', 'p4'] });
    expect(parts().map((p) => p.id)).toEqual(['p2', 'p3']);
    f.editor.undo();
    expect(parts().map((p) => p.id)).toEqual(['p1', 'p2', 'p3', 'p4']);
  });

  it('nová hranice zóny přečísluje vazby čar a díly drží místo', () => {
    const { f, face, parts, b } = setup();
    f.run('covering.divideGrid', { ...face, zone: 1, cols: 2, rows: 2 });
    const before = parts().map((p) => [p.id, p.box]);
    f.run('covering.setZones', {
      roomId: b.roomId,
      zones: [
        { typeId: 'cov-skirting-tiles', top: 50 },
        { typeId: 'cov-skirting-tiles', top: 100 },
        { typeId: 'cov-tiling-300x600', top: 2100 },
        { typeId: 'cov-paint-white', top: null },
      ],
    });
    expect(parts().map((p) => [p.id, p.box])).toEqual(before);
  });

  it('fronta R1208-7: stejný počet zón, jedna hranice zmizí a jiná přibude – čáry drží své hranice', () => {
    const { f, face, parts, b } = setup();
    f.run('covering.divideGrid', { ...face, zone: 1, cols: 2, rows: 2 });
    const upper = () =>
      parts()
        .map((p) => p.box)
        .filter((x) => x.v1 > 1200)
        .map((x) => [x.u0, x.u1, x.v0, x.v1]);
    const before = upper();
    // Sokl (hranice 100) pryč, přibyla hranice 2 500 nad obkladem.
    f.run('covering.setZones', {
      roomId: b.roomId,
      zones: [
        { typeId: 'cov-tiling-300x600', top: 2100 },
        { typeId: 'cov-skirting-tiles', top: 2500 },
        { typeId: 'cov-paint-white', top: null },
      ],
    });
    expect(upper()).toEqual(before);
  });

  it('fronta R1208-7: posun hranice zóny nechá čáry navázané na ni', () => {
    const { f, face, parts, b } = setup();
    f.run('covering.divideGrid', { ...face, zone: 1, cols: 2, rows: 2 });
    f.run('covering.setZone', { roomId: b.roomId, index: 1, top: 2300 });
    expect(Math.max(...parts().map((p) => p.box.v1))).toBe(2300);
  });
});

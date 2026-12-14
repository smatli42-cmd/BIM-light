// Dělení ploch D2 (návrh `docs/navrh-deleni-ploch.md` 3.3, 3.6, akceptační list D2 v části 7): šikmá čára
// (podkroví, schodiště), smazání a posun šikmé čáry, vazba svislé čáry na otvor. Severní stěna testovací
// koupelny 3000 × výška místnosti, okno 900 × 600 v parapetu 1500, zóny sokl / obklad do 2100 / malba.
import { describe, expect, it } from 'vitest';
import { roomSurfaces } from '../../covering/surfaces.ts';
import { roomTiling } from '../../covering/tiles.ts';
import { faceExtents } from '../../division/extent.ts';
import { freeLineBlocked } from '../../division/refs.ts';
import { freeLineAllowed } from './division.ts';
import { coveringDivision } from '../../queries/covering-division.ts';
import { elevationPanels, toDrawing } from '../../room-elevation/panels.ts';
import { snapOnPanel } from '../../room-elevation/regions.ts';
import { testBath } from '../../room-elevation/test-room.ts';
import { fixture } from '../../testing/fixture.ts';

interface Part {
  id: string;
  typeId: string | null;
  box: { u0: number; u1: number; v0: number; v1: number };
  shape: string;
  area: number;
}
interface Run {
  v1: number;
  parts: Part[];
  dividers: { id: string; dir: string; p?: { u: number; v: number }; q?: { u: number; v: number } }[];
}

function setup() {
  const f = fixture();
  const b = testBath(f);
  const room = () => f.model.rooms[b.roomId]!;
  const s = roomSurfaces(f.model, room()).find((x) => x.place === 'wall' && x.wallId === b.north)!;
  const face = { roomId: b.roomId, surface: `${s.wallId}:${s.side}` };
  const run = () => (coveringDivision.run(f.model, face) as { runs: Run[] }).runs[0]!;
  const part = (id: string) => run().parts.find((p) => p.id === id)!;
  const window = Object.values(f.model.openings).find((o) => o.hostId === b.north)!;
  const ext = () => faceExtents(f.model, room(), s.wallId!, s.side!)[0]!;
  const zoneArea = (z: number) =>
    roomSurfaces(f.model, room())
      .filter((x) => x.wallId === s.wallId && x.zone === z)
      .reduce((a, x) => a + x.area, 0);
  return { f, b, room, face, run, part, window, ext, zoneArea };
}

describe('navrh-deleni-ploch D2 / šikmá čára', () => {
  it('D2-1: šikmá čára přes malbu (podkroví) = lichoběžník a zbytek, m² sedí, obrys mnohoúhelník', () => {
    const { f, face, run, part } = setup();
    const top = run().v1;
    const created = f.run('covering.divide', {
      ...face,
      zone: 2,
      dir: 'free',
      a: { u: 0, v: 2300 },
      b: { u: 3000, v: 2700 },
    });
    expect(created).toEqual(['d1', 'p1', 'p2']);
    // Spodní kus: mezi hranicí zóny 2100 a šikmou čarou = 3000 × (200 + 600) / 2.
    expect(part('p1').area).toBeCloseTo(1.2, 2);
    expect(part('p2').area).toBeCloseTo((3000 * (top - 2100)) / 1e6 - 1.2, 2);
    expect(part('p1').shape).toBe('polygon');
    expect(run().dividers[0]).toMatchObject({
      id: 'd1',
      dir: 'free',
      p: { u: 0, v: 2300 },
      q: { u: 3000, v: 2700 },
    });
  });

  it('D2-2: krátká šikmá čára se protáhne k hranám dílu (Revit Divide Parts: čára od okraje k okraji)', () => {
    const { f, face, run } = setup();
    f.run('covering.divide', {
      ...face,
      zone: 2,
      dir: 'free',
      a: { u: 1000, v: 2400 },
      b: { u: 2000, v: 2500 },
    });
    const d = run().dividers[0]!;
    expect(d.p).toEqual({ u: 0, v: 2300 });
    expect(d.q).toEqual({ u: 3000, v: 2600 });
  });

  it('D2-3: spárořez dílu pod šikmou čarou je oříznutý šikmou hranou (plocha = lichoběžník)', () => {
    const { f, face, room } = setup();
    f.run('covering.divide', {
      ...face,
      zone: 2,
      dir: 'free',
      a: { u: 0, v: 2300 },
      b: { u: 3000, v: 2700 },
    });
    const s = roomSurfaces(f.model, room()).find((x) => x.region === 'p1')!;
    expect(s.area).toBeCloseTo(1.2e6, -2);
    const t = roomTiling(f.model, room()).find((x) => x.surface.id === s.id);
    expect(t === undefined || t.surface.area === s.area).toBe(true);
  });

  it('D2-4: smazání šikmé čáry spojí díly (větší vyhraje), Zpět ji vrátí', () => {
    const { f, face, run } = setup();
    f.run('covering.divide', {
      ...face,
      zone: 2,
      dir: 'free',
      a: { u: 0, v: 2300 },
      b: { u: 3000, v: 2700 },
    });
    f.run('covering.removeDivider', { ...face, dividerId: 'd1' });
    expect(run().dividers).toEqual([]);
    expect(run().parts.length).toBeLessThanOrEqual(1);
    f.editor.undo();
    expect(run().dividers.map((d) => d.id)).toEqual(['d1']);
  });

  it('D2-5: posun šikmé čáry (oba body) – díly zůstanou, plocha se změní', () => {
    const { f, face, run, part } = setup();
    f.run('covering.divide', {
      ...face,
      zone: 2,
      dir: 'free',
      a: { u: 0, v: 2300 },
      b: { u: 3000, v: 2700 },
    });
    f.run('covering.moveDivider', {
      ...face,
      dividerId: 'd1',
      pts: [
        { u: { from: 'start', d: 0 }, v: { from: 'floor', d: 2400 } },
        { u: { from: 'end', d: 0 }, v: { from: 'floor', d: 2800 } },
      ],
    });
    expect(run().parts.map((p) => p.id)).toEqual(['p1', 'p2']);
    expect(part('p1').area).toBeCloseTo(1.5, 2);
  });

  it('D2-6: svislá čára vázaná na pravé ostění okna jde s ním (okno širší o 500 mm)', () => {
    const { f, face, run, window, ext } = setup();
    const right = ext().refs![`opening:${window.id}:right`]!;
    f.run('covering.divide', { ...face, zone: 1, dir: 'v', d: 300, from: `opening:${window.id}:right` });
    const pos = () => (run().dividers[0] as unknown as { pos: number }).pos;
    expect(pos()).toBeCloseTo(right + 300, 0);
    f.run('opening.update', { openingIds: [window.id], width: 1400, anchor: 'start' });
    expect(Math.abs(pos() - (right + 300))).toBeCloseTo(500, 0);
    expect(run().parts.map((p) => p.id)).toEqual(['p1', 'p2']);
  });

  it('D2-6b: změna vazby na otvor nechá čáru na místě (moveDivider jen from)', () => {
    const { f, face, run, window } = setup();
    f.run('covering.divide', { ...face, zone: 1, dir: 'v', d: 2500, from: 'start' });
    f.run('covering.moveDivider', { ...face, dividerId: 'd1', from: `opening:${window.id}:axis` });
    const d = run().dividers[0] as unknown as { pos: number; from: string };
    expect(d.pos).toBeCloseTo(2500, 0);
    expect(d.from).toBe(`opening:${window.id}:axis`);
  });

  it('D2-7: bod dělení se přichytí ke spáře celé dlaždice obkladu (popisek „spára“)', () => {
    const { f, room, face } = setup();
    const panel = elevationPanels(f.model, room(), face.surface, 50).find((p) => p.place === 'wall')!;
    const joint = panel.tilings
      .flatMap((t) => t.layout.joints)
      .find((j) => Math.abs(j.a.x - j.b.x) < 0.5 && j.a.x > 50 && Math.min(j.a.y, j.b.y) < 800)!;
    expect(joint).toBeDefined();
    const q = { x: joint.a.x + 12, y: 700 };
    const r = snapOnPanel(room(), panel, toDrawing(panel, q), 20);
    expect(r.u?.label).toBe('spára');
    const xs = panel.tilings.flatMap((t) => t.layout.joints.map((j) => j.a.x));
    expect(xs.some((x) => Math.abs(x - r.point.x) < 1e-6)).toBe(true);
    expect(Math.abs(r.point.x - q.x)).toBeLessThanOrEqual(12);
  });

  it('D2-8 / Rozhodl Code 9: šikmá čára jen na rovinné stěně (oblouková odmítne)', () => {
    expect(freeLineAllowed({ path: { kind: 'line' } } as never)).toBe(true);
    expect(freeLineAllowed({ path: { kind: 'arc', bulge: 0.3 } } as never)).toBe(false);
    expect(freeLineAllowed(undefined)).toBe(true);
  });

  it('připomínka D2 / Rozhodl Code 9: na oblouku tlačítko Šikmo řekne proč (freeLineBlocked)', () => {
    expect(freeLineBlocked({ path: { kind: 'line' } })).toBeNull();
    expect(freeLineBlocked({ path: { kind: 'arc', bulge: 0.3 } })).toMatch(/jen na rovné stěně/);
  });
});

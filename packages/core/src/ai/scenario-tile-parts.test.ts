// AI scénář doplnění uživatele 2026-12-07 k výkresu obkladu (základy 6, 15): křížek na křížení spár,
// vlastní počátek každé oddělené části stěny (dveře rozdělí sokl) a zvýraznění úzkých řezů jen na přání –
// jen JSON voláními, stejné příkazy jako myš ve výkresu.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface Pt {
  x: number;
  y: number;
}
interface Origin {
  key: string;
  part?: string;
  cross: Pt;
  bounds?: { u0: number; v0: number; u1: number; v1: number };
  snaps: { u: { value: number; label: string }[] };
}

describe('AI scénář: části stěny s vlastním počátkem spárořezu', () => {
  it('rozhodnutí uživatele 2026-12-07 / 1–3: křížek na křížení spár, část za dveřmi zvlášť, úzké řezy volitelně', () => {
    const c = start();
    const [left] = room(c);
    // Dveře v levé stěně až k podlaze rozdělí sokl na dvě části.
    c.ai.call('opening.create', { wallId: left, offset: 1500, width: 900, height: 2000, sill: 0 });
    const [roomId] = c.ai.call<string[]>('room.create', {
      storeyId: c.storeyId,
      point: { x: 3000, y: 2000 },
    });
    c.ai.call('covering.setZones', {
      roomId,
      zones: [
        { typeId: 'cov-skirting-tiles', top: 100 },
        { typeId: 'cov-tiling-300x600', top: 1500 },
        { typeId: 'cov-paint-white', top: null },
      ],
    });
    c.ai.call('roomElevation.create', { roomId });
    const list = c.ai.call<
      { id: string; narrowCuts: boolean; panels: { wallId?: string; side?: string }[] }[]
    >('roomElevation.list', { roomId });
    const view = must(list[0]);
    const panel = must(view.panels.find((p) => p.wallId === left));
    const face = { roomId, place: 'wall', wallId: must(panel.wallId), side: must(panel.side) };
    const points = () => c.ai.call<Origin[]>('covering.originPoints', face);

    // 2: sokl je dveřmi rozdělený – dvě části soklu a obklad, každá s vlastním křížkem.
    const before = points();
    const sokl = before.filter((o) => o.bounds && o.bounds.v1 <= 100.5);
    expect(sokl).toHaveLength(2);
    expect(new Set(before.map((o) => o.key)).size).toBe(before.length);

    // 1: křížek části za dveřmi na hranu dveří = křížení spár přesně tam, druhá část se nehne.
    const right = must(sokl.find((o) => o.bounds!.u0 > 100));
    const jamb = must(
      right.snaps.u.find((s) => s.label === 'hrana otvoru' && Math.abs(s.value - right.bounds!.u0) < 1),
    );
    c.ai.call('covering.setOrigin', { ...face, part: right.part, at: { x: jamb.value, y: 0 } });
    const after = points();
    expect(must(after.find((o) => o.key === right.key)).cross).toEqual({ x: jamb.value, y: 0 });
    const other = must(sokl.find((o) => o.key !== right.key));
    expect(must(after.find((o) => o.key === other.key)).cross).toEqual(other.cross);

    // 3: úzké řezy se ve výkresu zvýrazní jen na přání.
    expect(view.narrowCuts).toBe(false);
    c.ai.call('roomElevation.update', { roomElevationId: view.id, narrowCuts: true });
    const on = c.ai.call<{ narrowCuts: boolean }[]>('roomElevation.list', { roomId });
    expect(must(on[0]).narrowCuts).toBe(true);
  });

  it('připomínka uživatele 2026-12-07 / D: strop v malbě a nika – výměra barvy a obkladu z rozpisky výkresu', () => {
    const c = start();
    const [left] = room(c);
    const [roomId] = c.ai.call<string[]>('room.create', {
      storeyId: c.storeyId,
      point: { x: 3000, y: 2000 },
    });
    c.ai.call('covering.setZones', {
      roomId,
      zones: [
        { typeId: 'cov-tiling-300x600', top: 1500 },
        { typeId: 'cov-paint-white', top: null },
      ],
    });
    c.ai.call('covering.assign', { roomId, place: 'ceiling', typeId: 'cov-paint-white' });
    type Row = { place: string; wallId?: string; side?: string; typeId: string | null; area: number };
    const rows = () => c.ai.call<Row[]>('covering.surfaces', { roomId });
    const side = must(rows().find((r) => r.place === 'wall' && r.wallId === left)).side;
    c.ai.call('opening.create', {
      wallId: left,
      offset: 1000,
      width: 600,
      height: 400,
      sill: 800,
      kind: 'niche',
      depth: 100,
      side,
    });
    expect(rows().filter((r) => r.place === 'jamb')).toHaveLength(5);
    c.ai.call('roomElevation.create', { roomId });
    type Legend = { typeId: string; areaM2: number };
    const e = must(
      c.ai.call<{ panels: { place: string }[]; legend: Legend[] }[]>('roomElevation.list', { roomId })[0],
    );
    expect(e.panels.some((p) => p.place === 'ceiling')).toBe(true);
    for (const typeId of ['cov-paint-white', 'cov-tiling-300x600']) {
      const sum = rows()
        .filter((r) => r.typeId === typeId)
        .reduce((a, r) => a + r.area, 0);
      expect(must(e.legend.find((l) => l.typeId === typeId)).areaM2).toBeCloseTo(sum, 1);
    }
  });
});

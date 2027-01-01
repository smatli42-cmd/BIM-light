// AI scénář podhledů (návrh podhledů P1 až P4): podhled do místnosti dvěma způsoby zadání výšky, vlastní obrys,
// skladba, kontroly a světlá výška místnosti – jen JSON voláními nástrojů, stejný výsledek jako v panelu.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface CeilingRow {
  id: string;
  mark: string;
  bound: boolean;
  clearHeight: number;
  drop: number;
  level: number;
  area: number;
  issues: string[];
}
interface Heights {
  clearHeight: number;
  structureHeight: number;
  volume: number;
  zones: { ceilingId: string | null; height: number; area: number }[];
}

describe('AI scénář: podhledy', () => {
  it('zkouska-podkrovi 31. 12. 2026 / objem místnosti: deska nad částí místnosti je v dotazu samostatná část', () => {
    const { ai, storeyId } = start();
    const typeId = must(ai.call<{ id: string }[]>('wallType.list')[0]).id;
    ai.call('wall.rectangle', { storeyId, typeId, a: { x: 0, y: 0 }, b: { x: 7800, y: 5600 } });
    const [roomId] = ai.call<string[]>('room.create', { storeyId, point: { x: 3000, y: 2500 } });
    const heights = () =>
      ai.call<Heights & { maxHeight: number; prevailingHeight: number }>('room.clearHeight', { roomId });
    const before = heights();
    const slabType = must(
      ai.call<{ id: string; name: string }[]>('slabType.list').find((t) => /strop/.test(t.name)),
    );
    const [slabId] = ai.call<string[]>('slab.create', {
      ...{
        storeyId,
        typeId: slabType.id,
        rect: { a: { x: 0, y: 0 }, b: { x: 2500, y: 5600 } },
        topOffset: 2600,
      },
    });
    const h = heights();
    expect(h.zones).toEqual([
      expect.objectContaining({ slabId, height: h.clearHeight }),
      expect.objectContaining({ open: true, height: before.clearHeight }),
    ]);
    expect([h.maxHeight, h.prevailingHeight]).toEqual([before.clearHeight, before.clearHeight]);
    const sum = h.zones.reduce((a, z) => a + (z.area * z.height) / 1000, 0);
    expect(h.volume).toBeCloseTo(sum, 1);
  });

  it('navrh-podhledy P1, P2: podhled v místnosti, světlá výška a objem, vlastní obrys a úprava skladby', () => {
    const { ai, storeyId } = start();
    const typeId = must(ai.call<{ id: string }[]>('wallType.list')[0]).id;
    ai.call('wall.rectangle', { storeyId, typeId, a: { x: 0, y: 0 }, b: { x: 7800, y: 5600 } });
    const [roomId] = ai.call<string[]>('room.create', { storeyId, point: { x: 3000, y: 2500 } });
    const heights = () => ai.call<Heights>('room.clearHeight', { roomId });
    const before = heights();
    const [id] = ai.call<string[]>('ceiling.create', { roomId, clearHeight: 2650 });
    const row = () => must(ai.call<CeilingRow[]>('ceiling.list', { roomId }).find((c) => c.id === id));
    expect(row()).toMatchObject({ mark: 'PO1', bound: true, clearHeight: 2650, issues: [] });
    expect(heights().clearHeight).toBe(2650);
    expect(heights().structureHeight).toBe(before.structureHeight);
    expect(heights().volume).toBeCloseTo(row().area * 2.65, 1);

    // Stejná výška zadaná odshora.
    ai.call('ceiling.update', { ceilingIds: [id], drop: before.structureHeight - 2650 });
    expect(row().clearHeight).toBe(2650);

    // Skladba z knihovny a úprava roštu.
    const po3 = must(
      ai.call<{ ref: string; mark: string }[]>('ceilingType.list').find((t) => t.mark === 'PO3'),
    );
    ai.call('ceiling.update', { ceilingIds: [id], typeId: po3.ref });
    expect(row().mark).toBe('PO3');

    // Vlastní obrys nad částí místnosti: dvě výšky.
    const points = [
      { x: 500, y: 500 },
      { x: 2500, y: 500 },
      { x: 2500, y: 2500 },
      { x: 500, y: 2500 },
    ];
    ai.call('ceiling.setOutline', { ceilingId: id, points });
    expect(row()).toMatchObject({ bound: false, area: 4 });
    expect(heights().zones.map((z) => z.ceilingId)).toEqual([id, null]);

    ai.call('ceiling.update', { ceilingIds: [id], clearHeight: 2100 });
    expect(ai.call<{ kind: string }[]>('ceiling.check').map((i) => i.kind)).toEqual(['low']);
    ai.call('ceiling.delete', { ceilingIds: [id] });
    expect(heights()).toEqual(before);
  });

  it('navrh-podhledy P3: úrovně, čela, posun ostrůvku a kontrola podílu jen příkazy', () => {
    const { ai, storeyId } = start();
    const typeId = must(ai.call<{ id: string }[]>('wallType.list')[0]).id;
    ai.call('wall.rectangle', { storeyId, typeId, a: { x: 0, y: 0 }, b: { x: 7800, y: 5600 } });
    const [roomId] = ai.call<string[]>('room.create', { storeyId, point: { x: 3000, y: 2500 } });
    const [ceilingId] = ai.call<string[]>('ceiling.create', { roomId, clearHeight: 2550 });
    interface Detail {
      levelList: { id: string; name: string; clearHeight: number; area: number }[];
      edges: { lower: { name: string }; length: number }[];
    }
    const get = () => ai.call<Detail>('ceiling.get', { ceilingId });
    const names = () => get().levelList.map((l) => l.name);
    expect(names()).toEqual(['Základní']);

    ai.call('ceiling.addLevel', { ceilingId, kind: 'band', width: 500 });
    const at = { center: { x: 3000, y: 2500 }, width: 1800, depth: 900 };
    const [levelId] = ai.call<string[]>('ceiling.addLevel', {
      ...{ ceilingId, kind: 'island', name: 'Nad stolem', clearHeight: 2350 },
      ...at,
    });
    expect(names()).toEqual(['Základní', 'Pás po obvodu', 'Nad stolem']);
    // Čela vznikla sama: ostrůvek má po celém obvodu 5,4 m.
    const around = () => get().edges.filter((e) => e.lower.name === 'Nad stolem');
    expect(around().reduce((a, e) => a + e.length, 0)).toBeCloseTo(5400, 0);

    ai.call('ceiling.moveLevel', { ceilingId, levelId, vector: { x: 500, y: 0 } });
    ai.call('ceiling.updateLevel', { ceilingId, levelId, width: 2000, clearHeight: 2400 });
    expect(must(get().levelList[2])).toMatchObject({ clearHeight: 2400, area: 1.8 });
    expect(ai.call<{ kind: string }[]>('ceiling.check')).toEqual([]);

    // Celá základní plocha pod 2 500 mm: víc než polovina místnosti.
    ai.call('ceiling.updateLevel', { ceilingId, levelId: 'base', clearHeight: 2450 });
    expect(ai.call<{ kind: string }[]>('ceiling.check').map((i) => i.kind)).toContain('low');

    ai.call('ceiling.deleteLevel', { ceilingId, levelId });
    expect(around()).toEqual([]);
  });
  it('navrh-podhledy P4: LED kaslík, výjimka úseku, záclonový kaslík a zaoblený ostrůvek s krčkem jen příkazy', () => {
    const { ai, storeyId } = start();
    const typeId = must(ai.call<{ id: string }[]>('wallType.list')[0]).id;
    ai.call('wall.rectangle', { storeyId, typeId, a: { x: 0, y: 0 }, b: { x: 7800, y: 5600 } });
    const [roomId] = ai.call<string[]>('room.create', { storeyId, point: { x: 3000, y: 2500 } });
    const [ceilingId] = ai.call<string[]>('ceiling.create', { roomId, clearHeight: 2700 });
    interface Edge {
      lower: { id: string };
      type: { id: string; kind: string };
      length: number;
      runs: { at: { x: number; y: number } }[];
    }
    interface Detail {
      levelList: { id: string; radius?: number; radiusMax?: number }[];
      edges: Edge[];
      wallEdges: { wallId: string; type: { kind: string }; length: number }[];
      ledLength: number;
    }
    const get = () => ai.call<Detail>('ceiling.get', { ceilingId });
    // Ostrůvek z náčrtu: zaoblený čtverec, LED kaslík dá širší spodní desku, užší krček a pásek dokola.
    const [levelId] = ai.call<string[]>('ceiling.addLevel', {
      ...{ ceilingId, kind: 'island', clearHeight: 2350, radius: 250 },
      ...{ center: { x: 3000, y: 2500 }, width: 1200, depth: 1200 },
    });
    ai.call('ceiling.setEdge', { ceilingId, a: levelId, b: 'base', edge: 'led' });
    expect(must(get().levelList[1])).toMatchObject({ radius: 250, radiusMax: 600 });
    const around = 4 * 700 + 2 * Math.PI * 250;
    expect(Math.abs(get().ledLength - around)).toBeLessThan(5);

    // Tvary a jejich míry; užší krček = širší kaslík.
    const kinds = ai.call<{ kind: string; place: string; types: { id: string }[] }[]>('ceilingEdgeType.list');
    expect(kinds.filter((k) => k.place === 'between')).toHaveLength(8);
    expect(kinds.filter((k) => k.place === 'wall')).toHaveLength(6);
    const led = must(must(kinds.find((k) => k.kind === 'led')).types[0]);
    ai.call('ceilingEdgeType.update', { edgeTypeId: led.id, width: 150, light: { color: '2700' } });

    // Ostrý roh dělí hranu na úseky; jeden dostane jiný tvar.
    ai.call('ceiling.updateLevel', { ceilingId, levelId, radius: 0 });
    const runs = must(get().edges[0]).runs;
    expect(runs).toHaveLength(4);
    ai.call('ceiling.setEdge', { ceilingId, a: levelId, b: 'base', edge: 'straight', at: must(runs[0]).at });
    expect(
      get()
        .edges.map((e) => e.type.kind)
        .sort(),
    ).toEqual(['led', 'straight']);

    // Záclonový kaslík u jedné stěny, ostatní zatmelené.
    const wall = must(get().wallEdges[0]);
    ai.call('ceiling.setWallEdge', { ceilingId, wallId: wall.wallId, edge: 'curtain' });
    expect(get().wallEdges.filter((e) => e.type.kind === 'curtain')).toMatchObject([{ wallId: wall.wallId }]);

    // Vlastní míra jen tady: kopie druhu.
    const [copy] = ai.call<string[]>('ceilingEdgeType.duplicate', { edgeTypeId: led.id });
    ai.call('ceilingEdgeType.update', { edgeTypeId: copy, height: 200 });
    ai.call('ceiling.updateLevel', { ceilingId, levelId, clearHeight: 2420 });
    ai.call('ceiling.setEdge', { ceilingId, a: levelId, edge: copy });
    expect(ai.call<{ kind: string }[]>('ceiling.check').map((i) => i.kind)).toContain('gap');
    ai.call('ceilingEdgeType.delete', { edgeTypeId: copy });
    ai.call('ceilingEdgeType.purgeUnused');
    expect(get().ledLength).toBe(0);
  });

  it('navrh-podhledy P5: předloha, pohled na strop a vlastní předloha v jiné místnosti jen příkazy', () => {
    const { ai, storeyId } = start();
    const typeId = must(ai.call<{ id: string }[]>('wallType.list')[0]).id;
    const room = (x: number) => {
      ai.call('wall.rectangle', { storeyId, typeId, a: { x, y: 0 }, b: { x: x + 7800, y: 5600 } });
      return must(ai.call<string[]>('room.create', { storeyId, point: { x: x + 3000, y: 2500 } })[0]);
    };
    const [first, second] = [room(0), room(20000)];
    const [ceilingId] = ai.call<string[]>('ceiling.create', {
      roomId: first,
      clearHeight: 2550,
      preset: 'band',
    });
    interface Detail {
      levelList: { kind: string; clearHeight: number }[];
      edges: { type: { kind: string } }[];
    }
    const shape = (id: string | undefined) => {
      const d = ai.call<Detail>('ceiling.get', { ceilingId: id });
      return [d.levelList.map((l) => [l.kind, l.clearHeight]), d.edges.map((e) => e.type.kind)];
    };
    expect(shape(ceilingId)).toEqual([
      [
        ['base', 2550],
        ['band', 2400],
      ],
      ['led'],
    ]);

    // Pohled na strop vznikl sám a dá se vykreslit; druhý jde založit ručně.
    const strop = () =>
      ai
        .call<{ name: string; kind: string; style: { id: string } }[]>('view.list')
        .filter((v) => v.kind === 'ceiling');
    expect(strop().map((v) => v.name)).toEqual(['Podhledy 1.NP']);
    const styleId = must(strop()[0]).style.id;
    ai.call('view.create', { storeyId, styleId, scale: 50, kind: 'ceiling' });
    expect(strop()).toHaveLength(2);

    ai.call('ceiling.addLevel', {
      ceilingId,
      kind: 'island',
      center: { x: 3000, y: 2500 },
      width: 1500,
      depth: 900,
    });
    const recipe = ai.call<Record<string, unknown>>('ceiling.asPreset', { ceilingId, name: 'Obývák' });
    const [copy] = ai.call<string[]>('ceiling.create', { roomId: second, clearHeight: 2550, recipe });
    expect(shape(copy)).toEqual(shape(ceilingId));
  });

  it('náčrt ostrůvku 27. 12. 2026: hotový ostrůvek s LED jedním příkazem a změna jeho mír jen příkazy', () => {
    const { ai, storeyId } = start();
    const typeId = must(ai.call<{ id: string }[]>('wallType.list')[0]).id;
    ai.call('wall.rectangle', { storeyId, typeId, a: { x: 0, y: 0 }, b: { x: 7800, y: 5600 } });
    const [roomId] = ai.call<string[]>('room.create', { storeyId, point: { x: 3000, y: 2500 } });
    const island = (ceilingId: string | undefined) =>
      ai.call<{ levelList: { id: string; island?: Record<string, number> }[] }>('ceiling.get', { ceilingId })
        .levelList;
    const sketch = { width: 2000, depth: 2000, body: 100, gap: 100, inset: 100, radius: 0 };
    const [bare] = ai.call<string[]>('ceiling.createIsland', { roomId });
    expect(island(bare)[0]?.island).toEqual(sketch);
    ai.call('ceiling.updateIsland', { ceilingId: bare, gap: 150, radius: 250 });
    expect(island(bare)[0]?.island).toEqual({ ...sketch, gap: 150, radius: 250 });
    ai.call('ceiling.delete', { ceilingIds: [bare] });

    // Pod podhledem místnosti je to úroveň toho podhledu.
    const [ceilingId] = ai.call<string[]>('ceiling.create', { roomId, clearHeight: 2650 });
    const [levelId] = ai.call<string[]>('ceiling.createIsland', { roomId, width: 1800, depth: 1000 });
    ai.call('ceiling.updateIsland', { ceilingId, levelId, inset: 150 });
    const row = island(ceilingId).find((l) => l.id === levelId);
    expect(row?.island).toEqual({ ...sketch, width: 1800, depth: 1000, inset: 150 });
  });

  it('navrh-podhledy P6: výkres na list jedním příkazem, dotaz řekne, co na něm je, a kóta se přepíše', () => {
    const { ai, storeyId } = start();
    const typeId = must(ai.call<{ id: string }[]>('wallType.list')[0]).id;
    ai.call('wall.rectangle', { storeyId, typeId, a: { x: 0, y: 0 }, b: { x: 7800, y: 5600 } });
    const [roomId] = ai.call<string[]>('room.create', { storeyId, point: { x: 3000, y: 2500 } });
    const [ceilingId] = ai.call<string[]>('ceiling.create', { roomId, clearHeight: 2650 });
    const [band] = ai.call<string[]>('ceiling.addLevel', { ceilingId, kind: 'band', width: 500 });
    ai.call('ceiling.setEdge', { ceilingId, a: band, b: 'base', edge: 'led' });
    interface Row {
      viewId: string;
      sheetId: string | null;
      format: string;
      details: { mark: string }[];
      dims: { dimensionId: string; axis: string; value: number }[];
      legend: string[];
    }
    const row = () => must(ai.call<Row[]>('ceiling.sheet', {})[0]);
    expect(row().sheetId).toBeNull();
    const [sheetId] = ai.call<string[]>('ceiling.createSheet', { viewId: row().viewId });
    expect(row()).toMatchObject({ sheetId, details: [{ mark: 'D1' }] });
    expect(row().format).toContain('A3');
    expect(row().legend).toContain('LED pásek v kaslíku');
    const first = must(row().dims.find((d) => d.axis === 'x' && d.value === 500));
    ai.call('dimension.setValue', { dimensionId: first.dimensionId, value: 600 });
    expect(row().dims.find((d) => d.dimensionId === first.dimensionId)?.value).toBe(600);
  });

  it('navrh-podhledy P8: výměry a výpis pro rozpočet jen příkazy, malý otvor plochu nezmění a velký ano', () => {
    const { ai, storeyId } = start();
    const square = (x: number, y: number, w: number, d: number) => [
      { x, y },
      { x: x + w, y },
      { x: x + w, y: y + d },
      { x, y: y + d },
    ];
    const points = square(0, 0, 6000, 4000);
    const [ceilingId] = ai.call<string[]>('ceiling.create', { storeyId, points, clearHeight: 2600 });
    interface Row {
      kind: string;
      area?: number;
      count?: number;
    }
    const rows = () => ai.call<Row[]>('ceiling.quantities', { ceilingId });
    const area = () => rows().find((r) => r.kind === 'area')?.area;
    ai.call('ceiling.setOutline', { ceilingId, points, holes: [square(1000, 1000, 1000, 500)] });
    expect(area()).toBe(24);
    ai.call('ceiling.setOutline', { ceilingId, points, holes: [square(1000, 1000, 1000, 2500)] });
    expect(area()).toBe(21.5);
    ai.call('ceiling.addFixture', { storeyId, kind: 'spot', point: { x: 5000, y: 1000 } });
    expect(rows().find((r) => r.kind === 'pieces')?.count).toBe(1);
    const fields = ['mark', 'text', 'level', 'area', 'length', 'count'];
    const [scheduleId] = ai.call<string[]>('schedule.create', {
      source: 'ceilings',
      name: 'Rozpočet',
      fields,
    });
    const csv = ai.call<string>('schedule.table', { scheduleId, format: 'csv' });
    expect(csv).toContain(';Podhled celkem;;21,50;;');
  });
});

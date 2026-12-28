// Zařízení v podhledu (navrh-podhledy P7; akceptační list docs/STAV-podhledy.md, příklady 4 až 8).
import { describe, expect, it } from 'vitest';
import { ceilingBoards } from '../ceiling/edge-bodies.ts';
import { ceilingIssues } from '../ceiling/check.ts';
import { flat, living } from '../ceiling/testing.ts';
import { ceilingLegend } from '../ceiling-sheet/legend.ts';
import { polygonsArea } from '../covering/polygon.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { legendDevices, legendRows } from '../electro/legend-rows.ts';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { scheduleTable } from '../schedule/table.ts';
import { drawSection } from '../section/draw.ts';
import { fixtureSolids3d, shownFixtureBodies } from '../solids-3d/fixture-solids.ts';
import { drawView } from '../view/draw-view.ts';
import { isSelectable } from '../view/selectable.ts';

/** Odpověď dotazu; chyba dotazu shodí test. */
const ask = (f: ReturnType<typeof flat>['f'], name: string, params: object): unknown => {
  const r = f.editor.query(name, params);
  if (!r.ok) throw new Error(r.error.message);
  return r.data;
};

type T = Pick<ReturnType<typeof flat>, 'f'>;
interface Row {
  id: Id;
  kind: string;
  ceilingId: Id | null;
  level: number;
  clear: number;
  on: string;
}
const put = ({ f }: T, kind: string, x: number, y: number, p = {}): Id =>
  f.run('ceiling.addFixture', { storeyId: f.storeyId, kind, point: vec(x, y), ...p })[0] as Id;
const rows = ({ f }: T) => ask(f, 'ceiling.fixtures', {}) as Row[];
const rowOf = (t: T, id: Id) => rows(t).find((r) => r.id === id);
const view = ({ f }: T, kind: string) => Object.values(f.model.views).find((v) => v.kind === kind)!;
const of = (list: readonly Primitive[], id: Id) => list.filter((p) => p.source?.elementId === id);

describe('navrh-podhledy P7: zařízení v podhledu', () => {
  it('navrh-podhledy P7: výšku bere z úrovně a po smazání podhledu zůstane pod stropem', () => {
    const t = living();
    const band = put(t, 'spot', 250, 1000);
    const base = put(t, 'spot', 5000, 2500);
    const pendant = put(t, 'pendant', 1900, 2300);
    expect(rowOf(t, band)).toMatchObject({ level: 2500, on: 'board' });
    expect(rowOf(t, base)).toMatchObject({ level: 2650, clear: 2645 });
    expect(rowOf(t, pendant)).toMatchObject({ level: 2400, clear: 1500 });
    t.f.run('ceiling.updateLevel', { ceilingId: t.ceilingId, levelId: t.island, clearHeight: 2450 });
    expect(rowOf(t, pendant)?.clear).toBe(1550);
    t.f.run('ceiling.delete', { ceilingIds: [t.ceilingId] });
    expect(rows(t).map((r) => [r.level, r.on, r.ceilingId])).toEqual(
      [band, base, pendant].map(() => [2800, 'slab', null]),
    );
  });

  it('navrh-podhledy P7: zapuštěné kusy udělají v desce otvor, plocha ve výpisu zůstane', () => {
    const t = flat();
    const ceilingId = t.add({ clearHeight: 2600 });
    const area = () =>
      polygonsArea(ceilingBoards(t.f.model, t.ceiling(ceilingId)).flatMap((r) => r.polygons));
    const listed = () => (ask(t.f, 'ceiling.list', {}) as { area: number }[])[0]?.area;
    const [full, sum] = [area(), listed()];
    put(t, 'smoke', 5000, 2400);
    put(t, 'pendant', 3000, 2400);
    expect(area()).toBeCloseTo(full, 0);
    put(t, 'access', 600, 600);
    expect(full - area()).toBeCloseTo(400 * 400, 0);
    put(t, 'vent', 1800, 4250);
    expect(full - area()).toBeCloseTo(400 * 400 + 1180 * 80, 0);
    put(t, 'spot', 5000, 1000);
    expect(full - area() - 400 * 400 - 1180 * 80).toBeGreaterThan(75 * 75 * 0.76);
    expect(listed()).toBe(sum);
  });

  it('navrh-podhledy P7: je v pohledu na strop, v půdorysu, v řezu a ve 3D', () => {
    const t = flat();
    t.add({ clearHeight: 2600 });
    const vent = put(t, 'vent', 1800, 4250);
    const spot = put(t, 'spot', 3000, 1000);
    const m = () => t.f.model;
    expect(of(drawView(m(), view(t, 'ceiling').id).primitives, spot).length).toBeGreaterThan(3);
    const plan = Object.values(m().views).find((v) => v.kind !== 'ceiling')!;
    expect(of(drawView(m(), plan.id).primitives, vent)).toHaveLength(1);
    expect(of(drawView(m(), plan.id).primitives, vent)[0]).toMatchObject({ kind: 'line', closed: true });
    const [s] = t.f.run('section.create', { points: [vec(-500, 1000), vec(7700, 1000)] });
    const cut = of(drawSection(m(), s as Id).primitives, spot);
    expect(cut.some((p) => p.kind === 'line')).toBe(true);
    // Rovina vede stínidlem, lanko je těsně za ní a před ní: svítidlo je v řezu celé.
    for (const y of [1100, 900]) {
      const pendant = put(t, 'pendant', 5000, y);
      const lines = of(drawSection(m(), s as Id).primitives, pendant).flatMap((p) =>
        p.kind === 'line' ? p.points.map((q) => Math.round(q.y)) : [],
      );
      expect([Math.min(...lines), Math.max(...lines)]).toEqual([1700, 2600]);
    }
    const solids = shownFixtureBodies(m(), view(t, 'ceiling')).flatMap(fixtureSolids3d);
    expect(solids.filter((x) => x.elementId === spot)).toHaveLength(2);
    expect(checkIntegrity(m())).toEqual([]);
  });

  it('navrh-podhledy P7: legenda a výpis podhledů zařízení mají, elektro jen svítidla a hlásič', () => {
    const t = flat();
    t.add({ clearHeight: 2600 });
    for (const x of [1000, 2000, 3000]) put(t, 'spot', x, 1000);
    put(t, 'vent', 1800, 4250);
    put(t, 'smoke', 5000, 2400);
    t.f.run('ceiling.createSheet', { viewId: view(t, 'ceiling').id });
    const m = t.f.model;
    const legend = ceilingLegend(m, view(t, 'ceiling')).filter((r) => r.fixture);
    expect(legend.map((r) => r.label)).toEqual(['Bodovka', 'Výustka', expect.stringMatching(/kouř/i)]);
    const def = Object.values(m.schedules).find((d) => d.source === 'ceilings')!;
    const list = scheduleTable(m, def.id)!.rows.map((r) => Object.values(r.cells).join(' '));
    expect(list.some((r) => /Bodovka Ø 90.*3 ks/.test(r))).toBe(true);
    const electro = JSON.stringify(legendRows(m, legendDevices(m)));
    expect(electro).toContain('bodovka');
    expect(electro).not.toContain('výustka');
  });

  it('navrh-podhledy P7: svítidlo z elektra podhled převezme a nové nevznikne', () => {
    const t = flat();
    const ceilingId = t.add({ clearHeight: 2600 });
    const typeId = Object.values(t.f.model.electroTypes).find((x) => x.source?.itemId === 'lamp-pendant')?.id;
    const [id] = t.f.run('electro.create', {
      ...{ storeyId: t.f.storeyId, typeId, point: vec(3000, 2000) },
    });
    expect(rows(t)).toEqual([]);
    t.f.run('ceiling.adoptFixtures', { ceilingId });
    expect(rows(t)).toMatchObject([{ id, kind: 'pendant', level: 2600, clear: 1700 }]);
    expect(Object.keys(t.f.model.electroElements)).toHaveLength(1);
    expect(() => t.f.run('ceiling.adoptFixtures', { ceilingId })).toThrow(/žádné další/);
  });

  it('navrh-podhledy P7: kus v kaslíku nebo na hraně úrovně ohlásí kontrola', () => {
    const t = living();
    const texts = () =>
      ceilingIssues(t.f.model, t.s())
        .filter((i) => i.kind === 'fixture')
        .map((i) => i.message);
    const id = put(t, 'spot', 5000, 2500);
    expect(texts()).toEqual([]);
    t.f.run('ceiling.updateFixture', { fixtureIds: [id], point: vec(5000, 60) });
    expect(texts().join()).toMatch(/Bodovka leží v kaslíku, ne v podhledu/);
    t.f.run('ceiling.updateFixture', { fixtureIds: [id], point: vec(6720, 2500) });
    expect(texts().join()).toMatch(/Bodovka leží/);
  });

  it('navrh-podhledy P7: poloha od stěn, osa úrovně a rozměry jdou zadat číslem', () => {
    const t = flat();
    t.add({ clearHeight: 2600 });
    const id = put(t, 'vent', 1800, 4250);
    const get = () => ask(t.f, 'ceiling.fixtures', {}) as { gaps: object; point: object; width: number }[];
    const set = (p: object) => t.f.run('ceiling.updateFixture', { fixtureIds: [id], ...p });
    set({ left: 1000, top: 700, width: 900 });
    expect(get()[0]).toMatchObject({ gaps: { left: 1000, right: 6200, top: 700, bottom: 4300 }, width: 900 });
    set({ axis: true });
    expect(get()[0]?.point).toEqual({ x: 3600, y: 2500 });
    expect(() => set({ hang: 500 })).toThrow(/není závěsné/);
    expect(() => set({ left: 9000 })).toThrow(/mimo podhled/);
  });

  it('navrh-podhledy P7: co pohled nekreslí, nejde vybrat; každý směr polohy jde zadat jen jednou', () => {
    const t = flat();
    t.add({ clearHeight: 2600 });
    const [spot, vent] = [put(t, 'spot', 3000, 1000), put(t, 'vent', 1800, 4250)];
    const m = () => t.f.model;
    const picks = () => [spot, vent].map((id) => isSelectable(m(), view(t, 'ceiling'), id));
    expect(picks()).toEqual([true, true]);
    t.f.run('view.hideElements', { viewId: view(t, 'ceiling').id, elementIds: [spot, vent] });
    expect(picks()).toEqual([false, false]);
    for (const p of [
      { left: 500, right: 500 },
      { axis: true, left: 500 },
      { point: vec(1, 1), top: 5 },
    ])
      expect(t.f.editor.execute('ceiling.updateFixture', { fixtureIds: [spot], ...p }).ok).toBe(false);
  });

  it('navrh-podhledy P7: elektro výustku nevloží, změna typu a posun na stěnu nenechají zbytky po podhledu', () => {
    const t = flat();
    t.add({ clearHeight: 2600 });
    const vent = put(t, 'vent', 1800, 4250);
    const el = (id: Id) => t.f.model.electroElements[id]!;
    const go = (name: string, p: object) => t.f.editor.execute(name, p).ok;
    const at = { storeyId: t.f.storeyId, point: vec(2000, 2000) };
    expect(go('electro.create', { typeId: el(vent).typeId, ...at })).toBe(false);
    const spot = put(t, 'spot', 3000, 1000, { width: 120 });
    expect(go('electro.update', { elementId: spot, height: 1200 })).toBe(false);
    const smoke = put(t, 'smoke', 5000, 2000);
    expect(go('electro.update', { elementId: spot, typeId: el(smoke).typeId })).toBe(true);
    expect(el(spot)).toMatchObject({ inCeiling: true });
    expect(el(spot).body).toBeUndefined();
    const wallId = Object.values(t.f.model.elements).find((e) => e.ifcClass === 'IfcWall')?.id;
    expect(go('electro.update', { elementId: spot, wallId, offset: 1000 })).toBe(true);
    expect(el(spot).inCeiling).toBeUndefined();
  });
});

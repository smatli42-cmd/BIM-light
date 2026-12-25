// Odskoky základové spáry a různé výšky ve styku (docs/navrh-zaklady.md, etapa Z3, příklady 3–5).
import { describe, expect, it } from 'vitest';
import { polygonsArea } from '../covering/polygon.ts';
import { vec, type Path } from '../geometry/index.ts';
import { sectionFrame } from '../section/frame.ts';
import { aiClient } from '../testing/ai-client.ts';
import { bareHouse as house } from '../testing/foundation-house.ts';
import { stepChoices } from './along.ts';
import {
  excavations,
  footingLines,
  footingPartQuantities,
  foundation,
  foundationBill,
  soleOf,
  stripExtentOf,
  totalQuantities,
  type FootingSolved,
} from './index.ts';
import { footingUnder } from './resolve.ts';
import { footingCut } from './section.ts';

const N = 'navrh-zaklady Z3';
const TYPE = 'strip-600-blocks';

const lineOf = (x0: number, y0: number, x1: number, y1: number): Path => ({
  kind: 'line',
  start: vec(x0, y0),
  end: vec(x1, y1),
});

/** Samostatný pas délky 8 830 po ose x, horní líc −300, spára −1300. */
function alone(path: Path = lineOf(0, 0, 8830, 0)) {
  const ai = aiClient();
  const storeyId = Object.keys(ai.model().storeys)[0]!;
  const top = { at: 'level', offset: -300 };
  const make = (p: Path, bottom = -1300) =>
    ai.call<string[]>('footing.create', { storeyId, path: p, typeId: TYPE, top, bottom, extension: 0 })[0]!;
  const id = make(path);
  const of = (x: string) => foundation(ai.model()).find((s) => s.footing.id === x)!;
  const step = (at: number, drop: number) =>
    ai.call<string[]>('footing.addStep', { footingId: id, at, drop })[0]!;
  return { ai, id, make, of, solved: () => of(id), step };
}

/** Plocha podélného řezu osou pasu po materiálech (m²). */
function sectionAreas(s: FootingSolved): number[] {
  const frame = sectionFrame({ points: [vec(-1000, 0), vec(10000, 0)], direction: 'left', depth: null });
  const areas = new Map<string, number>();
  for (const p of footingCut(s, frame, null))
    areas.set(p.materialId, (areas.get(p.materialId) ?? 0) + polygonsArea(p.shapes) / 1e6);
  return [...areas.values()];
}

describe(`${N}/3: dva odskoky po 500`, () => {
  it(`${N}/3: tři úrovně spáry, beton se překryje o 600 a objem sedí s řezem`, () => {
    const h = alone();
    h.step(1600, 500);
    h.step(5200, 500);
    const s = h.solved();
    expect(s.segments.map((x) => [x.from, x.to, x.bottom])).toEqual([
      [0, 1600, -1300],
      [1600, 5200, -1800],
      [5200, 8830, -2300],
    ]);
    const q = totalQuantities([s]);
    // Beton 600 × 500 po celé délce a dvakrát překrytí 600 × 500.
    expect(q.concrete).toBeCloseTo(0.6 * 0.5 * (8.83 + 2 * 0.6), 6);
    expect(q.formwork).toBeCloseTo(1.6 * 0.5 + 3.6 * 1 + 3.63 * 1.5 - 2 * 0.6 * 0.5, 6);
    const [formwork = 0, concrete = 0] = sectionAreas(s);
    expect(concrete * 0.6).toBeCloseTo(q.concrete, 6);
    expect(formwork).toBeCloseTo(q.formwork, 6);
  });

  it(`${N}/3: v místě překrytí stojí beton od nižší spáry po horní líc výš položeného pasu`, () => {
    const h = alone();
    h.step(1600, 500);
    const at = (x: number) => {
      const frame = sectionFrame({ points: [vec(x, -900), vec(x, 900)], direction: 'left', depth: null });
      return footingCut(h.solved(), frame, null).map((p) => {
        const zs = p.shapes.flatMap((r) => r.outer.map((q) => q.y));
        return [Math.min(...zs), Math.max(...zs)];
      });
    };
    expect(at(1500)).toEqual([
      [-800, -300],
      [-1300, -800],
    ]);
    expect(at(1700)).toEqual([
      [-800, -300],
      [-1800, -800],
    ]);
    expect(at(2300)).toEqual([
      [-1300, -300],
      [-1800, -1300],
    ]);
  });

  it(`${N}/3: vlastní překrytí kusu platí před typem a jde vrátit`, () => {
    const h = alone();
    h.step(1600, 500);
    const concrete = () => totalQuantities([h.solved()]).concrete;
    h.ai.call('footing.update', { footingIds: [h.id], stepOverlap: 1000 });
    expect(concrete()).toBeCloseTo(0.3 * (8.83 + 1), 6);
    h.ai.call('footing.update', { footingIds: [h.id], stepOverlap: null });
    expect(concrete()).toBeCloseTo(0.3 * (8.83 + 0.6), 6);
  });

  it(`${N}/3: odskok nahoru je zrcadlově stejný jako dolů`, () => {
    const [down, up] = [alone(), alone()];
    down.step(3000, 500);
    up.ai.call('footing.update', { footingIds: [up.id], bottom: -1800 });
    up.step(5830, -500);
    expect(totalQuantities([up.solved()]).concrete).toBeCloseTo(totalQuantities([down.solved()]).concrete, 6);
    expect(up.solved().segments.map((x) => x.bottom)).toEqual([-1800, -1300]);
  });

  it(`${N}/3: výkaz má délku pasu, rozsah výšek a tentýž objem; výkop má dno na každé úrovni`, () => {
    const h = alone();
    h.step(1600, 500);
    h.step(5200, 500);
    const m = h.ai.model();
    const rows = foundationBill(m, () => true);
    const blocks = rows.find((r) => r.formwork)!;
    const strip = rows.find((r) => r.concrete)!;
    expect(strip).toMatchObject({ length: 8.83, size: '600 × 500', concrete: 3.01 });
    expect(blocks).toMatchObject({ length: 8.83, size: '300 × 500–1500', formwork: 9.25 });
    const pits = excavations(m).filter((e) => e.kind === 'trench');
    expect(pits.map((e) => [e.level, Math.round(e.area / 1e4) / 100])).toEqual([
      [-1300, 0.96],
      [-1800, 2.16],
      [-2300, 2.18],
    ]);
    const net = footingPartQuantities(h.solved()).reduce((t, p) => t + p.volume, 0);
    expect(pits.reduce((t, e) => t + e.structures, 0)).toBeCloseTo(net, 6);
  });

  it(`${N}/3: v půdorysu je jeden obrys a přes pas jen čáry odskoků`, () => {
    const h = alone();
    h.step(1600, 500);
    h.step(5200, 500);
    const lines = footingLines(h.ai.model());
    const across = lines
      .flatMap((l) => l.points.map((p, i) => [l.role, p, l.points[i + 1]] as const))
      .filter(([, p, q]) => q && Math.abs(p.x - q.x) < 1 && p.x > 10 && p.x < 8820);
    expect(across.map(([role, p]) => [role, p.x])).toEqual([
      ['step', 1600],
      ['step', 5200],
    ]);
    const outline = lines.filter((l) => l.role === 'outline');
    const length = outline.reduce(
      (t, l) =>
        t +
        l.points.reduce((s, p, i) => {
          const q = l.points[i + 1] ?? (l.closed ? l.points[0] : undefined);
          return q ? s + Math.hypot(p.x - q.x, p.y - q.y) : s;
        }, 0),
      0,
    );
    expect(length).toBeCloseTo(2 * (8830 + 600), 0);
  });

  it(`${N}/3: oblouk má odskok ve vzdálenosti po oblouku a stejné množství jako přímý pas`, () => {
    const r = 8830 / Math.PI;
    const arc = alone({ kind: 'arc', start: vec(0, 0), end: vec(2 * r, 0), bulge: 1 });
    arc.step(1600, 500);
    const s = arc.solved();
    expect(s.segments.map((x) => Math.round(x.from))).toEqual([0, 1600]);
    expect(stripExtentOf(arc.ai.model(), s)!.length).toBeCloseTo(8830, 0);
    expect(totalQuantities([s]).concrete).toBeCloseTo(0.3 * (8.83 + 0.6), 1);
  });
});

describe(`${N}/4: výška odskoku po modulu`, () => {
  it(`${N}/4: odskok 300 odmítne a nabídne 250 nebo 500`, () => {
    const h = alone();
    const r = h.ai.raw('footing.addStep', { footingId: h.id, at: 1600, drop: 300 });
    expect(r.error?.message).toMatch(/Použij 250 nebo 500/);
    expect(h.solved().segments).toHaveLength(1);
    const type = h.solved().type;
    expect(stepChoices(type, 300)).toEqual([250, 500]);
    expect(stepChoices(type, -300)).toEqual([-250, -500]);
    expect(stepChoices(type, 100)).toEqual([250]);
    expect(stepChoices(type, 750)).toEqual([]);
  });

  it(`${N}/4: typ bez bednění bere libovolnou výšku; odskok mimo pas a dva na jednom místě odmítne`, () => {
    const h = alone();
    const id = h.step(1600, 500);
    const no = (name: string, p: object) => h.ai.raw(name, { footingId: h.id, ...p }).error?.message;
    expect(no('footing.addStep', { at: 9000, drop: 250 })).toMatch(/1 až 8829 mm od začátku/);
    expect(no('footing.addStep', { at: 1600, drop: 250 })).toMatch(/už odskok je/);
    expect(no('footing.updateStep', { stepId: id, drop: -1250 })).toMatch(/pod horním lícem/);
    h.ai.call('footing.removeStep', { footingId: h.id, stepId: id });
    expect(h.ai.model().footings[h.id]!.steps).toBeUndefined();
    h.ai.call('footing.setType', { footingIds: [h.id], typeId: 'strip-400' });
    h.step(1600, 300);
    expect(soleOf(h.solved()).low).toBe(-1600);
  });

  it(`${N}/4: odskok vyšší než beton pasu ohlásí kontrola`, () => {
    const h = alone();
    h.step(1600, 750);
    const issues = h.ai.call<{ kind: string; message: string }[]>('model.check');
    expect(issues.filter((i) => i.kind === 'footingStep').map((i) => i.message)).toEqual([
      expect.stringContaining('odskok 750 je vyšší než beton pasu 500'),
    ]);
  });
});

describe(`${N}/5: pasy v různých výškách se stýkají`, () => {
  it(`${N}/5: hlubší pas v T projde pod mělčím, objem se nepřekrývá a jeho hrana je skrytá`, () => {
    const h = alone();
    const stem = h.make(lineOf(4000, 0, 4000, 5000), -1800);
    const [host, deep] = [h.solved(), h.of(stem)];
    expect(deep.ends).toEqual({ start: 'joined', end: 'free' });
    const foot = deep.segments[0]!.foot.flatMap((p) => p.outer.map((q) => q.y));
    expect(Math.min(...foot)).toBeCloseTo(-300, 3);
    expect(host.segments[0]!.bottom).toBe(-1300);
    const hidden = footingLines(h.ai.model()).filter((l) => l.footingId === stem && l.role === 'hidden');
    expect(hidden.length).toBeGreaterThan(0);
  });

  it(`${N}/5: T na úseku s odskokem drží oba pasy spojené u každé úrovně`, () => {
    const h = alone();
    h.step(3000, 500);
    const [high, low] = [h.make(lineOf(1500, 0, 1500, 4000)), h.make(lineOf(6000, 0, 6000, 4000), -1800)];
    for (const id of [high, low]) expect(h.of(id).ends.start).toBe('joined');
    // Stejně hluboké pasy se stýkají bez překryvu i mezery: součet = sloučený půdorys × výška.
    const m = h.ai.model();
    const trench = excavations(m).filter((e) => e.kind === 'trench');
    expect(trench.map((e) => e.level).sort()).toEqual([-1300, -1800]);
    expect(trench.map((e) => e.outline.length)).toEqual([1, 1]);
  });
});

describe(`${N}: odskoky v domě`, () => {
  it(`${N}: začátek pasu je vnější roh, soused ani hlubší spára s odskoky nepohne`, () => {
    const h = house();
    h.run('foundation.createUnderWalls', { typeId: TYPE, bottom: -1300 });
    const strips = () => foundation(h.model);
    const east = strips().find(
      (s) => s.wall && Math.abs(s.base.start.x - s.base.end.x) < 1 && s.base.start.x > 5000,
    )!;
    const id = east.footing.id;
    expect(stripExtentOf(h.model, east)!.length).toBeCloseTo(8830, 0);
    h.run('footing.addStep', { footingId: id, at: 1600, drop: 500 });
    h.run('footing.addStep', { footingId: id, at: 5200, drop: 500 });
    const own = () => strips().find((s) => s.footing.id === id)!;
    const before = own().segments.map((x) => [x.from, x.to]);
    const others = strips().filter((s) => s.footing.id !== id);
    h.run('footing.update', { footingIds: others.map((s) => s.footing.id), bottom: -2300 });
    expect(own().segments.map((x) => [x.from, x.to])).toEqual(before);
    expect(footingUnder(h.model, own().wall!.id)?.id).toBe(id);
  });
});

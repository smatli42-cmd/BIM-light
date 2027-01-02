// Nálezy ze složení na skutečném projektu (2. 1. 2027, docs/STAV-vikyr.md Rozhodl Code 37) na vymyšleném domě se stejnými
// poměry: čelo silnější než v typu a bočnice až za ním, stěny zapuštěné do skladby střechy, deska nad zdivem čela
// a ručně nakreslená pozednice.
// Obecný hlídač: co se složením změní na dílech nebo ve výkazech, musí být v seznamu.
import { describe, expect, it } from 'vitest';
import type { ComposePlan } from '../commands/dormer/compose-plan.ts';
import { polygonsArea } from '../covering/polygon.ts';
import { vec } from '../geometry/index.ts';
import type { Roof } from '../roof/types.ts';
import { oddDormers, type OddDormer } from '../samples/scenes-slozit-odchylky.ts';
import type { SampleContext } from '../samples/types.ts';
import { drawSection } from '../section/index.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { DEFAULT_SCHEDULES } from '../schedule/defaults.ts';
import { fixture } from '../testing/fixture.ts';
import type { Wall } from '../wall/types.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { wallLayerPrisms } from '../wall-roof/attach.ts';
import { unplacedGeometry } from './geometry.ts';
import type { Dormer } from './types.ts';

const P = 'složit s odchylkami';
/** Čelo i s obkladem, bočnice začíná za ním. */
const FRONT = 440;

/** Horní líc pozednice čela v líci fasády, těsně pod střechou vikýře. */
const PLATE = 2600;
const plate = (f: ReturnType<typeof fixture>, z: number) =>
  f.run('beam.create', {
    ...{ storeyId: f.storeyId, role: 'wallplate', vAlign: 'top' },
    start: { x: 17900, y: 18950, z },
    end: { x: 21300, y: 18950, z },
  })[0] as string;

function house() {
  const f = fixture();
  const ids = oddDormers(f as unknown as SampleContext);
  const wall = (id: string) => f.model.elements[id] as Wall;
  /** Konec bočnice u čela (`front`) nebo ve střeše na souřadnici y. */
  const end = (id: string, front: boolean, y: number) => {
    const { start, end: stop } = wall(id).path;
    const south = Math.min(start.y, stop.y) < 9000;
    const first = start.y < stop.y === south;
    const at = first === front ? 'start' : 'end';
    f.run('wall.moveEndpoint', { wallId: id, end: at, point: vec(start.x, y) });
  };
  // Široký vikýř: čelo 140 mm před okapem, bočnice od jeho vnitřního líce až za dosednutí střechy.
  const { wide, stair, facade } = ids;
  for (const id of [wide.cheekA, wide.cheekB]) {
    end(id, true, FRONT - 140);
    end(id, false, 4350);
  }
  // Čelo šlo s konci bočnic; odpojí se a předsadí, bočnice zůstanou za ním.
  for (const end of ['start', 'end']) f.run('wall.disconnect', { wallId: wide.front, end });
  f.run('wall.move', { wallIds: [wide.front], vector: vec(0, -FRONT) });
  const top = (value: number) => ({ kind: 'height', value });
  const low = { baseOffset: wall(wide.cheekA).height.baseOffset + 1300, top: top(2300) };
  f.run('wall.setHeight', { wallIds: [wide.cheekA, wide.cheekB], height: low });
  // Vikýř u schodiště: střecha mezi stěnami, stěny jdou 268 mm do její skladby a bočnice o to dál.
  const roof = f.model.elements[stair.roof] as Roof;
  const mid = (Math.min(...roof.outline.map((p) => p.x)) + Math.max(...roof.outline.map((p) => p.x))) / 2;
  const outline = roof.outline.map((p) => vec(p.x + (p.x < mid ? 600 : -600), p.y));
  const edges = roof.edges.map((e, i) => (e.kind === 'gable' && i !== 2 ? { ...e, overhang: 200 } : e));
  f.run('roof.setOutline', { roofId: stair.roof, outline, edges });
  const own = [stair.front, stair.cheekA, stair.cheekB];
  f.run('wall.attachRoof', { wallIds: own, roofId: stair.roof, offset: 268.4 });
  const back = Math.min(...[wall(stair.cheekA).path.start.y, wall(stair.cheekA).path.end.y]);
  for (const id of [stair.cheekA, stair.cheekB]) end(id, false, back - 760);
  const plateId = plate(f, PLATE);
  const plan = (d: OddDormer) => {
    const q = f.editor.query('dormer.composePlan', { elementId: d.front });
    if (!q.ok) throw new Error(q.error.message);
    return q.data as ComposePlan;
  };
  const compose = (d: OddDormer) => f.run('dormer.compose', { elementId: d.front, confirm: true });
  const only = () => Object.values(f.model.dormers)[0] as Dormer;
  return { f, plate: plateId, ids: { wide, stair, facade }, wall, plan, compose, only };
}
type House = ReturnType<typeof house>;

const PARTS = ['front', 'cheekA', 'cheekB', 'roof', 'hole'] as const;
const shape = (h: House, id: string) => {
  const { generator: _g, ...rest } = (h.f.model.elements[id] ?? h.f.model.slabOpenings[id])!;
  return rest;
};
/** Řádky výchozích výkazů podle značky a typu, zaokrouhlené jako v tabulce. */
const tables = (h: House) =>
  DEFAULT_SCHEDULES.map((d) => computeSchedule(h.f.model, { ...d, itemize: false }).rows.map((r) => r.cells));

/** Plocha výplní a šraf v řezu kolmo na čelo vikýře (mm²): chybějící kus stěny, střechy nebo trámu ji změní. */
function sectionArea(h: House, d: OddDormer): number {
  const { start, end } = h.wall(d.front).path;
  const x = (start.x + end.x) / 2 + 700;
  const points = start.y > 9000 ? [vec(x, 12000), vec(x, 20500)] : [vec(x, -1500), vec(x, 7000)];
  const [id = ''] = h.f.run('section.create', { kind: 'section', points, direction: 'left' });
  const sum = drawSection(h.f.model, id).primitives.reduce(
    (n, p) =>
      p.kind === 'hatch' || p.kind === 'fill' ? n + polygonsArea([{ outer: [...p.polygon], holes: [] }]) : n,
    0,
  );
  h.f.editor.undo();
  return sum;
}

describe(`${P} – poměry skutečného projektu`, () => {
  it(`${P} (praxe 1): bočnice začínající za čelem se nezkrátí a pod střechou nevznikne mezera`, () => {
    const h = house();
    const { wide } = h.ids;
    const was = [wide.cheekA, wide.cheekB].map((id) => h.wall(id).path);
    h.compose(wide);
    // Poloha je z čela, ne z bočnic.
    expect(h.only().settings).toMatchObject({ eaveDistance: -140, width: 19310 });
    expect([wide.cheekA, wide.cheekB].map((id) => h.wall(id).path)).toEqual(was);
  });

  it(`${P} (praxe 1): kratší bočnici srovná jen tehdy, když dosáhne ke střeše, která zůstane`, () => {
    const h = house();
    const { wide } = h.ids;
    h.compose(wide);
    const d = h.only();
    const g = unplacedGeometry(h.f.model, h.f.model.elements[d.roofId] as Roof, d);
    if (typeof g === 'string') throw new Error(g);
    for (const id of [wide.cheekA, wide.cheekB]) {
      const { start, end } = h.wall(id).path;
      expect(Math.max(start.y, end.y)).toBeGreaterThanOrEqual(g.vCheek - 1);
    }
  });

  it(`${P} (praxe 4): stěny zapuštěné do skladby střechy jdou složit a zůstanou ruční`, () => {
    const h = house();
    const { stair } = h.ids;
    const p = h.plan(stair);
    expect(p).toMatchObject({ state: 'confirm', problem: null });
    expect(p.manual.map((x) => x.part)).toEqual(['front', 'cheekA', 'cheekB', 'roof']);
    h.compose(stair);
    expect(h.only().settings).toMatchObject({ width: 3000 });
  });

  it(`${P} (praxe 3): čelo dál končí pod ručně nakreslenou pozednicí, vata nad zdivem zůstane`, () => {
    const h = house();
    const { front } = h.ids.facade;
    const { f } = h;
    const { start, end } = h.wall(front).path;
    const [x0, x1] = [Math.min(start.x, end.x), Math.max(start.x, end.x)];
    f.run('wall.setHeight', {
      wallIds: [front],
      height: { baseOffset: 0, top: { kind: 'height', value: 2450 } },
    });
    const box = [vec(x0, 18830), vec(x1, 18830), vec(x1, 19100), vec(x0, 19100)];
    const attic = f.model.slabTypes['slab-type-ceiling-attic']?.compositionId ?? '';
    const wool = f.model.compositions[attic]?.layers[2]?.materialId;
    const layers = [{ materialId: wool, thickness: 200, function: 'core' }];
    const [typeId] = f.run('slabType.create', { slabFunction: 'ceiling', layers });
    const base = { storeyId: f.storeyId, typeId, outline: box, slabFunction: 'ceiling' };
    f.run('slab.create', { ...base, topOffset: PLATE - 140 + 200 });
    const crown = () => wallHeight(f.model, h.wall(front)).roofTop?.min;
    const was = crown();
    expect(was).toBeCloseTo(PLATE - 140, 0);
    const p = h.plan(h.ids.facade);
    expect(p.changes.filter((c) => c.title.startsWith('Desky'))).toEqual([]);
    expect(p.aligned.find((x) => x.part === 'front')?.diffs[0]).toMatchObject({
      name: 'zadaná výška stěny',
      now: 2450,
    });
    h.compose(h.ids.facade);
    expect(crown()).toBe(was);
  });

  it(`${P} (praxe 3): nízká pozednice domu čelo vikýře neukončí, nad ní pokračuje`, () => {
    const h = house();
    const { front } = h.ids.facade;
    h.compose(h.ids.facade);
    h.f.run('selection.delete', { beamIds: [h.plate] });
    plate(h.f, 1000);
    expect(wallHeight(h.f.model, h.wall(front)).roofTop?.min).toBeGreaterThan(PLATE);
  });

  it(`${P} (kontrola rozdílu): vršek vázaný na podlaží, který složení přepíše na pevnou výšku, je v seznamu`, () => {
    const h = house();
    const { front } = h.ids.facade;
    const height = { baseOffset: 0, top: { kind: 'storey', storeys: 0, offset: 2450 } };
    h.f.run('wall.setHeight', { wallIds: [front], height });
    const p = h.plan(h.ids.facade);
    expect(p.aligned.find((x) => x.part === 'front')?.diffs).toContainEqual(
      expect.objectContaining({
        name: 'zadaný vršek stěny',
        now: 'podle podlaží',
        after: 'pevná výška',
        diff: null,
      }),
    );
  });

  it(`${P} (kontrola rozdílu): pozednici 160 mm pod střechou pozná i čelo zapuštěné do skladby střechy`, () => {
    const h = house();
    const { facade } = h.ids;
    h.f.run('selection.delete', { beamIds: [h.plate] });
    plate(h.f, 2530);
    h.f.run('wall.attachRoof', { wallIds: [facade.front], roofId: facade.roof, offset: 268.4 });
    // Objem pod korunou po hranolech: bez zarážky by stěna prošla trámem.
    const body = () => {
      const w = h.wall(facade.front);
      const rect = [vec(18000, 18870), vec(21200, 18870), vec(21200, 19110), vec(18000, 19110)];
      return wallLayerPrisms(h.f.model, w, [rect], 0, 3000);
    };
    const was = body();
    expect(was?.length).toBeGreaterThan(0);
    h.compose(facade);
    expect(body()).toEqual(was);
  });

  for (const key of ['wide', 'stair', 'facade'] as const)
    it(`${P} (hlídač): „${key}“ – co se změní na dílech a ve výkazech, je v seznamu`, () => {
      const h = house();
      const d = h.ids[key];
      const p = h.plan(d);
      const before = { parts: PARTS.map((k) => shape(h, d[k])), walls: h.f.model.elements, rows: tables(h) };
      const area = sectionArea(h, d);
      h.compose(d);
      // Viditelný tvar se složením nezmění; smí se posunout jen konec tenké vrstvy pod přesahem střechy.
      expect(Math.abs(sectionArea(h, d) - area)).toBeLessThan(5000);
      const listed = new Map(p.aligned.map((x) => [x.part as string, x]));
      PARTS.forEach((k, i) => {
        if (!listed.has(k)) expect(shape(h, d[k]), k).toEqual(before.parts[i]);
      });
      // Srovnaná stěna: každá změněná míra má svůj řádek.
      for (const k of ['front', 'cheekA', 'cheekB'] as const) {
        const [a, b] = [before.walls[d[k]] as Wall, h.wall(d[k])];
        const names = listed.get(k)?.diffs.map((x) => x.name) ?? [];
        if (Math.abs(a.height.baseOffset - b.height.baseOffset) > 1) expect(names).toContain('spodek');
        if (JSON.stringify(a.height.top) !== JSON.stringify(b.height.top))
          expect(names).toContain('zadaná výška stěny');
      }
      for (const [id, e] of Object.entries(before.walls))
        if (!Object.values(d).includes(id)) expect(h.f.model.elements[id]).toEqual(e);
      // Nezávisle na seznamu: řádek výchozího výkazu, který se změnil, má v seznamu svůj typ.
      const text = p.changes.map((c) => c.title).join('\n');
      tables(h).forEach((rows, i) => {
        const was = new Set(before.rows[i]!.map((r) => JSON.stringify(r)));
        for (const r of rows.filter((x) => !was.has(JSON.stringify(x)) && x['type']))
          expect(text, JSON.stringify(r)).toContain(String(r['type']));
      });
    });
});

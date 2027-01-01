// Kaslík s různou šířkou (docs/navrh-podkrovi-detaily.md 2, příklady 1–6): ocel jen na části trámu. Míry jsou vymyšlené.
import { describe, expect, it } from 'vitest';
import { polygonsArea, planePolygon } from '../covering/polygon.ts';
import { vec } from '../geometry/index.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds, type Id } from '../ids/index.ts';
import { ceilingQuantitiesQuery } from '../queries/ceiling-quantities.ts';
import { meshVolume } from '../mesh/check.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { buildSample } from '../samples/build.ts';
import { BEAM_BOX_WIDTH_SCENE } from '../samples/scenes-kaslik.ts';
import { capOf } from '../solids-3d/clip-cap.ts';
import { zAt } from '../wall-roof/underside.ts';
import { boxBodies } from './bodies.ts';
import { boxSteps } from './reach.ts';
import { boxEdges, boxOutlines } from './outline.ts';
import { boxMeasure } from './quantities.ts';
import { solvedBox, solvedBoxes } from './solve.ts';

type Row = { kind: string; text: string; area: number };
interface Bar {
  readonly size: readonly [number, number];
  readonly x: number;
  readonly from?: number;
  readonly to?: number;
}
const WOOD: Bar = { size: [160, 240], x: 4000 };
const steel = (side: 1 | -1, from = 3000, to = 5000): Bar => ({
  ...{ size: [80, 200], x: 4000 + side * 120, from, to },
});

/** Místnost 8 × 7 m s podhledem 2 600; trám 5 m volně v ní (od y = 1 000), spodek všech 2 460,5. */
function scene(bars: readonly Bar[], extra: Record<string, unknown> = {}) {
  const f = fixture();
  f.run('wall.rectangle', {
    ...{ storeyId: f.storeyId, typeId: f.type('Zdivo 300'), a: vec(0, 0), b: vec(8000, 7000) },
  });
  const [roomId = ''] = f.run('room.create', { storeyId: f.storeyId, point: vec(1500, 2000) });
  f.run('ceiling.create', { roomId, clearHeight: 2600 });
  const beamIds = bars.map(({ size: [width, height], x, from = 0, to = 5000 }, i) => {
    const [typeId = ''] = f.run('beamType.create', { name: `T${i}`, width, height });
    return f.run('beam.create', {
      ...{ storeyId: f.storeyId, role: 'beam', typeId, vAlign: 'bottom' },
      ...{ start: { x, y: 1000 + from, z: 2460.5 }, end: { x, y: 1000 + to, z: 2460.5 } },
    })[0] as Id;
  });
  const boards = { count: 1, thickness: 12.5 };
  const [id = ''] = f.run('beamBox.create', { beamIds, boards, vapour: false, ...extra });
  return { f, id, beamIds };
}
const solved = (f: Fixture, id: Id) => {
  const s = solvedBox(f.model, id);
  if (!s) throw new Error('kaslík nejde spočítat');
  return s;
};
/** Úseky: šířka × délka. */
const parts = (f: Fixture, id: Id) =>
  solved(f, id).spans.map((p) => [p.right.x - p.left.x, p.s1 - p.s0].map((v) => Math.round(v * 10) / 10));
const bottomArea = (f: Fixture, id: Id) =>
  polygonsArea(boxOutlines(solved(f, id)).flatMap(planePolygon)) / 1e6;

describe('navrh-podkrovi-detaily 2 / kaslík s různou šířkou', () => {
  it('příklad 1–3: 205 v délce 3 000, 365 v délce 2 045, dno všude 2 438, plocha dna 1,36 m²', () => {
    const { f, id } = scene([WOOD, steel(-1), steel(1)]);
    expect(parts(f, id)).toEqual([
      [205, 3000],
      [365, 2045],
    ]);
    expect(solved(f, id).bottom).toBeCloseTo(2438, 3);
    expect(bottomArea(f, id)).toBeCloseTo(1.36, 2);
    expect(solved(f, id).widths).toEqual([205, 365]);
  });

  it('příklad 4: ocel jen vpravo = 285, levá strana zůstane rovná', () => {
    const { f, id } = scene([WOOD, steel(1)]);
    expect(parts(f, id)).toEqual([
      [205, 3000],
      [285, 2045],
    ]);
    const [a, b] = solved(f, id).spans;
    expect(a?.left.x).toBe(b?.left.x);
  });

  it('příklad 5: ocel od 200 do konce = celý kaslík 365; totéž u rozdílu pod 20 mm', () => {
    const short = scene([WOOD, steel(-1, 200), steel(1, 200)]);
    expect(parts(short.f, short.id)).toEqual([[365, 5045]]);
    const thin = scene([WOOD, { size: [15, 200], x: 4087.5, from: 2000 }]);
    expect(parts(thin.f, thin.id)).toEqual([[220, 5045]]);
  });

  it('příklad 6: bez oceli i s ručně zadanou šířkou je jeden úsek jako dosud', () => {
    const plain = scene([WOOD]);
    expect(parts(plain.f, plain.id)).toEqual([[205, 5045]]);
    const own = scene([WOOD, steel(-1), steel(1)], { width: 400 });
    expect(parts(own.f, own.id)).toEqual([[400, 5045]]);
  });

  it('ocel uprostřed: užší, širší, užší; krátká mezera mezi dvěma kusy oceli se nezužuje', () => {
    const mid = scene([WOOD, steel(1, 1500, 3000)]);
    expect(parts(mid.f, mid.id)).toEqual([
      [205, 1500],
      [285, 1545],
      [205, 2000],
    ]);
    const two = scene([WOOD, steel(1, 0, 2000), steel(1, 2200, 5000)]);
    expect(parts(two.f, two.id)).toEqual([[285, 5045]]);
  });
});

describe('navrh-podkrovi-detaily 2 / kontrola rozdílu 1. 1. 2027', () => {
  it('trámy za sebou přesazené do strany: v mezeře je kaslík jako užší z nich, ne jen jejich průnik', () => {
    for (const shift of [100, 250]) {
      const { f, id } = scene([
        { ...WOOD, to: 2000 },
        { ...WOOD, x: 4000 + shift, from: 2500 },
      ]);
      for (const [width] of parts(f, id)) expect(width).toBeGreaterThanOrEqual(205);
    }
  });

  it('ocel vedle boční zdi: příčné čelo se počítá v celé výšce', () => {
    const { f, id } = scene([
      { ...WOOD, x: 170 },
      { ...steel(-1), x: 50 },
    ]);
    const [step] = boxSteps(solved(f, id));
    expect(step).toMatchObject({ narrow: { face: true }, wide: { join: 'wall', face: false } });
    if (!step) return;
    const s = solved(f, id);
    const flat = s.spans.reduce((a, p) => {
      const faces = [p.left, p.right].filter((e) => e.face).length * 162;
      return a + (p.s1 - p.s0) * (p.right.x - p.left.x + faces);
    }, 0);
    const ends = [s.spans[0], s.spans.at(-1)].reduce((a, p) => a + (p ? (p.right.x - p.left.x) * 162 : 0), 0);
    const front = Math.abs(step.wide.x - step.narrow.x) * 162;
    expect(front).toBeGreaterThan(5000);
    expect(boxMeasure(s).area).toBeCloseTo(flat + ends + front, 0);
  });

  it('3D řez rovinou přes místo změny: víko má stejnou plochu jako řez tělesy', () => {
    const { f, id } = scene([WOOD, steel(-1), steel(1)]);
    const bodies = boxBodies(f.model, solved(f, id));
    const mesh = bodies.flatMap((x) => x.surface).flatMap((p) => [p.x, p.y, p.z]);
    const cap = (origin: [number, number, number], normal: [number, number, number]) => {
      const [x, y, z] = origin;
      const [a, b, c] = normal;
      const out = capOf(mesh, { origin: { x, y, z }, normal: { x: a, y: b, z: c } }).mesh;
      let area = 0;
      for (let i = 0; i < out.length; i += 9) {
        const v = (k: number, j: number) => (out[i + 3 * k + j] ?? 0) - (out[i + j] ?? 0);
        const n = [0, 1, 2].map(
          (j) => v(1, (j + 1) % 3) * v(2, (j + 2) % 3) - v(1, (j + 2) % 3) * v(2, (j + 1) % 3),
        );
        area += Math.hypot(...n) / 2;
      }
      return area;
    };
    const t = 12.5;
    // Vodorovně v polovině výšky čel: prstenec obvodu tloušťky desky.
    const ring = 205 * 3000 + 365 * 2045 - (180 * 3000 + 340 * (2045 - 2 * t));
    expect(cap([0, 0, 2520], [0, 0, 1])).toBeCloseTo(ring, 0);
    // Podél oceli: dno, příčné čelo, koncové čelo a deska nad ním v rovině podhledu.
    expect(cap([4120, 0, 0], [1, 0, 0])).toBeCloseTo(2045 * t + 2 * (162 - t) * t + 2 * t * t, 0);
    // Napříč uvnitř příčného čela.
    expect(cap([0, 1000 + 2977.5 + 6, 0], [0, 1, 0])).toBeCloseTo(365 * 162 + 365 * t - 180 * 162, 0);
  });

  it('ocel jen na straně, kde dno navazuje na šikminu: kaslík zub nemá a šířka je jedna', () => {
    const ids = sequentialIds();
    const editor = new Editor(buildSample(BEAM_BOX_WIDTH_SCENE, ids), {
      registry: createCoreRegistry(),
      newId: ids,
    });
    const run = (name: string, params: unknown) => {
      const r = editor.execute(name, params);
      if (!r.ok) throw new Error(r.error.message);
      return r.created[0] as Id;
    };
    const storeyId = Object.values(editor.model.beamBoxes)[0]?.storeyId;
    const put = (width: number, y: number, x0: number) => {
      const typeId = run('beamType.create', { name: `S ${width}`, width, height: 200 });
      const at = { storeyId, role: 'beam', typeId, vAlign: 'bottom' };
      return run('beam.create', { ...at, start: { x: x0, y, z: 2849 }, end: { x: 10150, y, z: 2849 } });
    };
    const id = run('beamBox.create', { beamIds: [put(150, 6850, 5000), put(80, 6965, 7500)] });
    const b = solvedBox(editor.model, id);
    if (!b) throw new Error('kaslík nejde spočítat');
    expect(boxSteps(b)).toEqual([]);
    expect(b.widths).toHaveLength(1);
  });
});

describe('navrh-podkrovi-detaily 2 / kresba, tělesa a výkaz', () => {
  it('půdorys má v místě změny zub na obou stranách', () => {
    const { f, id } = scene([WOOD, steel(-1), steel(1)]);
    const cross = boxEdges(solved(f, id)).filter(([a, b]) => a && b && Math.abs(a.y - b.y) < 0.01);
    const lengths = cross
      .map(([a, b]) => Math.round(Math.abs((a?.x ?? 0) - (b?.x ?? 0))))
      .sort((a, b) => a - b);
    expect(lengths).toEqual([80, 80, 205, 365]);
  });

  it('obložení je uzavřené a nepřekrývá se: objem = rozdíl obalu a vnitřku', () => {
    const { f, id } = scene([WOOD, steel(-1), steel(1)]);
    const volume = boxBodies(f.model, solved(f, id)).reduce((a, x) => a + meshVolume(x.mesh), 0);
    const t = 12.5;
    const h = 2600 - 2438;
    const plan = (d: number) => (205 - 2 * d) * 3000 + (365 - 2 * d) * (2045 - 2 * d);
    // Obal po líc podhledu a v jeho tloušťce už jen vršek čel (podhled sám patří podhledu).
    const around = plan(0) * h - plan(t) * (h - t) + (plan(0) - plan(t)) * t;
    expect(volume / 1e9).toBeCloseTo(around / 1e9, 6);
  });

  it('3D: viditelný líc dna je jedna plocha, mezi díly obložení není čára navíc', () => {
    const { f, id } = scene([WOOD, steel(-1), steel(1)]);
    const s = solved(f, id);
    const low = boxBodies(f.model, s)
      .flatMap((x) => x.edges)
      .filter((e) => e.every((p) => Math.abs(p.z - s.bottom) < 0.01));
    const across = low.filter(([a, b]) => Math.abs(a.y - b.y) < 0.01);
    expect(across.map(([a, b]) => Math.round(Math.abs(a.x - b.x))).sort((a, b) => a - b)).toEqual([
      80, 80, 205, 365,
    ]);
  });

  it('3D: každá vrstva je jedno uzavřené těleso se stejným objemem jako její díly', () => {
    const { f, id } = scene([WOOD, steel(-1), steel(1)], { boards: { count: 2, thickness: 12.5 } });
    const bodies = boxBodies(f.model, solved(f, id));
    for (const layer of [0, 1]) {
      const own = bodies.filter((x) => x.layer === layer);
      const p = own.flatMap((x) => x.surface);
      const soup = { points: p, triangles: p.map((_, i) => i), edges: [] };
      const want = own.reduce((a, x) => a + meshVolume(x.mesh), 0);
      expect(meshVolume(soup) / want).toBeCloseTo(1, 6);
      // Povrch bez vnitřních stěn: součet orientovaných ploch uzavřeného tělesa je nula.
      let [sx, sy, sz] = [0, 0, 0];
      for (let i = 0; i < p.length; i += 3) {
        const [a, b, c] = [p[i], p[i + 1], p[i + 2]];
        if (!a || !b || !c) continue;
        sx += (b.y - a.y) * (c.z - a.z) - (b.z - a.z) * (c.y - a.y);
        sy += (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z);
        sz += (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
      }
      expect(Math.hypot(sx, sy, sz)).toBeLessThan(1);
    }
  });

  it('výkaz: jeden řádek s oběma šířkami a skutečnou plochou', () => {
    const { f, id } = scene([WOOD, steel(-1), steel(1)]);
    const rows = (ceilingQuantitiesQuery.run(f.model, {}) as Row[]).filter((r) => r.kind === 'box');
    expect(rows.map((r) => r.text)).toEqual(['Kaslík na trám, šířka 205 / 365']);
    const h = 162;
    const faces = (2 * 5045 + 205 + 365 + 160) * h;
    expect(boxMeasure(solved(f, id)).area).toBeCloseTo(205 * 3000 + 365 * 2045 + faces, 0);
    expect(rows[0]?.area).toBeCloseTo(3.11, 2);
  });

  it('smazaný trám s ocelí: kaslík zůstane s vlastní osou v největší šířce', () => {
    const { f, id, beamIds } = scene([WOOD, steel(-1), steel(1)]);
    f.run('selection.delete', { beamIds });
    expect(parts(f, id)).toEqual([[365, 5045]]);
  });
});

describe('navrh-podkrovi-detaily 2 / navázání šikminy na hranu kaslíku', () => {
  const sample = () => buildSample(BEAM_BOX_WIDTH_SCENE, sequentialIds());

  it('v lomu se rozšíří jen strana s ocelí, dno naváže na šikminu po celé délce ve stejném místě', () => {
    const m = sample();
    const b = solvedBoxes(m).find((x) => x.spans.some((p) => p.right.join === 'slope'));
    if (!b) throw new Error('chybí kaslík v lomu');
    expect(new Set(b.spans.map((p) => Math.round(p.right.x * 10))).size).toBe(1);
    expect(b.spans.every((p) => p.right.join === 'slope' && !p.right.face)).toBe(true);
    const [step, ...more] = boxSteps(b);
    expect(more).toEqual([]);
    expect(step).toMatchObject({ side: 'left', way: 1, narrow: { face: true }, wide: { face: true } });
    expect((step?.wide.x ?? 0) - (step?.narrow.x ?? 0)).toBeCloseTo(-80, 3);
  });

  it('trám za lomem a ocel přes něj: příčné čelo sahá jen pod šikminu', () => {
    const ids = sequentialIds();
    const editor = new Editor(buildSample(BEAM_BOX_WIDTH_SCENE, ids), {
      registry: createCoreRegistry(),
      newId: ids,
    });
    const run = (name: string, params: unknown) => {
      const r = editor.execute(name, params);
      if (!r.ok) throw new Error(r.error.message);
      return r.created[0] as Id;
    };
    const storeyId = Object.values(editor.model.beamBoxes)[0]?.storeyId;
    const put = (width: number, y: number, x0: number) => {
      const typeId = run('beamType.create', { name: `Z ${width} ${y}`, width, height: 200 });
      const at = { storeyId, role: 'beam', typeId, vAlign: 'bottom' };
      return run('beam.create', { ...at, start: { x: x0, y, z: 2849 }, end: { x: 10150, y, z: 2849 } });
    };
    const wood = put(150, 6350, 5000);
    const id = run('beamBox.create', { beamIds: [wood, put(80, 6465, 7500)] });
    const b = solvedBox(editor.model, id);
    if (!b) throw new Error('kaslík nejde spočítat');
    const [step] = boxSteps(b);
    expect(step?.narrow).toMatchObject({ join: 'flat', face: true });
    expect(step?.wide).toMatchObject({ join: 'slope', face: false });
    const roof = step?.wide.surface;
    if (!step || !roof) throw new Error('chybí šikmina');
    // Čelo se pozná podle bodů v jeho tloušťce za původní hranou; nad líc šikminy smí jen o obložení.
    const front = boxBodies(editor.model, b)
      .filter((x) => !x.fill)
      .flatMap((x) => x.mesh.points)
      .filter((p) => p.y > 6350 + 99.5 && Math.abs(p.x - 5000 - step.s) < 40);
    expect(front.length).toBeGreaterThan(4);
    for (const p of front) expect(p.z).toBeLessThan(zAt(roof.plane, p) + 1.1 * b.thickness);
  });
});

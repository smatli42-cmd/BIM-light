// Čára vrstvy zvolená ve skladbě (docs/editor-typu-skladby.md 27–32): ve Studii je v šedém řezu jen ona, nezdvojí se
// s obrysem ani s hranicemi vrstev, drží přes hřeben i nad stěnou a bez zvolené vrstvy se kresba nezmění.
import { beforeAll, describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { dist, type Vec2 } from '../geometry/index.ts';
import { offSegments, type Seg } from '../geometry/off-segments.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import type { LayerEdge, WallLayer } from '../wall-type/types.ts';
import { drawSection } from './draw.ts';

const P = 'editor-typu-skladby / čára vrstvy';
const MARK = 'čára vrstvy';
const styleOf = (m: Model, name: string) => Object.values(m.display.styles).find((s) => s.name === name)!.id;
const build = (key: string) => buildSample(findSample(key)!, sequentialIds());

/** Čáry řezu daného jména v dané sadě. */
function section(m: Model, name: string, style: string): readonly Primitive[] {
  const s = Object.values(m.sections).find((x) => x.name === name)!;
  const sections = { ...m.sections, [s.id]: { ...s, styleId: styleOf(m, style) } };
  return drawSection({ ...m, sections }, s.id).primitives;
}
function plan(m: Model, style: string): readonly Primitive[] {
  const v = Object.values(m.views)[0]!;
  return drawView({ ...m, views: { ...m.views, [v.id]: { ...v, styleId: styleOf(m, style) } } }, v.id)
    .primitives;
}
type LinePrimitive = Extract<Primitive, { kind: 'line' }>;
const isLine = (p: Primitive): p is LinePrimitive => p.kind === 'line';
const lines = (ps: readonly Primitive[], ...roles: string[]) =>
  ps.filter(isLine).filter((p) => roles.includes(p.source.role));
const segs = (ls: readonly LinePrimitive[]): Seg[] =>
  ls.flatMap((l) => l.points.slice(1).map((q, i): Seg => [l.points[i] as Vec2, q]));
const length = (ss: readonly (readonly [Vec2, Vec2])[]) => ss.reduce((n, [a, b]) => n + dist(a, b), 0);
/** Délka čar vrstvy, která běží podél jiné čáry blíž než 5 mm. */
function doubled(ps: readonly Primitive[], ...roles: string[]): number {
  const others = segs(lines(ps, ...roles));
  return segs(lines(ps, MARK)).reduce(
    (n, [a, b]) => n + dist(a, b) - length(offSegments(a, b, others, 5)),
    0,
  );
}
/** Model se změněnou čárou ve všech skladbách. */
function marked(m: Model, pick: (l: WallLayer) => LayerEdge | undefined): Model {
  const change = ({ line: _old, ...l }: WallLayer): WallLayer => {
    const line = pick(l);
    return line ? { ...l, line } : l;
  };
  const compositions = Object.fromEntries(
    Object.entries(m.compositions).map(([k, c]) => [k, { ...c, layers: c.layers.map(change) }]),
  );
  const wallTypes = Object.fromEntries(
    Object.entries(m.wallTypes).map(([k, t]) => [
      k,
      { ...t, bands: t.bands.map((b) => ({ ...b, layers: b.layers.map(change) })) },
    ]),
  );
  return { ...m, compositions, wallTypes };
}

/** Ukázka s čárou i na parozábraně stěny vikýře. */
function withWall(m: Model): Model {
  const sheet = Object.values(m.materials).find((x) => x.name === 'Parozábrana')!.id;
  const own = Object.values(m.wallTypes).find((t) => t.name.startsWith('Rámová stěna vikýře'))!;
  const all = marked(m, (l) => (l.materialId === sheet ? 'inner' : undefined));
  const id = own.bands[0]!.compositionId!;
  return {
    ...m,
    wallTypes: { ...m.wallTypes, [own.id]: all.wallTypes[own.id]! },
    compositions: { ...m.compositions, [id]: all.compositions[id]! },
  };
}

let m: Model;
beforeAll(() => {
  m = build('cara-vrstvy');
});

describe(`${P}: ukázka cara-vrstvy`, () => {
  it(`${P}: řez střechou ve Studii je šedý a je v něm jen čára fólie, přes hřeben bez přerušení`, () => {
    const ps = section(m, 'Řez střechou', 'Studie');
    expect(lines(ps, 'hranice vrstvy', 'hranice jádra')).toEqual([]);
    const roof = Object.values(m.elements).find((e) => e.category === 'roof')!;
    const own = lines(ps, MARK).filter((l) => l.source.elementId === roof.id);
    expect(own).toHaveLength(1);
    // Jedna lomená čára: okap, hřeben, okap; bez zubů.
    expect(own[0]!.points).toHaveLength(3);
    const [a, top, b] = own[0]!.points as [Vec2, Vec2, Vec2];
    expect(top.y).toBeGreaterThan(Math.max(a.y, b.y) + 1000);
  });

  it(`${P}: vikýř s rovným stropem – čára od hrotu mezery k čelní stěně, podél mezery se nezdvojí`, () => {
    const ps = section(m, 'Řez vikýřem', 'Studie');
    const [front, tip]: Seg = [
      { x: 2246, y: 2724.9 },
      { x: 3665.1, y: 2874 },
    ];
    // Celý úsek je pokrytý čarou a za hrotem podél mezery už čára není.
    expect(length(offSegments(front, tip, segs(lines(ps, MARK)), 1))).toBeLessThan(2);
    const beyond = { x: tip.x + 400, y: tip.y + 400 * ((tip.y - front.y) / (tip.x - front.x)) };
    expect(length(offSegments(tip, beyond, segs(lines(ps, MARK)), 1))).toBeGreaterThan(395);
    expect(doubled(ps, 'obrys')).toBeLessThan(10);
  });

  it(`${P}: kde se kreslí hranice vrstev (Projekt), nic se nezdvojí a počet čar vrstev neroste`, () => {
    for (const name of ['Řez vikýřem', 'Řez střechou']) {
      const ps = section(m, name, 'Projekt');
      expect(lines(ps, MARK).length).toBeGreaterThan(0);
      expect(doubled(ps, 'obrys', 'hranice vrstvy', 'hranice jádra')).toBeLessThan(10);
    }
    const ps = plan(withWall(m), 'Projekt');
    expect(lines(ps, MARK).length).toBeGreaterThan(0);
    expect(doubled(ps, 'obrys', 'hranice vrstvy', 'hranice jádra')).toBeLessThan(10);
  });

  it(`${P}: půdorys stěny ve Studii má čáru parozábrany a žádnou jinou hranici vrstev`, () => {
    const ps = plan(withWall(m), 'Studie');
    expect(lines(ps, MARK).length).toBeGreaterThan(0);
    expect(lines(ps, 'hranice vrstvy', 'hranice jádra')).toEqual([]);
  });

  it(`${P}: bez zvolené vrstvy zbude stejná kresba jen bez čar`, () => {
    const off = marked(m, () => undefined);
    for (const name of ['Řez vikýřem', 'Řez střechou']) {
      const rest = section(m, name, 'Studie').filter((p) => p.source.role !== MARK);
      expect(section(off, name, 'Studie')).toEqual(rest);
    }
  });

  it(`${P}: pero je z grafiky prvku a položka kresby čáru v sadě vypne (základy 11, 32)`, () => {
    const editor = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds() });
    const set = (items: object) => {
      const r = editor.execute('display.setItems', { styleId: styleOf(m, 'Studie'), items });
      if (!r.ok) throw new Error(r.error.message);
      return lines(section(editor.model, 'Řez střechou', 'Studie'), MARK);
    };
    expect(set({ 'roof.mark': { pen: 7 } }).map((l) => l.stroke.pen)).toEqual([7]);
    expect(set({ 'roof.mark': { visible: false } })).toEqual([]);
  });
});

describe(`${P}: tlustá vrstva a trámy`, () => {
  it(`${P}: u tlusté vrstvy jen zvolená hrana, dole a nahoře jsou od sebe o její tloušťku`, () => {
    const edge = (line: LayerEdge) => {
      const one = marked(m, (l) => (l.thickness === 200 ? line : undefined));
      const ls = lines(section(one, 'Řez střechou', 'Studie'), MARK);
      return Math.max(...ls.flatMap((l) => l.points.map((q) => q.y)));
    };
    const roof = Object.values(m.roofTypes).find((t) => t.mark === 'R1')!;
    expect(m.compositions[roof.compositionId]!.layers.map((l) => l.thickness)).toContain(200);
    // Ve svislém řezu sklonem 35° je výška vrstvy 200 / cos 35°.
    expect(edge('outer') - edge('inner')).toBeCloseTo(200 / Math.cos((35 * Math.PI) / 180), 0);
  });

  it(`${P}: čára spodku krokví se přeruší u pozednice a vaznice`, () => {
    const k = marked(build('krov-lezata'), (l) => (l.function === 'core' ? 'inner' : undefined));
    const beams = new Set(Object.values(k.elements).flatMap((e) => (e.category === 'beam' ? [e.id] : [])));
    let hit = 0;
    let [beamCuts, marks] = [0, 0];
    for (const s of Object.values(k.sections)) {
      const ps = drawSection(k, s.id).primitives;
      const cut = ps.flatMap((p) =>
        p.kind === 'fill' && beams.has(p.source.elementId ?? '') && !p.source.role.includes('pohled')
          ? [p.polygon]
          : [],
      );
      beamCuts += cut.length;
      marks += lines(ps, MARK).length;
      for (const [a, b] of segs(lines(ps, MARK)))
        for (let t = 0.02; t < 1; t += 0.02) {
          const q = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
          if (cut.some((poly) => deepInside(q, poly))) hit++;
        }
    }
    expect([beamCuts > 0, marks > 0]).toEqual([true, true]);
    expect(hit).toBe(0);
  });
});

describe(`${P}: výškové pásy stěny`, () => {
  /** Zeď se soklem 800 mm ze stejného zdiva; čára na vnitřní hraně jádra v pásu `band`. Vrací výšky čáry. */
  function levels(band: number): number[] {
    const f = fixture();
    const typeId = f.type('Obvodová zateplená 465');
    f.run('wallType.addBand', { typeId, height: 800 });
    const layerIndex = f.model.wallTypes[typeId]!.bands[band]!.layers.findIndex((l) => l.function === 'core');
    f.run('wallType.updateLayer', { typeId, bandIndex: band, layerIndex, line: 'inner' });
    f.line({ x: 0, y: 0 }, { x: 4000, y: 0 }, { typeId });
    f.run('section.create', { start: { x: 2000, y: -2000 }, end: { x: 2000, y: 2000 }, name: 'A' });
    return lines(section(f.model, 'A', 'Studie'), MARK).flatMap((l) => l.points.map((q) => q.y));
  }

  it(`${P}: čára zvolená jen v hlavním pásu začíná nad soklem, jen v soklu u něj končí`, () => {
    const [low, high] = [levels(0), levels(1)];
    expect([Math.max(...low), Math.min(...high)]).toEqual([800, 800]);
    expect(Math.min(...low)).toBeLessThan(1);
    expect(Math.max(...high)).toBeGreaterThan(2000);
  });
});

/** Bod aspoň 2 mm uvnitř mnohoúhelníku. */
function deepInside(q: Vec2, poly: readonly Vec2[]): boolean {
  const inside = (p: Vec2) =>
    poly.reduce((r, a, i) => {
      const b = poly[(i + 1) % poly.length] as Vec2;
      const over = a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x;
      return over ? !r : r;
    }, false);
  return [-2, 2].every((d) => inside({ x: q.x + d, y: q.y }) && inside({ x: q.x, y: q.y + d }));
}

// Půdorysná značka schodiště podle ČSN 01 3420 z kostry (navrh-schodiste-2 část 5.1, 5.2; doplňky E7–E10;
// rozhodnutí U2): výstupní čára po ramenech, popis n × h × b, čísla krajních stupňů, zlom se zalomením,
// výstupní stupeň; nastavení značky patří stylu pohledu (položky stair.*, display.setItems).
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { dist, type Vec2 } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { styleOfView } from '../view/effective.ts';
import { drawView } from '../view/draw-view.ts';
import { allStairs, stairGeometry } from './geometry.ts';
import { flightLabel } from './plan-labels.ts';

const P = 'navrh-schodiste-2 / 5.1';

function scene() {
  const m = buildSample(findSample('schodiste-u-znacka')!, sequentialIds());
  const ed = new Editor(m, { registry: createCoreRegistry(), newId: sequentialIds(9000) });
  const run = (name: string, p: unknown) => {
    const r = ed.execute(name, p);
    if (!r.ok) throw new Error(r.error.message);
  };
  return { ed, run };
}

const storeyView = (m: Model, name: string) => {
  const st = Object.values(m.storeys).find((s) => s.name === name)!;
  return Object.values(m.views).find((v) => v.storeyId === st.id)!;
};
const stairOn = (m: Model, name: string) => allStairs(m).find((s) => m.storeys[s.storeyId]?.name === name)!;
/** Primitiva schodiště nastupujícího v `stairStorey` v pohledu podlaží `viewStorey`. */
const prims = (m: Model, viewStorey: string, stairStorey = viewStorey) =>
  drawView(m, storeyView(m, viewStorey).id).primitives.filter(
    (p) => p.source.elementId === stairOn(m, stairStorey).id,
  );
const role = (ps: readonly Primitive[], r: string) => ps.filter((p) => p.source.role === r);
const texts = (ps: readonly Primitive[], r: string) =>
  role(ps, r).flatMap((p) => (p.kind === 'text' ? [p.text] : []));
const setSymbol = (ed: Editor, run: (n: string, p: unknown) => void, items: object) =>
  run('display.setItems', {
    styleId: styleOfView(ed.model.display, storeyView(ed.model, '1.NP')).id,
    items,
  });

describe(`${P}: půdorysná značka schodiště podle ČSN 01 3420`, () => {
  it(`${P} výstupní čára: každé rameno zvlášť, kroužek na nástupní a šipka na výstupní hraně, přes podestu ne`, () => {
    const { ed } = scene();
    const m = ed.model;
    const ps = prims(m, '1.NP');
    expect(role(ps, 'kroužek výstupní čáry')).toHaveLength(2);
    expect(role(ps, 'šipka výstupní čáry')).toHaveLength(2);
    const g = stairGeometry(m, stairOn(m, '1.NP'));
    if (typeof g === 'string') throw new Error(g);
    const landing = g.layout.landings[0]!.outline;
    const inside = (p: Vec2) =>
      p.x > Math.min(...landing.map((q) => q.x)) + 1 &&
      p.x < Math.max(...landing.map((q) => q.x)) - 1 &&
      p.y > Math.min(...landing.map((q) => q.y)) + 1 &&
      p.y < Math.max(...landing.map((q) => q.y)) - 1;
    for (const l of role(ps, 'výstupní čára'))
      if (l.kind === 'line') expect(l.points.some(inside)).toBe(false);
  });

  it(`${P} E8 d volba stylu „i přes podestu“: jedna čára, jeden kroužek a jedna šipka`, () => {
    const { ed, run } = scene();
    setSymbol(ed, run, { 'stair.walkLine': { options: { overLanding: true } } });
    const ps = prims(ed.model, '1.NP');
    expect(role(ps, 'kroužek výstupní čáry')).toHaveLength(1);
    expect(role(ps, 'šipka výstupní čáry')).toHaveLength(1);
  });

  it(`${P} U2 popis n × h × b u každého ramene; volba jeden za schodiště nebo žádný; E10 v podlaží nad ne`, () => {
    const { ed, run } = scene();
    expect(texts(prims(ed.model, '1.NP'), 'popis schodiště')).toEqual(['9 × 166,7 × 296', '9 × 166,7 × 296']);
    expect(texts(prims(ed.model, '2.NP', '1.NP'), 'popis schodiště')).toEqual([]);
    setSymbol(ed, run, { 'stair.label': { options: { content: 'whole' } } });
    expect(texts(prims(ed.model, '1.NP'), 'popis schodiště')).toEqual(['18 × 166,7 × 296']);
    setSymbol(ed, run, { 'stair.label': { visible: false } });
    expect(texts(prims(ed.model, '1.NP'), 'popis schodiště')).toEqual([]);
    expect(flightLabel(8, 167, 290)).toBe('8 × 167 × 290');
  });

  it(`${P} čísla jen prvního a posledního stupně ramene; volba všechna / žádná`, () => {
    const { ed, run } = scene();
    expect(texts(prims(ed.model, '1.NP'), 'číslo stupně')).toEqual(['1', '8', '10', '17']);
    setSymbol(ed, run, { 'stair.numbers': { options: { which: 'all' } } });
    expect(texts(prims(ed.model, '1.NP'), 'číslo stupně')).toHaveLength(16);
    setSymbol(ed, run, { 'stair.numbers': { visible: false } });
    expect(texts(prims(ed.model, '1.NP'), 'číslo stupně')).toEqual([]);
  });

  it('fronta NZ5-1: čísla stupňů leží na opačné straně výstupní čáry než popis ramene, i u druhého ramene do U', () => {
    const { ed } = scene();
    const ps = prims(ed.model, '1.NP');
    const at = (r: string) => role(ps, r).flatMap((p) => (p.kind === 'text' ? [p] : []));
    const labels = at('popis schodiště');
    expect(labels).toHaveLength(2);
    const walk = role(ps, 'výstupní čára').flatMap((p) => (p.kind === 'line' ? [p.points] : []));
    for (const l of labels) {
      // Rameno popisu = nejbližší výstupní čára; „nahoru“ ve směru čtení popisu.
      const up = { x: -Math.sin(l.angle ?? 0), y: Math.cos(l.angle ?? 0) };
      const h = (q: { x: number; y: number }) => (q.x - l.at.x) * up.x + (q.y - l.at.y) * up.y;
      const line = Math.max(...walk.map((pts) => h(pts[0]!)).filter((x) => x < 0));
      const near = at('číslo stupně').filter((n) => Math.abs(h(n.at) - line) < 400);
      expect(near).toHaveLength(2);
      for (const n of near) expect(h(n.at)).toBeLessThan(line - 100);
    }
  });

  it(`${P} zlom: jedna tenká čára se zalomením; dvojitá šikmá jen jako volba stylu; typ může určit sám`, () => {
    const { ed, run } = scene();
    const breaks = () => role(prims(ed.model, '1.NP'), 'čára řezu');
    expect(breaks()).toHaveLength(1);
    const z = breaks()[0];
    expect(z?.kind === 'line' && z.points.length).toBe(6);
    expect(z?.kind === 'line' && z.stroke.lineType).toBe('solid');
    setSymbol(ed, run, { 'stair.breakLine': { options: { shape: 'double' } } });
    expect(breaks()).toHaveLength(2);
    run('stairType.update', { typeId: stairOn(ed.model, '1.NP').typeId, plan: { cutLine: 'single' } });
    expect(breaks()).toHaveLength(1);
    const single = breaks()[0];
    expect(single?.kind === 'line' && single.points).toHaveLength(2);
  });

  it(`${P} E7 výstupní stupeň v úrovni podlahy: hrana navíc se nekreslí, šipka končí na jeho přední hraně`, () => {
    const { ed } = scene();
    const m = ed.model;
    const s = stairOn(m, '2.NP');
    const g = stairGeometry(m, s);
    if (typeof g === 'string') throw new Error(g);
    const last = g.layout.runs[g.layout.runs.length - 1]!;
    expect(last.treads).toBe(last.risers);
    expect(g.skeleton.flights.map((f) => [f.risers, f.treads, Math.round(f.going)])).toEqual([
      [9, 8, 296],
      [9, 9, 296],
    ]);
    // V podlaží nad (3.NP) celé schodiště: hran stupňů = všechny kromě zadní hrany výstupního stupně.
    const ps = prims(m, '3.NP', '2.NP');
    const edges = g.layout.runs.reduce((a, r) => a + r.edges.length, 0) - 1;
    expect(role(ps, 'hrana stupně')).toHaveLength(edges);
    const arrows = role(ps, 'šipka výstupní čáry');
    const tip = arrows[arrows.length - 1];
    const [a, b] = last.edges[last.treads - 1]!;
    const front = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    expect(tip?.kind === 'line' && dist(tip.points[1] as Vec2, front)).toBeLessThan(1);
  });

  it(`${P} display.setItems: značka patří stylu, neuvedené zůstane, návrat na ČSN; jde přes Undo`, () => {
    const { ed, run } = scene();
    const items = () => styleOfView(ed.model.display, storeyView(ed.model, '1.NP')).items;
    const double = { 'stair.breakLine': { options: { shape: 'double' } } };
    setSymbol(ed, run, double);
    setSymbol(ed, run, { 'stair.label': { visible: false } });
    expect(items()).toEqual({ ...double, 'stair.label': { visible: false } });
    ed.undo();
    expect(items()).toEqual(double);
    setSymbol(ed, run, { 'stair.breakLine': null });
    expect(items()).toBeUndefined();
  });
});

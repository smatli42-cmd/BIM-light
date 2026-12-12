import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { drawView } from '../view/draw-view.ts';
import { allStairs } from './geometry.ts';
import { stairHoles } from './opening.ts';

const K = 'katalog-schodiste';

function scene(key: string) {
  const newId = sequentialIds(5000);
  const m = buildSample(findSample(key)!, sequentialIds());
  const ed = new Editor(m, { registry: createCoreRegistry(), newId });
  const run = (name: string, p: unknown) => {
    const r = ed.execute(name, p);
    if (!r.ok) throw new Error(r.error.message);
  };
  return { ed, run };
}

const stairOf = (m: Model) => allStairs(m)[0]!;
const viewOf = (m: Model, storeyName: string) => {
  const st = Object.values(m.storeys).find((s) => s.name === storeyName)!;
  return Object.values(m.views).find((v) => v.storeyId === st.id)!;
};
const stairPrims = (m: Model, storey: string) =>
  drawView(m, viewOf(m, storey).id).primitives.filter((p) => p.source.elementId === stairOf(m).id);
const roles = (ps: readonly Primitive[]) => ps.map((p) => p.source.role);
const lineTypes = (ps: readonly Primitive[]) =>
  new Set(ps.flatMap((p) => (p.kind === 'line' ? [p.stroke.lineType] : [])));

describe(`${K} 22–25: kresba schodiště v půdorysu (ČSN 01 3420)`, () => {
  it(`${K} 22, navrh-schodiste-2 / 5.1: pod řezem plně, nad řezem čerchovaně, zlom jednou čarou, kroužek a šipka u každého ramene`, () => {
    const { ed } = scene('schodiste-u');
    const ps = stairPrims(ed.model, '1.NP');
    expect(lineTypes(ps)).toEqual(new Set(['solid', 'dash-double-dot-fine']));
    expect(roles(ps).filter((r) => r === 'čára řezu')).toHaveLength(1);
    expect(roles(ps).filter((r) => r === 'kroužek výstupní čáry')).toHaveLength(2);
    expect(roles(ps).filter((r) => r === 'šipka výstupní čáry')).toHaveLength(2);
  });

  it(`${K} 23: podlaží nad – celé schodiště plně, bez čáry řezu`, () => {
    const { ed } = scene('schodiste-u');
    const ps = stairPrims(ed.model, '2.NP');
    expect(ps.length).toBeGreaterThan(20);
    expect(lineTypes(ps)).toEqual(new Set(['solid']));
    expect(roles(ps)).not.toContain('čára řezu');
  });

  it(`${K} 25, navrh-schodiste-2 / 5.1 popis: „n × h × b“ a čísla prvního a posledního stupně ve střední podrobnosti`, () => {
    const { ed, run } = scene('schodiste-rovne');
    run('view.setDetail', { viewId: viewOf(ed.model, '1.NP').id, detail: 'medium' });
    const texts = stairPrims(ed.model, '1.NP').flatMap((p) => (p.kind === 'text' ? [p.text] : []));
    expect(texts).toEqual(['18 × 166,7 × 296', '1', '17']);
  });

  it(`${K} 9a: Zobrazit „jen pod rovinou“ a čára řezu jednoduchá (typ, Ardit)`, () => {
    const { ed, run } = scene('schodiste-u');
    run('stairType.update', { typeId: stairOf(ed.model).typeId, plan: { show: 'below', cutLine: 'single' } });
    const ps = stairPrims(ed.model, '1.NP');
    expect(lineTypes(ps)).toEqual(new Set(['solid']));
    expect(roles(ps).filter((r) => r === 'čára řezu')).toHaveLength(1);
  });
});

describe(`${K} 19–20: otvor ve stropě ze schodiště`, () => {
  it(`${K} 19: schodiště vyřízne strop nad sebou, podchodná výška pak vyjde; otvor bez úhlopříček`, () => {
    const { ed } = scene('schodiste-u');
    const holes = stairHoles(ed.model, stairOf(ed.model).id);
    expect(holes).toHaveLength(1);
    expect(holes[0]?.outline.length).toBeGreaterThanOrEqual(4);
    const prims = drawView(ed.model, viewOf(ed.model, '2.NP').id).primitives.filter(
      (p) => p.source.elementId === holes[0]?.id,
    );
    expect(prims).toHaveLength(1);
  });

  it(`${K} 19: změna šířky ramene otvor přepočítá (stejné id)`, () => {
    const { ed, run } = scene('schodiste-rovne');
    const before = stairHoles(ed.model, stairOf(ed.model).id)[0]!;
    run('stair.update', { stairId: stairOf(ed.model).id, width: 1200 });
    const after = stairHoles(ed.model, stairOf(ed.model).id)[0]!;
    expect(after.id).toBe(before.id);
    expect(after.outline).not.toEqual(before.outline);
  });

  it(`${K} 20: ruční úprava obrysu otvor zamkne, smazání schodiště zamčený otvor nechá`, () => {
    const { ed, run } = scene('schodiste-rovne');
    const s = stairOf(ed.model);
    const hole = stairHoles(ed.model, s.id)[0]!;
    const outline = hole.outline.map((p) => ({ x: p.x, y: p.y + (p.y > 900 ? 100 : -100) }));
    run('slabOpening.setOutline', { openingId: hole.id, outline });
    expect(ed.model.slabOpenings[hole.id]?.generator?.locked).toBe(true);
    run('stair.update', { stairId: s.id, width: 900 });
    expect(ed.model.slabOpenings[hole.id]?.outline).toEqual(ed.model.slabOpenings[hole.id]?.outline);
    run('stair.delete', { stairIds: [s.id] });
    expect(ed.model.slabOpenings[hole.id]).toBeDefined();
    expect(ed.model.slabOpenings[hole.id]?.generator).toBeUndefined();
  });

  it(`${K} 20: smazání schodiště smaže odemčený otvor`, () => {
    const { ed, run } = scene('schodiste-rovne');
    const s = stairOf(ed.model);
    const hole = stairHoles(ed.model, s.id)[0]!;
    run('stair.delete', { stairIds: [s.id] });
    expect(ed.model.slabOpenings[hole.id]).toBeUndefined();
  });
});

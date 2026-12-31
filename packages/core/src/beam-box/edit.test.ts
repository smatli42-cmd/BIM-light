// Kaslík na trám: konce, příčky, ruční hodnoty, posun a smazání trámu (navrh-rovny-podhled.md). Příklady jsou vymyšlené.
import { describe, expect, it } from 'vitest';
import { polygonsArea } from '../covering/polygon.ts';
import { vec } from '../geometry/index.ts';
import { effectiveFrame } from '../section/frame.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { slabCut } from '../section/cut.ts';
import type { Slab } from '../slab/types.ts';
import { boxBodies } from './bodies.ts';
import { boxIssues } from './check.ts';
import { boxCut } from './section.ts';
import { solvedBox } from './solve.ts';

const CEILING = 'slab-type-ceiling-attic';

/** Strop podkroví S1 (SDK 13, parozábrana 1, izolace 200) ve výšce 2 600 a trám 150 × 200 pod ním. */
function slabScene({ y0 = 0, y1 = 4000 } = {}) {
  const f = fixture();
  const [slabId = ''] = f.run('slab.create', {
    ...{ storeyId: f.storeyId, typeId: CEILING, rect: { a: vec(0, 0), b: vec(6000, 4000) } },
    ...{ topOffset: 2814, slabFunction: 'ceiling' },
  });
  const [typeId = ''] = f.run('beamType.create', { name: 'T 150/200', width: 150, height: 200 });
  const [beamId = ''] = f.run('beam.create', {
    ...{ storeyId: f.storeyId, role: 'beam', typeId, vAlign: 'bottom' },
    ...{ start: { x: 3000, y: y0, z: 2500 }, end: { x: 3000, y: y1, z: 2500 } },
  });
  return { f, slabId, beamId };
}

const solved = (f: Fixture, id: string) => {
  const s = solvedBox(f.model, id);
  if (!s) throw new Error('kaslík nejde spočítat');
  return s;
};
const box = (f: Fixture, params: Record<string, unknown>) => f.run('beamBox.create', params)[0] ?? '';
function frame(f: Fixture, a = vec(-1000, 2000), b = vec(7000, 2000)) {
  const [id = ''] = f.run('section.create', { start: a, end: b });
  return effectiveFrame(f.model.sectionPresets, f.model.sections[id] as never);
}
const area = (pieces: ReturnType<typeof boxCut>) => polygonsArea(pieces.flatMap((p) => p.shapes));

describe('navrh-rovny-podhled 3 / kaslík pod stropem z desky s izolací', () => {
  it('sádrokarton i parozábrana jdou po kaslíku, izolace stropu zůstane a izolace vyplní i kaslík', () => {
    const { f, slabId, beamId } = slabScene();
    const id = box(f, { beamIds: [beamId] });
    const s = solved(f, id);
    expect(s.layers.map((l) => l.thickness)).toEqual([13, 1]);
    expect(s.bottom).toBeCloseTo(2500 - 10 - 14, 3);
    const fr = frame(f);
    const pieces = boxCut(f.model, s, fr, null);
    expect(pieces.map((p) => p.layer)).toEqual([0, 1, 2]);
    // Vnitřek šířky trámu a dvou mezer od obložení ke spodku izolace stropu.
    expect(area(pieces.slice(2))).toBeCloseTo(170 * (2614 - 2490), 0);
    const slab = slabCut(f.model, f.model.elements[slabId] as Slab, fr, null);
    const widths = [0, 1, 2].map((k) => {
      const own = slab.filter((p) => p.layer === k).flatMap((p) => p.shapes);
      return polygonsArea(own) / ([13, 1, 200][k] ?? 1);
    });
    expect(widths[0]).toBeCloseTo(6000 - s.width, 1);
    expect(widths[1]).toBeCloseTo(6000 - s.width, 1);
    expect(widths[2]).toBeCloseTo(6000, 1);
  });

  it('trám, který končí v místnosti, má na konci čelo', () => {
    const { f, beamId } = slabScene({ y1: 2500 });
    const s = solved(f, box(f, { beamIds: [beamId] }));
    expect(s.caps).toEqual({ start: true, end: true });
    expect(s.spans.at(-1)?.s1).toBeCloseTo(2500 + 24, 3);
    const lengthwise = boxCut(f.model, s, frame(f, vec(3000, -1000), vec(3000, 5000)), null);
    const top = lengthwise.filter((p) => p.layer === 0).flatMap((p) => p.shapes.flatMap((q) => q.outer));
    expect(Math.max(...top.map((p) => p.y))).toBeCloseTo(2613, 1);
  });

  it('tělesa se nepřekrývají: objem obložení a izolace je celý vnitřek kaslíku', () => {
    const { f, beamId } = slabScene();
    const s = solved(f, box(f, { beamIds: [beamId] }));
    const layers = new Set(boxBodies(f.model, s).map((b) => b.layer));
    expect([...layers]).toEqual([0, 1, 2]);
  });
});

describe('navrh-rovny-podhled / ruční hodnoty kaslíku', () => {
  it('ručně zadaná šířka a dno zůstanou i po posunu trámu, „auto“ je vrátí podle trámu', () => {
    const { f, beamId } = slabScene();
    const id = box(f, { beamIds: [beamId], width: 300, bottom: 2400 });
    f.run('selection.move', { beamIds: [beamId], vector: { x: 200, y: 0, z: -20 } });
    expect(solved(f, id)).toMatchObject({ width: 300, bottom: 2400 });
    f.run('beamBox.update', { beamBoxIds: [id], width: 'auto', bottom: 'auto' });
    expect(solved(f, id).width).toBeCloseTo(150 + 2 * 24, 3);
    expect(solved(f, id).bottom).toBeCloseTo(2480 - 24, 3);
  });

  it('trám níž o 20 mm: dno klesne o 20 mm', () => {
    const { f, beamId } = slabScene();
    const id = box(f, { beamIds: [beamId] });
    const before = solved(f, id).bottom;
    f.run('selection.move', { beamIds: [beamId], vector: { x: 0, y: 0, z: -20 } });
    expect(before - solved(f, id).bottom).toBeCloseTo(20, 3);
  });

  it('desky, parozábrana, čelo a konce jdou zadat zvlášť', () => {
    const { f, beamId } = slabScene();
    const id = box(f, {
      ...{ beamIds: [beamId], boards: { count: 2, thickness: 12.5 }, vapour: false },
      ...{ faceRight: 'no', startOffset: 500, endOffset: 300 },
    });
    const s = solved(f, id);
    expect(s.layers.map((l) => l.thickness)).toEqual([12.5, 12.5]);
    expect(s.spans[0]).toMatchObject({ s0: 500, s1: 3700, left: { face: true }, right: { face: false } });
  });
});

describe('navrh-rovny-podhled / kaslík a jeho trám', () => {
  it('smazaný trám: kaslík zůstane na místě s vlastní osou; Zpět vrátí obojí', () => {
    const { f, beamId } = slabScene();
    const id = box(f, { beamIds: [beamId] });
    const { width, bottom } = solved(f, id);
    f.run('selection.delete', { beamIds: [beamId] });
    expect(f.model.beamBoxes[id]?.host.kind).toBe('axis');
    expect(solved(f, id).width).toBeCloseTo(width, 1);
    expect(solved(f, id).bottom).toBeCloseTo(bottom, 1);
    f.editor.undo();
    expect(f.model.beamBoxes[id]?.host.kind).toBe('beams');
  });

  it('zrcadlený trám má odsazení na stejných bocích', () => {
    const { f, beamId } = slabScene();
    const id = box(f, { beamIds: [beamId], gapLeft: 10, gapRight: 40 });
    f.run('selection.transform', { beamIds: [beamId], mirror: { a: vec(0, 0), b: vec(0, 1000) } });
    expect(f.model.beamBoxes[id]?.gaps).toMatchObject({ left: 40, right: 10 });
  });

  it('kaslík bez trámu: osa, šířka a hloubka pod podhledem', () => {
    const { f } = slabScene();
    const id = box(f, {
      storeyId: f.storeyId,
      start: vec(1000, 500),
      end: vec(1000, 3500),
      width: 250,
      depth: 175,
    });
    expect(solved(f, id)).toMatchObject({ width: 250, bottom: 2425 });
  });

  it('upozorní, když na kaslík podhled nenavazuje nebo ho trám prorazí', () => {
    const { f, slabId, beamId } = slabScene();
    const id = box(f, { beamIds: [beamId], bottom: 2520 });
    expect(boxIssues(f.model, solved(f, id)).map((i) => i.kind)).toEqual(['high']);
    f.run('selection.delete', { slabIds: [slabId] });
    expect(boxIssues(f.model, solved(f, id)).map((i) => i.kind)).toContain('alone');
  });
});

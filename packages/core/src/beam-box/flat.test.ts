// Kaslík na trám pod rovným podhledem (navrh-rovny-podhled.md, případ B): příklady jsou vymyšlené.
import { describe, expect, it } from 'vitest';
import { polygonsArea } from '../covering/polygon.ts';
import { vec } from '../geometry/index.ts';
import { effectiveFrame } from '../section/frame.ts';
import { exactCutRows } from '../section/content.ts';
import { suspendedCut } from '../ceiling/section.ts';
import { solvedCeiling } from '../ceiling/solve.ts';
import { drawView } from '../view/draw-view.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { boxCut } from './section.ts';
import { solvedBox } from './solve.ts';

/** Místnost 6 × 4 m s podhledem ve výšce 2 600 a trám napříč uprostřed: spodek 2 500. */
function scene(
  beams: readonly { width: number; height: number; x: number }[] = [{ width: 150, height: 200, x: 3000 }],
) {
  const f = fixture();
  f.run('wall.rectangle', {
    ...{ storeyId: f.storeyId, typeId: f.type('Zdivo 300'), a: vec(0, 0), b: vec(6000, 4000) },
  });
  const [roomId = ''] = f.run('room.create', { storeyId: f.storeyId, point: vec(1500, 2000) });
  const [ceilingId = ''] = f.run('ceiling.create', { roomId, clearHeight: 2600 });
  const ids = beams.map(({ width, height, x }) => {
    const [typeId = ''] = f.run('beamType.create', { name: `T ${width} ${x}`, width, height });
    const [id = ''] = f.run('beam.create', {
      ...{ storeyId: f.storeyId, role: 'beam', typeId, vAlign: 'bottom' },
      ...{ start: { x, y: 0, z: 2500 }, end: { x, y: 4000, z: 2500 } },
    });
    return id;
  });
  return { f, roomId, ceilingId, beams: ids };
}

const solved = (f: Fixture, id: string) => {
  const s = solvedBox(f.model, id);
  if (!s) throw new Error('kaslík nejde spočítat');
  return s;
};
const make = (f: Fixture, params: Record<string, unknown>) => f.run('beamBox.create', params)[0] ?? '';

/** Příčný řez kaslíkem ve výšce podhledu. */
function section(f: Fixture, y = 2000) {
  const [id = ''] = f.run('section.create', { start: vec(-1000, y), end: vec(7000, y) });
  return f.model.sections[id] as NonNullable<(typeof f.model.sections)[string]>;
}

describe('navrh-rovny-podhled 2 / kaslík pod rovným podhledem', () => {
  it('trám 150 a dva profily 55 po stranách se obejdou celé: 260 + 2 × (10 + 12,5) = 305 mm', () => {
    const { f, beams } = scene([
      { width: 150, height: 200, x: 3000 },
      { width: 55, height: 180, x: 2897.5 },
      { width: 55, height: 180, x: 3102.5 },
    ]);
    const s = solved(f, make(f, { beamIds: beams }));
    expect(s.width).toBeCloseTo(305, 3);
    expect(s.bottom).toBeCloseTo(2500 - 10 - 12.5, 3);
    expect(s.spans).toHaveLength(1);
    expect(s.spans[0]?.left).toMatchObject({ join: 'flat', face: true, top: 2600 });
    expect(s.spans[0]?.right).toMatchObject({ join: 'flat', face: true, top: 2600 });
  });

  it('odsazení vlevo 10, vpravo 40 a dole 25: vnější šířka 225, dno 37,5 pod trámem', () => {
    const { f, beams } = scene();
    const s = solved(f, make(f, { beamIds: beams, gapLeft: 10, gapRight: 40, gapBottom: 25 }));
    expect(s.width).toBeCloseTo(225, 3);
    expect(s.bottom).toBeCloseTo(2500 - 37.5, 3);
    // Osa trámu jde nahoru po výkrese, vpravo je tedy +x.
    expect(s.spans[0]?.right.x).toBeCloseTo(75 + 52.5, 3);
  });

  it('konce kaslíku v líci stěn, ve stěně už není', () => {
    const { f, beams } = scene();
    const s = solved(f, make(f, { beamIds: beams }));
    const l = s.spans.reduce((a, p) => a + p.s1 - p.s0, 0);
    const room = Math.sqrt(
      polygonsArea(solvedCeiling(f.model, Object.keys(f.model.ceilings)[0] ?? '')?.plan ?? []),
    );
    expect(room).toBeGreaterThan(0);
    expect(l).toBeGreaterThan(3000);
    expect(l).toBeLessThanOrEqual(4000);
    expect(s.caps).toEqual({ start: false, end: false });
  });
});

describe('navrh-rovny-podhled 3 / řez kaslíkem', () => {
  it('sádrokarton je jedna souvislá čára a nad trámem deska není', () => {
    const { f, ceilingId, beams } = scene();
    const id = make(f, { beamIds: beams });
    const s = section(f);
    const frame = effectiveFrame(f.model.sectionPresets, s);
    const box = boxCut(f.model, solved(f, id), frame, null);
    expect(box).toHaveLength(1);
    // Čela 2 × (2 600 + 12,5 − dno) a dno mezi nimi.
    const [h, w] = [2612.5 - 2477.5, 195];
    expect(polygonsArea([...(box[0]?.shapes ?? [])])).toBeCloseTo(2 * h * 12.5 + (w - 25) * 12.5, 0);
    const c = solvedCeiling(f.model, ceilingId);
    const boards = c ? suspendedCut(f.model, c, frame, null) : [];
    expect(boards).toHaveLength(2);
    const over = boards
      .flatMap((p) => p.shapes.flatMap((q) => q.outer))
      .filter((p) => p.x > 4000 - 97 && p.x < 4000 + 97);
    expect(over).toEqual([]);
    // Obě desky končí přesně na bocích kaslíku.
    const xs = boards.flatMap((p) => p.shapes.flatMap((q) => q.outer.map((v) => v.x)));
    expect(xs.some((x) => Math.abs(x - 3902.5) < 0.01)).toBe(true);
    expect(xs.some((x) => Math.abs(x - 4097.5) < 0.01)).toBe(true);
    expect(exactCutRows(f.model, s).length).toBeGreaterThan(0);
  });
});

describe('navrh-rovny-podhled 5 / kaslík v půdorysu', () => {
  it('dvě čárkované hrany po celé délce, žádný přeškrtnutý obdélník', () => {
    const { f, beams } = scene();
    const id = make(f, { beamIds: beams });
    const view = Object.values(f.model.views).find((v) => v.storeyId === f.storeyId && !v.kind);
    if (!view) throw new Error('chybí půdorys');
    const lines = drawView(f.model, view.id).primitives.filter((p) => p.source.elementId === id);
    expect(lines.map((p) => p.kind)).toEqual(['line', 'line']);
    const [thin] = drawView(f.model, view.id).primitives.filter((p) => p.source.elementId === beams[0]);
    for (const p of lines) {
      if (p.kind !== 'line' || thin?.kind !== 'line') throw new Error('kaslík i trám mají být čáry');
      expect(p.stroke.lineType).not.toBe('solid');
      expect(p.stroke.pen).toBeLessThanOrEqual(thin.stroke.pen);
    }
  });
});

// AI scénář: přesun a kopie s pomocnou čarou pro všechny prvky (zadání K1 2026-11-29) – stejný výsledek
// jako myší v půdorysu i v okně řezu, jen JSON voláními (úchyty výběru, vektor v řezu, přesun, kopie, pole).
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

type P3 = { x: number; y: number; z: number };
interface BeamRow {
  id: string;
  start: P3;
  end: P3;
}
interface WallRow {
  id: string;
}

describe('AI scénář: přesun a kopie výběru (pravidla-interakce: přesun a kopie s pomocnou čarou)', () => {
  it('pravidla-interakce / přesun a kopie: příčka – úchyt jako základní bod, kopie k obvodu, vícenásobná kopie', () => {
    const c = start();
    const [part] = c.ai.call<string[]>('wall.create', {
      storeyId: c.storeyId,
      typeId: c.typeId,
      path: { kind: 'line', start: { x: 3000, y: 0 }, end: { x: 3000, y: 4000 } },
    });
    const grips = c.ai.call<{ id: string; point: P3 }[]>('selection.grips', { wallIds: [part] });
    const base = must(grips[0]).point;
    expect(base).toEqual({ x: 3000, y: 0, z: 0 });
    const vector = { x: 0 - base.x, y: 0, z: 0 };
    c.ai.call('selection.copy', { wallIds: [part], vector });
    expect(c.ai.call<WallRow[]>('wall.list')).toHaveLength(2);
    c.ai.call('selection.copy', {
      wallIds: [part],
      vectors: [1, 2, 3].map((i) => ({ x: 600 * i, y: 0 })),
    });
    expect(c.ai.call<WallRow[]>('wall.list')).toHaveLength(5);
    // Nulový vektor se odmítne s vysvětlením (nic se nezmění).
    const bad = c.ai.raw('selection.move', { wallIds: [part], vector: { x: 0, y: 0 } });
    expect(bad.ok).toBe(false);
    expect(bad.error?.message).toContain('nulový');
  });

  it('pravidla-interakce / přesun a kopie 3: kopie v řezu leží v rovině řezu (kolmo k řezu nic)', () => {
    const c = start();
    // Šikmý řez pod 30°: vektor z výkresu řezu musí mít nulovou složku kolmo k řezu.
    const [sectionId] = c.ai.call<string[]>('section.create', {
      start: { x: 0, y: 0 },
      end: { x: 8660.3, y: 5000 },
    });
    const v = c.ai.call<P3>('section.moveVector', {
      sectionId,
      from: { u: 1000, z: 0 },
      to: { u: 3000, z: 500 },
    });
    const n = { x: -0.5, y: 0.8660254 };
    expect(Math.abs(v.x * n.x + v.y * n.y)).toBeLessThan(0.2);
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(2000, 0);
    expect(v.z).toBe(500);
    const [b] = c.ai.call<string[]>('beam.create', {
      storeyId: c.storeyId,
      start: { x: 0, y: 0, z: 2000 },
      end: { x: 0, y: 3000, z: 2000 },
    });
    const [copy] = c.ai.call<string[]>('selection.copy', { beamIds: [b], vector: v });
    const row = must(c.ai.call<BeamRow[]>('beam.list').find((x) => x.id === copy));
    expect(row.start.z).toBe(2500);
  });

  it('pravidla-interakce / přesun a kopie 5: pole trámů 6 × 4200 podél pomocné čáry', () => {
    const c = start();
    const [b] = c.ai.call<string[]>('beam.create', {
      storeyId: c.storeyId,
      start: { x: 0, y: 0, z: 0 },
      end: { x: 0, y: 3000, z: 0 },
    });
    const made = c.ai.call<string[]>('selection.copyArray', {
      beamIds: [b],
      vector: { x: 4200, y: 0 },
      count: 6,
    });
    expect(made).toHaveLength(6);
    const xs = c.ai.call<BeamRow[]>('beam.list').map((r) => r.start.x);
    expect(Math.max(...xs)).toBe(25200);
  });
});

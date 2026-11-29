// AI scénář Prodloužit a Oříznout (pravidla-interakce: Prodloužit a oříznout [R, 2026-11-29]): jen JSON
// voláními nástrojů – stejný výsledek jako nástroje Prodloužit (Shift+E) a Oříznout (Shift+T) v půdorysu.
import { describe, expect, it } from 'vitest';
import { must, row, start, type WallRow } from './scenario-helpers.ts';

interface Target {
  end: string;
  targetId: string;
  point: { x: number; y: number };
  distance: number;
}

const link = (own: string, otherWallId: string) =>
  expect.objectContaining({ own, otherWallId, other: 'ATPATH' });

function setup() {
  const c = start();
  const wall = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    must(
      c.ai.call<string[]>('wall.create', {
        storeyId: c.storeyId,
        typeId: c.typeId,
        path: { kind: 'line', start: a, end: b },
        autoConnect: true,
      })[0],
    );
  const walls = () => c.ai.call<WallRow[]>('wall.list');
  return { ...c, wall, walls };
}

describe('AI scénář: Prodloužit a Oříznout', () => {
  it('prodloužit příčku k obvodové stěně: dotaz ukáže cíl, příkaz prodlouží a napojí v T', () => {
    const c = setup();
    const outer = c.wall({ x: 6000, y: -1000 }, { x: 6000, y: 5000 });
    const partition = c.wall({ x: 0, y: 2000 }, { x: 4000, y: 2000 });
    const t = c.ai.call<Target>('element.extendTarget', {
      elementId: partition,
      point: { x: 3900, y: 2000 },
    });
    expect(t).toEqual({ end: 'end', targetId: outer, point: { x: 5700, y: 2000 }, distance: 1700 });
    c.ai.call('element.extend', { elementId: partition, end: 'end' });
    const r = row(c.walls(), partition);
    expect(r.length).toBe(5700);
    expect(r.connections).toEqual([link('ATEND', outer)]);
  });

  it('vyříznout úsek mezi dvěma stěnami a oříznout přesah za stěnou', () => {
    const c = setup();
    const left = c.wall({ x: 2000, y: -2000 }, { x: 2000, y: 2000 });
    const right = c.wall({ x: 4000, y: -2000 }, { x: 4000, y: 2000 });
    const last = c.wall({ x: 6000, y: -2000 }, { x: 6000, y: 2000 });
    const a = c.wall({ x: 0, y: 0 }, { x: 7000, y: 0 });
    const plan = c.ai.call<{ mode: string }>('element.trimTarget', {
      elementId: a,
      point: { x: 3000, y: 0 },
    });
    expect(plan.mode).toBe('middle');
    const b = must(c.ai.call<string[]>('element.trim', { elementId: a, point: { x: 3000, y: 0 } })[0]);
    let rows = c.walls();
    expect(row(rows, a).length).toBe(1700);
    expect(row(rows, a).connections).toEqual([link('ATEND', left)]);
    expect(row(rows, b).length).toBe(3000);
    expect(row(rows, b).connections).toEqual(
      expect.arrayContaining([link('ATSTART', right), link('ATPATH', last)]),
    );
    c.ai.call('element.trim', { elementId: b, point: { x: 6500, y: 0 } });
    rows = c.walls();
    expect(row(rows, b).length).toBe(1700);
    expect(row(rows, b).connections).toEqual(expect.arrayContaining([link('ATEND', last)]));
  });
});

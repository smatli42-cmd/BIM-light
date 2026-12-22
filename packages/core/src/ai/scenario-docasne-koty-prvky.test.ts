// AI scénář: přesná poloha krokve, sloupku a schodiště přes dočasné kóty (pokyn uživatele 2026-12-22) jen JSON voláními.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

interface Dims {
  dims: { side: string; value: number; other: { kind: string; id: string } }[];
  effects: string[];
}

describe('AI scénář: dočasné kóty trámu, sloupku a schodiště', () => {
  it('AI zjistí odstupy a posune krokev, sloupek i schodiště; stejný výsledek jako klik na číslo', () => {
    const c = start();
    const walls = room(c);
    const run = (name: string, p: object) =>
      must(c.ai.call<string[]>(name, { storeyId: c.storeyId, ...p })[0]);
    const rafter = (x: number) =>
      run('beam.create', { role: 'rafter', start: { x, y: 0, z: 2600 }, end: { x, y: 2000, z: 4600 } });
    const [a, b] = [rafter(1000), rafter(2100)];
    const post = run('beam.post', { point: { x: 1500, y: 3000 }, height: 2500 });
    const stair = run('stair.createPreset', {
      shape: 'spiral',
      origin: { x: 4000, y: 1500 },
      direction: 90,
      railings: 'none',
    });
    const get = (elementId: string) => c.ai.call<Dims>('element.tempDimensions', { elementId });
    const side = (id: string, s: string) => must(get(id).dims.find((d) => d.side === s));
    const set = (elementId: string, s: string, value: number) =>
      c.ai.call('element.setDistance', { elementId, side: s, value });
    expect(side(b, 'left')).toMatchObject({ value: 1100, other: { kind: 'beam', id: a } });
    set(b, 'left', 900);
    expect(side(b, 'left').value).toBe(900);
    set(post, 'left', 1200);
    expect(side(post, 'left')).toMatchObject({ value: 1200, other: { kind: 'wall', id: walls[0] } });
    const right = must(get(stair).dims.find((d) => d.other.id === walls[2]));
    set(stair, right.side, 0);
    expect(get(stair).dims.some((d) => d.side === right.side)).toBe(false);
    expect(get(stair).effects).toEqual([]);
    expect(c.ai.raw('element.setDistance', { elementId: b, side: 'left', value: 0 }).ok).toBe(false);
    expect(c.ai.raw('element.tempDimensions', { elementId: walls[0] }).ok).toBe(false);
  });
});

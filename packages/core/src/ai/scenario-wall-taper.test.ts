// AI scénář lichoběžníkové stěny (STAV-steny-tvar): jen JSON voláními nástrojů – stejný výsledek jako
// nástroj Stěna s volbou Lichoběžníková, info box tlouštěk a úchyty tloušťky na koncích.
import { describe, expect, it } from 'vitest';
import { must, row, start, type WallRow } from './scenario-helpers.ts';

interface TaperRow extends WallRow {
  taper?: { start: number; end: number };
}
interface WallGet {
  layers: { area: number }[];
}

describe('AI scénář: lichoběžníková stěna', () => {
  it('klín 450 → 300 v rohu s oknem: dotaz vrací tloušťky, plocha je lichoběžník, roh se napojí', () => {
    const c = start();
    const wedge = must(
      c.ai.call<string[]>('wall.create', {
        storeyId: c.storeyId,
        typeId: c.typeId,
        path: { kind: 'line', start: { x: 0, y: 0 }, end: { x: 5000, y: 0 } },
        thicknessStart: 450,
        thicknessEnd: 300,
      })[0],
    );
    const side = must(
      c.ai.call<string[]>('wall.create', {
        storeyId: c.storeyId,
        typeId: c.typeId,
        path: { kind: 'line', start: { x: 0, y: 3000 }, end: { x: 0, y: 0 } },
        autoConnect: true,
      })[0],
    );
    const walls = () => c.ai.call<TaperRow[]>('wall.list');
    expect((row(walls(), wedge) as TaperRow).taper).toEqual({ start: 450, end: 300 });
    expect(row(walls(), side).connections[0]?.otherWallId).toBe(wedge);
    c.ai.call('opening.create', { wallId: wedge, offset: 2000, width: 1000 });
    const area = c.ai.call<WallGet>('wall.get', { wallId: wedge }).layers[0]?.area ?? 0;
    // Lichoběžník bez otvoru (1 500 000 mm²), roh si dělí s boční stěnou (nejvýš 300 × 450).
    expect(area).toBeLessThan(5000 * 375 - 1000 * 375);
    expect(area).toBeGreaterThan(5000 * 375 - 1000 * 375 - 300 * 450);
    // Změna tlouštěk a zrušení lichoběžníku.
    c.ai.call('wall.setTaper', { wallId: wedge, thicknessStart: 300, thicknessEnd: 500 });
    expect((row(walls(), wedge) as TaperRow).taper).toEqual({ start: 300, end: 500 });
    c.ai.call('wall.removeTaper', { wallIds: [wedge] });
    expect((row(walls(), wedge) as TaperRow).taper).toBeUndefined();
    expect(row(walls(), wedge).thickness).toBe(300);
  });
});

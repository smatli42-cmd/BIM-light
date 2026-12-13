// Umístění výřezu od hran (STAV-nabytek E4e, připomínka uživatele 2026-12-13 / 2): odstupy od přední a boční
// hrany desky a od osy skříňky, zadání odstupu, posun o rozměr, přichycení při tažení.
import { describe, expect, it } from 'vitest';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { cutoutGaps } from './place.ts';
import { cutoutSnap } from './snap.ts';

const N = 'STAV-nabytek E4e připomínka 2026-12-13 / 2';
const BASE = { width: 600, height: 870, depth: 560, plinth: 100 };

/** Dvě skříňky 0–1200 (čelo y = 0, záda y = 560), deska s přesahem vpředu 20 (y −20..560). */
function kitchen(angle = 0): { f: Fixture; wt: string; v: string } {
  const f = fixture();
  const cabs = [0, 600].map(
    (x) => f.run('cabinet.create', { storeyId: f.storeyId, point: { x, y: 0 }, angle, ...BASE })[0]!,
  );
  const wt = f.run('worktop.create', { cabinetIds: cabs })[0]!;
  const [v] = f.run('cutout.add', { worktopId: wt, x: 300, y: 300, width: 400, depth: 300 });
  return { f, wt, v: v! };
}
const gaps = (f: Fixture, wt: string, v: string) =>
  Object.fromEntries(
    cutoutGaps(
      f.model,
      { worktopId: wt },
      f.model.worktops[wt]!.cutouts!.find((c) => c.id === v)!,
    ).map((g) => [g.side, g.value]),
  );

describe(`${N}: odstupy výřezu`, () => {
  it(`${N}: odstup od přední, zadní, levé a pravé hrany desky a od osy skříňky`, () => {
    const { f, wt, v } = kitchen();
    // Výřez x 100..500, y 150..450; deska x 0..1200, y −20..560.
    expect(gaps(f, wt, v)).toEqual({ front: 170, back: 110, left: 100, right: 700, axis: 0 });
  });

  it(`${N}: cutout.place – 80 od přední a 150 od levé hrany; osa 50 vpravo od osy skříňky`, () => {
    const { f, wt, v } = kitchen();
    f.run('cutout.place', { worktopId: wt, cutoutId: v, front: 80, left: 150 });
    expect(gaps(f, wt, v)).toMatchObject({ front: 80, left: 150 });
    f.run('cutout.place', { worktopId: wt, cutoutId: v, axis: 50, back: 60 });
    expect(gaps(f, wt, v)).toMatchObject({ axis: 50, back: 60 });
    const r = f.editor.execute('cutout.place', { worktopId: wt, cutoutId: v, left: 10, right: 10 });
    expect(r.ok).toBe(false);
  });

  it(`${N}: natočená linka – „od přední hrany“ platí v soustavě skříňky, ne v osách půdorysu`, () => {
    const { f, wt, v } = kitchen(90);
    const before = gaps(f, wt, v);
    f.run('cutout.place', { worktopId: wt, cutoutId: v, front: before.front! + 30 });
    expect(gaps(f, wt, v).front).toBeCloseTo(before.front! + 30, 1);
    expect(gaps(f, wt, v).left).toBeCloseTo(before.left!, 1);
  });

  it(`${N}: cutout.move – posun o rozměr doprava a dozadu; výřez předmětu příkaz odmítne`, () => {
    const { f, wt, v } = kitchen();
    f.run('cutout.move', { worktopId: wt, cutoutId: v, right: 25, back: -10 });
    expect(gaps(f, wt, v)).toMatchObject({ left: 125, front: 160 });
    f.run('item.place', { template: 'sink', storeyId: f.storeyId, point: { x: 900, y: 540 } });
    const own = f.model.worktops[wt]!.cutouts!.find((c) => c.source)!;
    expect(f.editor.execute('cutout.move', { worktopId: wt, cutoutId: own.id, right: 10 }).ok).toBe(false);
  });

  it(`${N}: dílec – odstupy v rovině dílce (výřez pro sifon v zádech)`, () => {
    const f = fixture();
    const [c] = f.run('cabinet.create', { storeyId: f.storeyId, point: { x: 0, y: 0 }, ...BASE });
    f.run('cabinet.fromTemplate', { cabinetId: c, template: 'kitchen-sink' });
    const back = f.model.cabinets[c!]!.boards.find((b) => b.role === 'back')!;
    const host = { cabinetId: c!, boardId: back.id };
    const cut = back.cutouts![0]!;
    f.run('cutout.place', { ...host, cutoutId: cut.id, left: 50 });
    const now = f.model.cabinets[c!]!.boards.find((b) => b.id === back.id)!.cutouts![0]!;
    expect(Object.fromEntries(cutoutGaps(f.model, host, now).map((g) => [g.side, g.value])).left).toBe(50);
  });
});

describe(`${N}: přichycení při tažení`, () => {
  it(`${N}: hrana výřezu se přichytí k hraně desky, osa k ose skříňky a k hraně jiného výřezu`, () => {
    const { f, wt, v } = kitchen();
    const c = () => f.model.worktops[wt]!.cutouts!.find((x) => x.id === v)!;
    // Levá hrana 100 → posun −96 = 4 mm od hrany desky x 0 → přichytí na 0.
    expect(cutoutSnap(f.model, { worktopId: wt }, c(), { x: -96, y: 0 }, 8)).toMatchObject({
      delta: { x: -100, y: 0 },
      label: 'hrana desky',
    });
    // Osa výřezu 300 → posun 597 = 897, osa druhé skříňky 900.
    expect(cutoutSnap(f.model, { worktopId: wt }, c(), { x: 597, y: 0 }, 8).label).toBe('osa skříňky');
    f.run('cutout.add', { worktopId: wt, x: 900, y: 300, width: 100, depth: 100 });
    // Přední hrana 150 → posun 103 = 253, přední hrana druhého výřezu 250.
    const s = cutoutSnap(f.model, { worktopId: wt }, c(), { x: 0, y: 103 }, 5);
    expect(s.delta.y).toBeCloseTo(100, 6);
    // Osa x zároveň sedí na ose první skříňky (výřez stojí nad ní) – popisek nese obě přichycení.
    expect(s.label).toBe('osa skříňky · hrana výřezu');
  });
});

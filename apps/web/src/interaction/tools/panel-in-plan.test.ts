// Čalouněný panel nástrojem Předmět v půdorysu (docs/maketa-menu-nabytku.md 6; zadání etapy 2, body 2 a 6): náhled leží
// přesně tam, kde klik panel přidělá – na desce naležato, na boku, na stěně i v mezeře mezi skříněmi.
import { buildSample, findSample, itemOutline, sequentialIds, type Item, type Vec2 } from '@bim-light/core';
import { describe, expect, it, vi } from 'vitest';
import { itemDefaults } from '../../session/item-defaults.ts';
import { Session } from '../../session/session.ts';
import { at, attachPlan } from '../../testing/house-session.ts';

const flags = vi.hoisted(() => ({ on: true }));
vi.mock('../../flags.ts', async (load) => ({
  ...(await load<typeof import('../../flags.ts')>()),
  flag: (name: string) => name === 'nabytek-menu' && flags.on,
}));
const T = 'maketa-menu-nabytku 6';

function setup(on: boolean) {
  flags.on = on;
  const sample = findSample('calouneny-panel');
  if (!sample) throw new Error('ukázka chybí');
  const s = new Session(buildSample(sample, sequentialIds()));
  const plan = attachPlan(s);
  const px = (w: Vec2) => at(s.viewport.toScreen(w).x, s.viewport.toScreen(w).y);
  s.setTool('item');
  itemDefaults(s).template = 'cushionPanel';
  /** Obrys náhledu a kus, který klik na totéž místo vložil. */
  const put = (w: Vec2) => {
    const had = new Set(Object.keys(s.model.items));
    plan.controller.move(px(w));
    const ghost = s.tool.overlay().ghosts?.[0] ?? [];
    plan.controller.down(px(w));
    plan.controller.up(px(w));
    const made = Object.values(s.model.items).find((x) => !had.has(x.id)) as Item;
    return { ghost, made, outline: made ? itemOutline(s.model, made) : [] };
  };
  return { s, put };
}

const size = (ring: readonly Vec2[]) => {
  const range = (k: 'x' | 'y') => Math.max(...ring.map((p) => p[k])) - Math.min(...ring.map((p) => p[k]));
  return [Math.round(range('x')), Math.round(range('y'))];
};
const same = (a: readonly Vec2[], b: readonly Vec2[]) => {
  const round = (r: readonly Vec2[]) => r.map((p) => `${Math.round(p.x)};${Math.round(p.y)}`).sort();
  expect(round(a)).toEqual(round(b));
};

describe(`${T}: panel v půdorysu projektu`, () => {
  it.each([true, false])(`${T}: panel na strop skříně leží už v náhledu (přepínač %s)`, (on) => {
    const { put } = setup(on);
    const r = put({ x: 1200, y: 2830 });
    expect(r.made.mount).toMatchObject({ kind: 'face', side: 'top' });
    expect(size(r.ghost)).toEqual([400, 400]);
    same(r.ghost, r.outline);
  });

  it(`${T}: vedle boku skříně se panel přidělá na bok, u stěny na stěnu`, () => {
    const { s, put } = setup(true);
    const side = put({ x: 3310, y: 2600 });
    expect(side.made.mount).toMatchObject({ kind: 'face', side: 'right' });
    same(side.ghost, side.outline);
    const wall = put({ x: 400, y: 2840 });
    expect(wall.made.mount).toMatchObject({
      kind: 'face',
      side: 'front',
      host: { face: expect.any(String) },
    });
    same(wall.ghost, wall.outline);
    expect(s.model.items[wall.made.id]?.elevation).toBe(1000);
  });

  it(`${T}.4: v mezeře mezi skříněmi vznikne sedák se šířkou z mezery`, () => {
    const { put } = setup(true);
    const r = put({ x: 2450, y: 2750 });
    expect(r.made.mount).toMatchObject({ kind: 'between', pose: 'seat' });
    expect(r.made.params['width']).toBe(896);
    same(r.ghost, r.outline);
  });

  it(`${T}: bez přepínače zůstane u boku volně stojící panel jako dosud`, () => {
    const { put } = setup(false);
    expect(put({ x: 3310, y: 2600 }).made.mount).toBeUndefined();
  });
});

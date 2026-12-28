// Shift a modré číslo (pravidla-interakce / Výběr: Shift+klik i Ctrl+klik přidá prvek; nález na webu 2026-12-28):
// číslo dočasné kóty leželo přes sousední příčku a Shift+klik na ni nic nepřidal. Půdorys, bez přepínačů.
import { buildSample, findSample, sequentialIds, type Id, type Vec2 } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from '../session/session.ts';
import { at, attachPlan } from '../testing/house-session.ts';
import { tempDimViews } from './temp-layout.ts';
import type { TempDimView } from './temp-view.ts';

const T = 'pravidla-interakce / Výběr: Shift a modré číslo';
const base = buildSample(findSample('kresleni-pudorys')!, sequentialIds());

const inside = (t: TempDimView, c: Vec2) => {
  const r = t.textRect;
  return c.x > r.x + 1 && c.x < r.x + r.w - 1 && c.y > r.y + 1 && c.y < r.y + r.h - 1;
};

/** Čtyři příčky pod domem v přiblížení, kdy číslo první z nich leží přes druhou (jako v okně 1366). */
function scene() {
  const s = new Session(base);
  s.viewport.resize(920, 540);
  const { controller } = attachPlan(s);
  const walls = [0, 900, 3100, 6000].map(
    (x) =>
      Object.values(s.model.elements).find(
        (e) => e.category === 'wall' && e.path.start.x === x && e.path.start.y === -6500,
      )!.id,
  ) as [Id, Id, Id, Id];
  s.selection.only('wallIds', [walls[0]]);
  let spot: Vec2 | null = null;
  for (let w = 9000; w < 40000 && !spot; w += 500) {
    s.viewport.zoomToBox(-w / 2, -7000, w / 2, 5500);
    for (let y = -6400; y < -4600 && !spot; y += 50) {
      const c = s.viewport.toScreen({ x: 900, y });
      if (tempDimViews(s).some((t) => inside(t, c))) spot = c;
    }
  }
  const press = (c: Vec2, keys: { shift?: boolean; ctrl?: boolean } = {}) => {
    const p = { ...at(c.x, c.y), ...keys };
    controller.move(p);
    controller.down(p);
    controller.up(p);
  };
  return { s, walls, spot: spot!, press };
}

describe(T, () => {
  it(`${T}: Shift i Ctrl přidá příčku pod číslem, druhý klik ji zase ubere`, () => {
    for (const keys of [{ shift: true }, { ctrl: true }]) {
      const { s, walls, spot, press } = scene();
      expect(spot).not.toBeNull();
      press(spot, keys);
      expect(s.selection.walls).toEqual([walls[0], walls[1]]);
      expect(s.valueEdit ?? null).toBeNull();
      press(spot, keys);
      expect(s.selection.walls).toEqual([walls[0]]);
    }
  });

  it(`${T}: obyčejný klik na číslo dál otevře zápis míry a výběr nechá`, () => {
    const { s, walls, spot, press } = scene();
    press(spot);
    expect(s.valueEdit).toBeTruthy();
    expect(s.selection.walls).toEqual([walls[0]]);
  });

  it(`${T}: když pod číslem nic není, Shift+klik na něj zůstává jako dřív`, () => {
    const { s, walls, press } = scene();
    s.viewport.zoomToBox(-2000, -7000, 8000, -4000);
    const wall = walls[1];
    s.run('selection.delete', { wallIds: [wall, walls[2]] });
    const t = tempDimViews(s)[0]!;
    const r = t.textRect;
    press({ x: r.x + r.w / 2, y: r.y + r.h / 2 }, { shift: true });
    expect(s.valueEdit).toBeTruthy();
    expect(s.selection.walls).toEqual([walls[0]]);
  });
});

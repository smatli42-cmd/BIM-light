// Ostrůvek s LED na jeden krok a míry číslem při kreslení podhledu (náčrt uživatele 27. 12. 2026): předloha, čísla
// u kurzoru, obdélník zůstane obdélníkem, základní úroveň s vlastním obrysem má šířku a hloubku.
import {
  buildSample,
  ceilingSummary,
  findSample,
  sectionThrough,
  sequentialIds,
  solvedCeilings,
  type Vec2,
} from '@bim-light/core';
import { describe, expect, it, vi } from 'vitest';
import { setNewIsland } from '../../session/ceiling-island.ts';
import { choosePreset } from '../../session/ceiling-presets.ts';
import { setCeilingDefaults } from '../../session/ceiling-state.ts';
import { Session } from '../../session/session.ts';
import { isStacked } from '../../session/windows.ts';
import { at, attachPlan } from '../../testing/house-session.ts';
import { slabGripViews } from '../hits.ts';
import { pickLevelTile } from './select/level-add.ts';

vi.mock('../../flags.ts', async (load) => ({
  ...(await load<typeof import('../../flags.ts')>()),
  flag: (name: string) => name === 'podhledy-strop',
}));

const P = 'náčrt ostrůvku 27. 12. 2026';
const K = 'standard-rucni-kresleni 2.4 / podhled';
const SKETCH = { width: 2000, depth: 2000, body: 100, gap: 100, inset: 100, radius: 0 };

function setup() {
  const s = new Session(buildSample(findSample('podhledy')!, sequentialIds()));
  s.viewport.resize(900, 700);
  const plan = attachPlan(s);
  s.viewport.zoomToBox(-3000, -400, 7600, 5400, 20);
  const px = (w: Vec2) => at(s.viewport.toScreen(w).x, s.viewport.toScreen(w).y);
  const go = (step: 'move' | 'down' | 'up', x: number, y: number) => plan.controller[step](px({ x, y }));
  const click = (x: number, y: number) => (['move', 'down', 'up'] as const).forEach((k) => go(k, x, y));
  const key = (k: string) => plan.controller.key({ key: k, shift: false, ctrl: false, alt: false });
  const type = (t: string) => [...t].forEach(key);
  const list = () => solvedCeilings(s.model);
  const sum = (i = 0) => ceilingSummary(s.model, list()[i]!);
  const fields = () => s.tool.tracker?.()?.map((f) => [f.label, f.value.replace('▏', '')]);
  s.setTool('ceiling');
  return { s, go, click, key, type, list, sum, fields };
}
const boxes = (t: ReturnType<typeof setup>) => t.sum().levels.map((l) => l.box && [l.box.width, l.box.depth]);

describe(P, () => {
  it(`${P}: předloha a klik do místnosti = ostrůvek přesně z náčrtu, řez jím vede, jedno Zpět ho odebere`, () => {
    const t = setup();
    const before = t.s.model;
    choosePreset(t.s, { key: 'ledIsland' });
    t.click(4000, 2500);
    const [c] = t.list();
    expect(t.sum().levels[0]?.island).toEqual(SKETCH);
    expect(t.s.selection.level).toEqual({ ceilingId: c?.ceiling.id, levelId: 'base' });
    expect([isStacked(t.s), !!sectionThrough(t.s.model, c!)]).toEqual([true, true]);
    t.s.undo();
    expect(t.s.model).toBe(before);
  });

  it(`${P}: pod podhledem místnosti se otevře jako úroveň a řez vede jím, i když podhled už řez má`, () => {
    const t = setup();
    t.click(5000, 1500);
    const [first] = Object.values(t.s.model.sections);
    t.s.setTool('ceiling');
    choosePreset(t.s, { key: 'ledIsland' });
    t.click(1300, 1300);
    expect(t.list()).toHaveLength(1);
    const level = t.sum().levels.find((l) => l.island);
    expect(level?.island).toEqual(SKETCH);
    expect(t.s.selection.level?.levelId).toBe(level?.id);
    expect(sectionThrough(t.s.model, t.list()[0]!, level?.id)?.id).not.toBe(first?.id);
  });

  it(`${P}: šířka a hloubka jdou napsat i u kurzoru, Enter ostrůvek položí; mimo místnost nic`, () => {
    const t = setup();
    choosePreset(t.s, { key: 'ledIsland' });
    t.go('move', 4000, 2500);
    t.type('1800');
    t.key('Tab');
    t.type('1200');
    expect(t.fields()).toEqual([
      ['Šířka', '1800'],
      ['Hloubka', '1200'],
    ]);
    t.key('Enter');
    expect(t.sum().levels[0]?.island).toMatchObject({ width: 1800, depth: 1200, body: 100 });
    const u = setup();
    choosePreset(u.s, { key: 'ledIsland' });
    u.click(7550, 5350);
    expect([u.list().length, u.s.toasts.at(-1)?.text]).toEqual([0, expect.stringContaining('není místnost')]);
  });

  it(`kontrola rozdílu 27. 12. 2026 / ostrůvek: ukazuje se i položí odsunutý od stěny, i s Alt`, () => {
    const t = setup();
    choosePreset(t.s, { key: 'ledIsland' });
    t.go('move', 700, 2500);
    const ghost = t.s.tool.overlay?.().ghosts?.[0] ?? [];
    expect(Math.min(...ghost.map((p) => p.x))).toBeGreaterThanOrEqual(-0.5);
    t.click(700, 2500);
    const o = t.list()[0]!.ceiling.outline;
    expect(o.kind === 'own' && Math.min(...o.points.map((p) => p.x))).toBeGreaterThanOrEqual(-0.5);
  });

  it(`${P}: míra mimo meze se do předlohy nezapíše a program řekne meze`, () => {
    const { s } = setup();
    expect(setNewIsland(s, { gap: 5 })).toBe(false);
    expect(s.toasts.at(-1)?.text).toContain('od 20 do 1000 mm');
    expect(setNewIsland(s, { gap: 150, radius: 300 })).toBe(true);
  });
});

describe(K, () => {
  it(`${K}: vlastní obrys po prvním rohu bere šířku, Tab hloubku a Enter ho dokončí`, () => {
    const t = setup();
    setCeilingDefaults(t.s, { place: 'own', shape: 'rect' });
    t.click(1000, 1000);
    t.go('move', 2500, 2100);
    t.type('2000');
    t.key('Tab');
    t.type('1700');
    expect(t.fields()).toEqual([
      ['Šířka', '2000'],
      ['Hloubka', '1700'],
    ]);
    t.key('Enter');
    expect(boxes(t)).toEqual([[2000, 1700]]);
  });

  it(`${K}: natočený obdélník bere délku a pak šířku`, () => {
    const t = setup();
    setCeilingDefaults(t.s, { place: 'own', shape: 'rotated' });
    t.click(1000, 1000);
    t.go('move', 2500, 1000);
    t.type('2400');
    t.key('Enter');
    t.go('move', 2500, 1800);
    t.type('900');
    t.key('Enter');
    expect(boxes(t)[0]?.map((v) => Math.round(v))).toEqual([2400, 900]);
  });

  it.each(['drop', 'island', 'raise'] as const)(`${K}: úroveň %s má před kliknutím psaný rozměr`, (tile) => {
    const t = setup();
    t.click(5000, 1500);
    pickLevelTile(t.s, t.list()[0]!.ceiling.id, tile);
    t.go('move', 4000, 2500);
    t.type('1500');
    t.key('Tab');
    t.type('1100');
    t.click(4000, 2500);
    expect(boxes(t)[1]?.map((v) => Math.round(v))).toEqual([1500, 1100]);
  });

  it(`pravidla-interakce / podhled: tah za roh obdélníkového obrysu nechá obdélník`, () => {
    const t = setup();
    setCeilingDefaults(t.s, { place: 'own', shape: 'rect' });
    t.click(1000, 1000);
    t.click(2725, 2725);
    const grip = slabGripViews(t.s).find((g) => {
      const w = t.s.viewport.toWorld(g.at);
      return Math.hypot(w.x - 2725, w.y - 2725) < 60;
    });
    expect(grip).toBeDefined();
    const from = t.s.viewport.toWorld(grip!.at);
    t.go('move', from.x, from.y);
    t.go('down', from.x, from.y);
    for (const k of [0.5, 1]) t.go('move', from.x + 400 * k, from.y + 250 * k);
    t.go('up', from.x + 400, from.y + 250);
    const o = t.list()[0]!.ceiling.outline;
    const pts = o.kind === 'own' ? o.points : [];
    expect(pts).toHaveLength(4);
    expect([new Set(pts.map((p) => p.x)).size, new Set(pts.map((p) => p.y)).size]).toEqual([2, 2]);
    expect(boxes(t)[0]?.[0]).toBeGreaterThan(1900);
  });
});

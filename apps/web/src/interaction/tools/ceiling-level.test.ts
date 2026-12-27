// Úrovně podhledu myší (návrh podhledů P3, maketa): dlaždice a klik nebo tah v půdorysu, tah otevřené úrovně
// s přichycením jedním krokem Zpět, rohy, šipky, Delete a Esc.
import { buildSample, findSample, sequentialIds, solvedCeilings, type Vec2 } from '@bim-light/core';
import { describe, expect, it, vi } from 'vitest';
import { openLevel, openLevelPage } from '../../session/ceiling-level.ts';
import { showCeiling } from '../../session/ceiling-state.ts';
import { Session } from '../../session/session.ts';
import { at, attachPlan } from '../../testing/house-session.ts';
import { handleKey } from '../keyboard.ts';
import { addingLevel, pickLevelTile, type LevelTile } from './select/level-add.ts';

// Úrovně jsou za přepínačem `podhledy`, tady je zapnutý; bez něj to hlídá e2e podhledy.spec.ts.
vi.mock('../../flags.ts', async (load) => ({
  ...(await load<typeof import('../../flags.ts')>()),
  flag: () => true,
}));

const P = 'navrh-podhledy P3';

function setup(sample = 'podhledy-urovne') {
  const s = new Session(buildSample(findSample(sample)!, sequentialIds()));
  const plan = attachPlan(s);
  const px = (w: Vec2, o: object = {}) => ({
    ...at(s.viewport.toScreen(w).x, s.viewport.toScreen(w).y),
    ...o,
  });
  const click = (w: Vec2) => {
    plan.controller.move(px(w));
    plan.controller.down(px(w));
    plan.controller.up(px(w));
  };
  const drag = (a: Vec2, b: Vec2, o: object = {}) => {
    plan.controller.move(px(a, o));
    plan.controller.down(px(a, o));
    for (const t of [0.5, 1])
      plan.controller.move(px({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, o));
    plan.controller.up(px(b, o));
  };
  const key = (k: string) => handleKey(s, { key: k, shift: false, ctrl: false, alt: false });
  const one = () => solvedCeilings(s.model)[0]!.ceiling;
  const level = (name: string) => one().levels?.find((l) => l.name === name);
  const box = (name: string) => {
    const shape = level(name)?.shape;
    const pts = shape?.kind === 'own' ? shape.points : [];
    const [xs, ys] = [pts.map((p) => p.x), pts.map((p) => p.y)];
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map(Math.round);
  };
  showCeiling(s, one().id);
  const tile = (t: LevelTile) => pickLevelTile(s, one().id, t);
  const page = () => openLevelPage(s)?.levelId ?? null;
  return { s, click, drag, key, one, level, box, tile, page };
}

describe(`${P}: úrovně v půdorysu`, () => {
  it(`${P}: klik do plochy vybraného podhledu otevře úroveň, i když pod ní stojí stůl`, () => {
    const t = setup();
    t.click({ x: 1900, y: 2300 });
    expect(t.page()).toBe(t.level('Nad stolem')?.id);
    t.click({ x: 6950, y: 2000 });
    expect(t.page()).toBe(t.level('Pás po obvodu')?.id);
    t.click({ x: 5000, y: 2000 });
    expect(t.page()).toBe('base');
    t.key('Escape');
    expect([t.page(), t.s.selection.of('ceilingIds').length]).toEqual([null, 1]);
    t.key('Escape');
    expect(t.s.selection.empty).toBe(true);
  });

  it(`${P}: po zrušení výběru se úroveň zavře, nově vybraný podhled ukáže celý panel`, () => {
    const t = setup();
    const { id } = t.one();
    t.click({ x: 1900, y: 2300 });
    t.s.selection.clear();
    showCeiling(t.s, id);
    expect(t.page()).toBe(null);
  });

  it(`${P}: nad plochou podhledu se nezvýrazní deska pod ním`, () => {
    const t = setup();
    t.click({ x: 5000, y: 2000 });
    expect(t.s.tool.overlay().hover ?? []).toEqual([]);
    expect(t.s.tool.hint()).toContain('Klikněte do plochy podhledu');
  });

  it(`${P}: tah otevřené úrovně ji posune, přichytí ke stěně a je jeden krok Zpět`, () => {
    const t = setup();
    t.click({ x: 1900, y: 2300 });
    const before = t.s.model;
    // Levá strana 60 mm od stěny: přichytí se na 0; výška se drží osy stolu.
    t.drag({ x: 1900, y: 2300 }, { x: 960, y: 2300 });
    expect(t.box('Nad stolem')).toEqual([0, 1850, 1800, 2750]);
    t.s.undo();
    expect(t.s.model).toBe(before);
    // Alt přichycení vypne.
    t.drag({ x: 1900, y: 2300 }, { x: 960, y: 2300 }, { alt: true });
    expect(Math.abs((t.box('Nad stolem')[0] ?? 0) - 60)).toBeLessThan(5);
  });

  it(`${P}: tah myší dá totéž co příkaz ceiling.moveLevel`, () => {
    const t = setup();
    t.click({ x: 1900, y: 2300 });
    t.drag({ x: 1900, y: 2300 }, { x: 3900, y: 3000 });
    const [x0 = 0, y0 = 0] = t.box('Nad stolem');
    const mouse = t.one().levels;
    t.s.undo();
    const [ceilingId, levelId] = [t.one().id, t.level('Nad stolem')?.id];
    t.s.run('ceiling.moveLevel', { ceilingId, levelId, vector: { x: x0 - 1000, y: y0 - 1850 } });
    expect(t.one().levels).toEqual(mouse);
  });

  it(`${P}: roh obdélníkové úrovně mění její rozměr`, () => {
    const t = setup();
    t.click({ x: 1900, y: 2300 });
    t.drag({ x: 2800, y: 2750 }, { x: 4300, y: 3150 }, { alt: true });
    const [x0, y0, x1, y1] = t.box('Nad stolem');
    expect([x0, y0]).toEqual([1000, 1850]);
    expect(Math.abs((x1 ?? 0) - 4300)).toBeLessThan(10);
    expect(Math.abs((y1 ?? 0) - 3150)).toBeLessThan(10);
  });

  it(`${P}: šipky posunou otevřenou úroveň, Delete smaže jen ji`, () => {
    const t = setup();
    openLevel(t.s, t.one().id, t.level('Nad stolem')!.id);
    t.key('ArrowRight');
    expect(t.box('Nad stolem')[0]).toBe(1010);
    t.key('Delete');
    expect([t.level('Nad stolem'), t.one().levels?.length, t.page()]).toEqual([undefined, 2, null]);
    t.s.undo();
    expect(t.level('Nad stolem')).toBeTruthy();
  });

  it(`${P}: dlaždice Ostrůvek – klik položí 1 800 × 900, tah vlastní rozměr, Esc zruší`, () => {
    const t = setup();
    t.tile('island');
    expect(addingLevel(t.s)).toBe('island');
    expect(t.s.tool.hint()).toContain('Kliknutím položíte');
    t.click({ x: 5000, y: 1500 });
    const [x0 = 0, y0 = 0, x1 = 0, y1 = 0] = t.box('Ostrůvek');
    expect([x1 - x0, y1 - y0, addingLevel(t.s)]).toEqual([1800, 900, null]);
    expect(t.page()).toBe(t.level('Ostrůvek')?.id);

    t.tile('drop');
    t.drag({ x: 7130, y: 4940 }, { x: 5490, y: 3990 });
    const [a = 0, b = 0, c, d] = t.box('Sníženina');
    expect([c, d]).toEqual([7200, 5000]);
    expect([Math.abs(a - 5500) <= 50, Math.abs(b - 4000) <= 50]).toEqual([true, true]);

    t.tile('raise');
    t.key('Escape');
    expect([addingLevel(t.s), t.one().levels?.length, t.page()]).toEqual([null, 5, t.level('Sníženina')?.id]);
  });

  it(`${P}: druhý klik na dlaždici umístění vypne`, () => {
    const t = setup();
    t.tile('island');
    t.tile('island');
    expect(addingLevel(t.s)).toBe(null);
  });

  it(`${P}: pás vznikne hned, druhý jen ukáže ten první`, () => {
    const t = setup('podhledy-rovne');
    t.tile('band');
    expect(t.one().levels).toHaveLength(1);
    const id = t.page();
    t.key('Escape');
    t.tile('band');
    expect([t.one().levels?.length, t.page()]).toEqual([1, id]);
    expect(t.s.toasts.at(-1)?.text).toContain('Pás po obvodu už tu je');
  });

  it(`${P}: vlastní obrys se kreslí po bodech a Enter ho uzavře`, () => {
    const t = setup('podhledy-rovne');
    t.tile('outline');
    for (const q of [
      { x: 2000, y: 1000 },
      { x: 4000, y: 1000 },
      { x: 4000, y: 3000 },
    ])
      t.click(q);
    t.key('Enter');
    const shape = t.level('Vlastní obrys')?.shape;
    expect(shape?.kind === 'own' && shape.points.length).toBe(3);
    expect(addingLevel(t.s)).toBe(null);
  });

  it(`${P}: vodorovný tah podhledu, který drží místnost, program ohlásí`, () => {
    const t = setup();
    const before = t.s.model;
    t.s.run('selection.move', { ceilingIds: [t.one().id], vector: { x: 300, y: 0, z: 0 } });
    expect(t.s.model).toBe(before);
    expect(t.s.toasts.at(-1)?.text).toContain('Podhled drží obrys místnosti');
  });
});

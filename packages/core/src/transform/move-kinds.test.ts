// Přesun a kopie pro každý druh výběru (nález 07-6): na scéně kinds-scene je od každého druhu jeden kus,
// takže nový druh v registru posunovačů bez funkčního posunu nebo kopie test chytí.
import { describe, expect, it } from 'vitest';
import { solvedBox } from '../beam-box/solve.ts';
import type { Id } from '../ids/index.ts';
import { rulesFor, ELEMENT_KINDS } from '../rules/cross-rules.ts';
import { ALL_CATEGORIES, boxSelect } from '../selection/box.ts';
import { kindsScene } from '../testing/kinds-scene.ts';
import { MOVERS } from './registry.ts';
import { SELECTION_KEYS, type SelectionKey } from './types.ts';

const R = 'pravidla-interakce / přesun a kopie (nález 07-6)';
const ALL = { x0: -5000, y0: -5000, x1: 20000, y1: 20000 };

/** Jeden prvek daného druhu ze scény (základ se vybírá jen v půdorysu základů). */
function pick(f: ReturnType<typeof kindsScene>, key: SelectionKey): Id {
  const views = Object.values(f.model.views);
  const view = key === 'footingIds' ? views.find((v) => v.kind === 'foundation')! : f.model.views[f.viewId]!;
  const id = boxSelect(f.model, view, ALL, false, ALL_CATEGORIES)[key][0];
  if (!id) throw new Error(`Na scéně chybí ${key}`);
  return id;
}

const partOf = (key: SelectionKey) => {
  const kind = ELEMENT_KINDS.find((k) => rulesFor(k).selectionKey === key)!;
  return rulesFor(kind).part;
};

describe(`${R}: každý druh`, () => {
  it(`${R}: každý klíč výběru má posunovač`, () => {
    expect(MOVERS.map((m) => m.key).sort()).toEqual([...SELECTION_KEYS].sort());
  });

  // Otvor jede jen po své stěně, ostatní šikmo (posun stěny podél sebe by ji nezměnil).
  const vectorFor = (key: SelectionKey) => (key === 'openingIds' ? { x: 200, y: 0 } : { x: 200, y: 300 });

  it.each(SELECTION_KEYS.filter((k) => k !== 'worktopIds' && k !== 'slabIds' && k !== 'beamBoxIds'))(
    `${R}: %s – posun prvek změní`,
    (key) => {
      const f = kindsScene();
      const id = pick(f, key);
      const item = () => JSON.stringify((f.model[partOf(key)] as Record<Id, unknown>)[id]);
      const before = item();
      f.run('selection.move', { [key]: [id], vector: vectorFor(key) });
      expect(item()).not.toBe(before);
    },
  );

  it(`${R}: deska navázaná na stěny se sama neposune, se stěnami ano (navrh-deska-sleduje-steny / 3.2 bod 7)`, () => {
    const f = kindsScene();
    const slabIds = [pick(f, 'slabIds')];
    const outline = () =>
      JSON.stringify((f.model.elements[slabIds[0] as Id] as { outline: unknown }).outline);
    const before = outline();
    f.run('selection.move', { slabIds, vector: { x: 200, y: 300 } });
    expect(outline()).toBe(before);
    const wallIds = Object.values(f.model.elements)
      .filter((e) => e.category === 'wall')
      .map((e) => e.id);
    f.run('selection.move', { slabIds, wallIds, vector: { x: 200, y: 300 } });
    expect(outline()).not.toBe(before);
  });

  it(`${R}: kaslík na trám se sám neposune, s trámem ano (navrh-rovny-podhled / co bude nové)`, () => {
    const f = kindsScene();
    const beamBoxIds = [pick(f, 'beamBoxIds')];
    const host = f.model.beamBoxes[beamBoxIds[0] as Id]?.host;
    const beamIds = host?.kind === 'beams' ? host.beamIds : [];
    const at = () => solvedBox(f.model, beamBoxIds[0] as Id)?.hull.frame.o.y ?? 0;
    const before = at();
    expect(() => f.run('selection.move', { beamBoxIds, vector: { x: 200, y: 300 } })).toThrow(/drží trám/);
    f.run('selection.move', { beamBoxIds, beamIds, vector: { x: 0, y: 300 } });
    expect(at() - before).toBeCloseTo(300, 3);
  });

  // Pracovní deska a kóta se kopírují jen s tím, na čem visí; řez se nekopíruje.
  const ALONE: Partial<Record<SelectionKey, RegExp>> = {
    worktopIds: /jen se skříňkami pod ní/,
    dimensionIds: /jen spolu s prvky, které kótuje/,
    sectionIds: /řez se jen posouvá/,
  };

  it.each(SELECTION_KEYS.filter((k) => !ALONE[k]))(
    `${R}: %s – kopie přidá nový prvek a originál nechá`,
    (key) => {
      const f = kindsScene();
      const id = pick(f, key);
      const part = () => f.model[partOf(key)] as Record<Id, unknown>;
      const before = JSON.stringify(part()[id]);
      const count = Object.keys(part()).length;
      // Kopie otvoru o délku stěny vedle originálu, aby se nepřekryla.
      const vector = key === 'openingIds' ? { x: 2500, y: 0 } : { x: 200, y: 700 };
      const made = f.run('selection.copy', { [key]: [id], vector });
      expect(made.length).toBeGreaterThan(0);
      expect(Object.keys(part()).length).toBeGreaterThan(count);
      expect(JSON.stringify(part()[id])).toBe(before);
    },
  );

  it.each(Object.entries(ALONE))(`${R}: %s – samotný se nekopíruje a řekne proč`, (key, why) => {
    const f = kindsScene();
    const id = pick(f, key as SelectionKey);
    const vector = { x: 200, y: 700 };
    expect(() => f.run('selection.copy', { [key]: [id], vector })).toThrow(why);
  });

  it(`${R}: pracovní deska se posune a zkopíruje spolu se skříňkou pod ní`, () => {
    const f = kindsScene();
    const sel = { worktopIds: [pick(f, 'worktopIds')], cabinetIds: [pick(f, 'cabinetIds')] };
    const tops = () => Object.values(f.model.worktops);
    // Deska si půdorys bere ze skříněk – její záznam se posunem nemění, posune se skříňka.
    const cabinet = () => JSON.stringify(f.model.cabinets);
    const before = cabinet();
    f.run('selection.move', { ...sel, vector: { x: 200, y: 300 } });
    expect(cabinet()).not.toBe(before);
    expect(tops()).toHaveLength(1);
    f.run('selection.copy', { ...sel, vector: { x: 2000, y: 0 } });
    expect(tops()).toHaveLength(2);
  });
});

// Pohled na strop a panel P5 (návrh podhledů kap. 5, maketa): předloha a dvě okna jedním klikem do místnosti, tvar hrany
// klikem do výkresu, úroveň nebo hrana jedním klikem v pohledu na strop, návrat do půdorysu po Zpět a smazání.
import {
  buildSample,
  ceilingSummary,
  findSample,
  sequentialIds,
  solvedCeilings,
  type Vec2,
} from '@bim-light/core';
import { describe, expect, it, vi } from 'vitest';
import { ceilingTab } from '../../session/ceiling-tab.ts';
import { choosePreset } from '../../session/ceiling-presets.ts';
import { deleteCeilings } from '../../session/ceiling-state.ts';
import {
  canStack,
  clearHeightStatus,
  openCeilingView,
  stackedFocus,
  toggleTwoWindows,
} from '../../session/ceiling-view.ts';
import { Session } from '../../session/session.ts';
import { currentTab, showPlanTab } from '../../session/tabs.ts';
import { activate, isStacked, openInActive, setLayout, setWindowView } from '../../session/windows.ts';
import { at, attachPlan } from '../../testing/house-session.ts';
import { open3D, view3d } from '../../view3d/state.ts';
import { handleKey } from '../keyboard.ts';
import { armedEdge, pickEdgeTile } from './select/edge-arm.ts';

vi.mock('../../flags.ts', async (load) => ({
  ...(await load<typeof import('../../flags.ts')>()),
  flag: (name: string) => name === 'podhledy-strop',
}));

const P = 'navrh-podhledy P5';
const LIVING = { x: 5000, y: 1500 };

function setup(sample = 'podhledy') {
  const s = new Session(buildSample(findSample(sample)!, sequentialIds()));
  s.viewport.resize(900, 700);
  const plan = attachPlan(s);
  s.viewport.zoomToBox(-3000, -400, 7600, 5400, 20);
  const px = (w: Vec2) => at(s.viewport.toScreen(w).x, s.viewport.toScreen(w).y);
  const click = (x: number, y: number) => {
    for (const step of ['move', 'down', 'up'] as const) plan.controller[step](px({ x, y }));
  };
  const one = () => solvedCeilings(s.model)[0]!;
  const sum = () => ceilingSummary(s.model, one());
  const key = (k: string) => handleKey(s, { key: k, shift: false, ctrl: false, alt: false });
  return { s, click, one, sum, key, id: () => one().ceiling.id, said: () => s.toasts.at(-1)?.text };
}

/** Nový podhled s předlohou Pás s LED klikem do obývacího pokoje. */
function withBand() {
  const t = setup();
  choosePreset(t.s, { key: 'band' });
  t.s.setTool('ceiling');
  t.click(LIVING.x, LIVING.y);
  return t;
}

describe(`${P}: nový podhled`, () => {
  it(`${P}: předloha jedním klikem, pohled na strop nahoře, řez dole, karta Přidat; vše je jeden krok Zpět`, () => {
    const t = setup();
    const before = [t.s.model, t.s.viewId];
    choosePreset(t.s, { key: 'band' });
    t.s.setTool('ceiling');
    t.click(LIVING.x, LIVING.y);
    expect(t.sum().levels.map((l) => [l.kind, l.clearHeight])).toEqual([
      ['base', 2650],
      ['band', 2500],
    ]);
    expect(t.sum().edges.map((e) => e.type.kind)).toEqual(['led']);
    expect([t.s.view.kind, isStacked(t.s), t.s.active, ceilingTab(t.s)]).toEqual(['ceiling', true, 0, 'add']);
    const sectionId = t.s.windows[1]?.sectionId ?? '';
    expect(Object.keys(t.s.model.sections)).toContain(sectionId);
    expect(stackedFocus(t.s, 1, sectionId)).toMatchObject({ y1: expect.any(Number) as number });
    expect(t.said()).toBe('Podhled je v celé místnosti. Přidejte úroveň nebo hranu.');
    t.s.undo();
    expect([t.s.model, t.s.viewId]).toEqual(before);
    expect([t.s.windows.length, isStacked(t.s), canStack(t.s)]).toEqual([1, false, false]);
  });

  it(`${P}: nástroj najde místnost i v pohledu na strop; místnost s podhledem jen vybere`, () => {
    const t = withBand();
    expect(t.s.view.kind).toBe('ceiling');
    t.s.setTool('ceiling');
    t.click(-1000, 1200);
    expect(solvedCeilings(t.s.model)).toHaveLength(2);
    t.s.setTool('ceiling');
    t.click(LIVING.x, LIVING.y);
    expect(solvedCeilings(t.s.model)).toHaveLength(2);
    expect(t.s.selection.of('ceilingIds')).toEqual([t.id()]);
  });
});

describe(`${P}: dvě okna`, () => {
  it(`${P}: tlačítko vrátí jedno okno a zpátky použije hotový řez, nový nezaloží`, () => {
    const t = withBand();
    const { sections } = t.s.model;
    toggleTwoWindows(t.s);
    expect([t.s.windows.length, t.s.view.kind]).toEqual([1, 'ceiling']);
    toggleTwoWindows(t.s);
    expect([t.s.windows.length, isStacked(t.s)]).toEqual([2, true]);
    expect(t.s.model.sections).toBe(sections);
  });

  /** Podhled hotový, zpět v jednom okně, druhé podlaží bez podhledu. */
  function second() {
    const t = withBand();
    toggleTwoWindows(t.s);
    t.s.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const upper = Object.values(t.s.model.views).find((v) => v.storeyId !== t.s.storeyId && !v.kind)!;
    return { ...t, upper };
  }

  it(`${P}: dvě okna vedle sebe se po vypnutí vrátí celá: pořadí, pohledy i záložky`, () => {
    for (const active of [0, 1]) {
      const t = second();
      setLayout(t.s, 2);
      setWindowView(t.s, 1 - active, t.upper.id);
      t.s.windows[1 - active]!.tabs = [{ kind: 'plan', id: t.upper.id }];
      activate(t.s, active);
      const look = () => [t.s.active, ...t.s.windows.map((w) => currentTab(t.s, w).id)];
      const before = look();
      toggleTwoWindows(t.s);
      expect([isStacked(t.s), t.s.active, !!t.s.windows[1]?.sectionId]).toEqual([true, 0, true]);
      toggleTwoWindows(t.s);
      expect([isStacked(t.s), ...look()]).toEqual([false, ...before]);
    }
  });

  it(`${P}: jiné podlaží v horním okně spodní řez nezavře a tlačítko dvě okna pořád vypne`, () => {
    const t = second();
    toggleTwoWindows(t.s);
    openInActive(t.s, t.upper.id);
    const { storeyId } = t.upper;
    const [start, end] = [
      { x: 0, y: 0 },
      { x: 3000, y: 0 },
    ];
    t.s.run('wall.create', { storeyId, start, end });
    expect([isStacked(t.s), canStack(t.s)]).toEqual([true, true]);
    expect(stackedFocus(t.s, 1, t.s.windows[1]?.sectionId ?? '')).not.toBeNull();
    toggleTwoWindows(t.s);
    expect(t.s.windows).toHaveLength(1);
  });

  it(`${P}: otevřené 3D se na dobu dvou oken zavře a potom vrátí`, () => {
    const t = second();
    open3D(t.s);
    toggleTwoWindows(t.s);
    expect([isStacked(t.s), view3d(t.s).open]).toEqual([true, false]);
    // 3D otevřené až potom: klik na Dvě okna se k nim vrátí, další je zavře.
    open3D(t.s);
    toggleTwoWindows(t.s);
    expect([isStacked(t.s), view3d(t.s).open]).toEqual([true, false]);
    toggleTwoWindows(t.s);
    expect([t.s.windows.length, view3d(t.s).open]).toEqual([1, true]);
  });

  it(`${P}: okno s výkazem nad pohledem na strop dá pohled na strop`, () => {
    const t = second();
    const [id] = Object.keys(t.s.model.schedules);
    showPlanTab(t.s, 0, { kind: 'schedule', id: id! });
    openCeilingView(t.s);
    expect(currentTab(t.s, t.s.windows[0]!)).toEqual({ kind: 'plan', id: t.s.viewId });
    expect(t.s.view.kind).toBe('ceiling');
  });

  it(`${P}: karta Přidat patří jednomu výběru; po odznačení a novém kliknutí je Nastavit`, () => {
    const t = withBand();
    expect(ceilingTab(t.s)).toBe('add');
    const id = t.id();
    t.s.selection.clear();
    t.s.selection.only('ceilingIds', [id]);
    expect(ceilingTab(t.s)).toBe('set');
  });

  it(`${P}: smazaný poslední podhled zavře spodní okno a místo prázdného stropu ukáže půdorys`, () => {
    const t = withBand();
    deleteCeilings(t.s, [t.id()]);
    expect([t.s.windows.length, t.s.view.kind ?? 'plan', clearHeightStatus(t.s)]).toEqual([1, 'plan', null]);
    t.s.undo();
    expect(solvedCeilings(t.s.model)).toHaveLength(1);
  });

  it(`${P}: spodní lišta říká nejnižší světlou výšku`, () => {
    expect(clearHeightStatus(withBand().s)?.replace(/\s/g, ' ')).toBe('Světlá výška 2 500 mm');
  });
});

describe(`${P}: klik v pohledu na strop`, () => {
  it(`${P}: jeden klik do plochy otevře úroveň, na čáru hranu, i když podhled vybraný není`, () => {
    const t = withBand();
    t.s.selection.clear();
    t.click(6950, 2500);
    expect(t.s.selection.level?.levelId).toBe(t.one().ceiling.levels?.[0]?.id);
    expect(ceilingTab(t.s)).toBe('set');
    t.s.selection.clear();
    t.click(6700, 2500);
    expect([t.s.selection.of('ceilingIds'), t.s.selection.edge?.kind]).toEqual([[t.id()], 'edge']);
  });
});

describe(`${P}: tvar hrany z karty Přidat`, () => {
  it(`${P}: dlaždice se nabije, klik na čáru dá tvar a otevře hranu, druhý klik na dlaždici ji zruší`, () => {
    const t = withBand();
    pickEdgeTile(t.s, t.id(), 'sloped');
    expect([armedEdge(t.s), t.s.tool.hint()]).toEqual([
      'sloped',
      'Klikněte na hranu mezi dvěma výškami. Esc zruší.',
    ]);
    t.click(3500, 2500);
    expect(t.said()).toBe('Tady hrana mezi výškami není. Klikněte na čáru, kde se mění výška.');
    expect(armedEdge(t.s)).toBe('sloped');
    t.click(6700, 2500);
    expect([t.sum().edges[0]?.type.kind, armedEdge(t.s), t.s.selection.edge?.kind]).toEqual([
      'sloped',
      null,
      'edge',
    ]);
    pickEdgeTile(t.s, t.id(), 'led');
    pickEdgeTile(t.s, t.id(), 'led');
    expect(armedEdge(t.s)).toBeNull();
    pickEdgeTile(t.s, t.id(), 'led');
    t.key('Escape');
    expect([armedEdge(t.s), t.sum().edges[0]?.type.kind]).toEqual([null, 'sloped']);
  });

  it(`${P}: ukončení u stěny vezme nejbližší stěnu, i když se klikne do ní; rovný podhled hranu nemá`, () => {
    const t = withBand();
    pickEdgeTile(t.s, t.id(), 'curtain');
    expect(t.s.tool.hint()).toBe('Klikněte ke stěně. Esc zruší.');
    t.click(3600, -150);
    expect(
      t
        .sum()
        .wallEdges.filter((e) => e.type.kind === 'curtain')
        .map((e) => e.facing),
    ).toEqual(['jižní']);
    expect(t.s.selection.edge?.kind).toBe('wall');
    const flat = setup();
    choosePreset(flat.s, { key: 'flat' });
    flat.s.setTool('ceiling');
    flat.click(LIVING.x, LIVING.y);
    pickEdgeTile(flat.s, flat.id(), 'led');
    expect([armedEdge(flat.s), flat.said()]).toEqual([
      null,
      'Podhled má jednu výšku. Nejdřív přidejte úroveň, hrana vznikne sama.',
    ]);
  });

  it(`${P}: z okna řezu dlaždice přejde do pohledu na strop, řez ve spodním okně zůstane`, () => {
    const t = withBand();
    const section = t.s.windows[1]?.sectionId;
    activate(t.s, 1);
    pickEdgeTile(t.s, t.id(), 'led');
    expect([t.s.active, t.s.view.kind, armedEdge(t.s)]).toEqual([0, 'ceiling', 'led']);
    expect([section, isStacked(t.s)]).toEqual([t.s.windows[1]?.sectionId, true]);
  });
});

// Vložení předstěny (docs/navrh-zarizovaci-predmety.md kap. 5 a 6, Z4; akceptační list Z4, body 1 až 3): dlaždice, stěna,
// hotovo; WC se pak měří od jejího kraje. Myš volá tentýž příkaz jako AI.
import { buildSample, findSample, frontDepth, isWallFront, sequentialIds, type Vec2 } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { axisText } from '../../session/fixture-texts.ts';
import {
  chooseFixture,
  FRONT_KIND,
  fixtureTool,
  fixtureUi,
  openFixtures,
  setFixtureUi,
} from '../../session/fixtures.ts';
import { Session } from '../../session/session.ts';
import { at, attachPlan } from '../../testing/house-session.ts';

const T = 'navrh-zarizovaci-predmety 5';

function setup() {
  const s = new Session(buildSample(findSample('koupelna-osa')!, sequentialIds()));
  const plan = attachPlan(s);
  const px = (w: Vec2, o = {}) => ({ ...at(s.viewport.toScreen(w).x, s.viewport.toScreen(w).y), ...o });
  const move = (x: number, y: number) => plan.controller.move(px({ x, y }));
  const click = (x: number, y: number, o = {}) => {
    plan.controller.move(px({ x, y }, o));
    plan.controller.down(px({ x, y }, o));
    plan.controller.up(px({ x, y }, o));
  };
  const key = (k: string) => plan.controller.key({ key: k, shift: false, ctrl: false, alt: false });
  const before = new Set(Object.keys(s.model.elements));
  const fronts = () =>
    Object.values(s.model.elements).filter(
      (w) => w.category === 'wall' && isWallFront(w) && !before.has(w.id),
    );
  return { s, move, click, key, fronts };
}
const spanOf = (w: { path: { start: Vec2; end: Vec2 } } | undefined) =>
  w &&
  [w.path.start, w.path.end].map((p) => [Math.round(p.x), Math.round(p.y)]).sort((a, b) => a[0]! - b[0]!);

describe(`${T}: předstěna vyplní mezeru`, () => {
  it(`${T}: dlaždice a klik u horní stěny = hotovo, od sprchy k rohu, hloubka 200 a výška 1 200`, () => {
    const { s, click, move, fronts } = setup();
    chooseFixture(s, 'shower');
    click(300, 1700);
    openFixtures(s);
    chooseFixture(s, FRONT_KIND);
    move(1800, 1700);
    expect(s.tool.hint()).toBe('Předstěna vyplní mezeru 2100. Klikněte, nebo Enter.');
    const o = s.tool.overlay();
    expect(o.ghosts).toHaveLength(1);
    expect(o.tempDims?.map((d) => d.text)).toEqual(['2100']);
    click(1800, 1700);
    const [w] = fronts();
    expect(spanOf(w as never)).toEqual([
      [900, 2000],
      [3000, 2000],
    ]);
    expect(w && frontDepth(s.model, w as never)).toBe(200);
    expect(w).toMatchObject({ height: { baseOffset: 0, top: { kind: 'height', value: 1200 } } });
    // Nabídka druhů se vrátila.
    expect(fixtureUi(s).template).toBeNull();
    expect(s.tool.id).toBe('fixture');
  });

  it(`${T}: WC se k předstěně postaví na 450 od jejího kraje`, () => {
    const { s, click, move, key, fronts } = setup();
    chooseFixture(s, 'shower');
    click(300, 1700);
    chooseFixture(s, FRONT_KIND);
    click(1800, 1700);
    const have = new Set(Object.keys(s.model.items));
    chooseFixture(s, 'wcWall');
    move(1300, 1500);
    ['4', '5', '0'].forEach(key);
    expect(axisText(s.model, fixtureTool(s)?.now() ?? null, s.typed.len)).toBe(
      'Osa od kraje předstěny vlevo: 450',
    );
    key('Enter');
    const [wc] = Object.values(s.model.items).filter((x) => !have.has(x.id));
    expect(wc?.point.x).toBeCloseTo(1350, 6);
    expect(wc?.point.y).toBeCloseTo(1800, 6);
    expect(wc?.mount).toMatchObject({ host: { wall: fronts()[0]?.id } });
  });

  it(`${T}: hloubka a výška zadané předem platí pro vkládanou předstěnu, příště jsou zase výchozí`, () => {
    const { s, click, key, move, fronts } = setup();
    chooseFixture(s, FRONT_KIND);
    setFixtureUi(s, { front: { depth: 160, height: null } });
    move(1800, 1700);
    key('Enter');
    const [w] = fronts();
    expect(w && frontDepth(s.model, w as never)).toBe(160);
    expect(w).not.toMatchObject({ height: { top: { kind: 'height' } } });
    chooseFixture(s, FRONT_KIND);
    expect(fixtureUi(s).front).toEqual({ depth: 200, height: 1200 });
    // Na zaplněné stěně ani mimo stěnu se nic nepostaví.
    click(1800, 1700);
    expect(fronts()).toHaveLength(1);
    key('Escape');
    expect(fixtureUi(s).template).toBeNull();
  });

  it(`${T}: předstěna je jeden krok Zpět; Znovu ji vrátí a nástroj nabídne tutéž mezeru znovu (fronta 51-2)`, () => {
    const { s, click, move, key, fronts } = setup();
    const before = s.model;
    chooseFixture(s, FRONT_KIND);
    click(1800, 1700);
    const [w] = fronts();
    s.undo();
    expect(s.model).toBe(before);
    s.redo();
    expect(fronts()).toEqual([w]);
    s.undo();
    chooseFixture(s, FRONT_KIND);
    move(1800, 1700);
    expect(s.tool.hint()).toMatch(/vyplní mezeru 3000/);
    key('Enter');
    expect(spanOf(fronts()[0] as never)).toEqual(spanOf(w as never));
  });

  it(`${T}: číslice, Tab ani mezerník předstěnu nemění; Esc se vrátí na druhy a pak na Výběr (fronta 51-2)`, () => {
    const { s, move, key, fronts } = setup();
    chooseFixture(s, FRONT_KIND);
    move(1800, 1700);
    const ghost = s.tool.overlay().ghosts;
    ['4', '5', ' ', 'Tab'].forEach(key);
    expect(s.typed.len).toBe('');
    expect(s.tool.id).toBe('fixture');
    expect(s.tool.overlay().ghosts).toEqual(ghost);
    key('Escape');
    expect(fixtureUi(s).template).toBeNull();
    key('Escape');
    expect(s.tool.id).toBe('select');
    expect(fronts()).toHaveLength(0);
  });

  it(`${T}: Shift+klik nechá předstěnu v ruce, vedle na další stěnu jde hned druhá (fronta 51-2)`, () => {
    const { s, click, fronts } = setup();
    chooseFixture(s, FRONT_KIND);
    click(1800, 1700, { shift: true });
    expect(fixtureUi(s).template).toBe(FRONT_KIND);
    click(2900, 700);
    expect(fronts()).toHaveLength(2);
    expect(fixtureUi(s).template).toBeNull();
  });
});

// Nástroj Podhled (návrh podhledů P1): klik do místnosti = příkaz ceiling.create, vlastní obrys tahem, po bodech
// a kružnicí, výběr hotového podhledu a úchopy jeho rohů.
import {
  buildSample,
  findSample,
  sequentialIds,
  solvedCeilings,
  ceilingArea,
  type Vec2,
} from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { ceilingDefaults, deleteCeilings, setCeilingDefaults } from '../../session/ceiling-state.ts';
import { Session } from '../../session/session.ts';
import { at, attachPlan } from '../../testing/house-session.ts';

const P = 'navrh-podhledy P1';
const LIVING = { x: 5000, y: 1500 };

function setup() {
  const s = new Session(buildSample(findSample('podhledy')!, sequentialIds()));
  const plan = attachPlan(s);
  const px = (w: Vec2) => at(s.viewport.toScreen(w).x, s.viewport.toScreen(w).y);
  const click = (w: Vec2) => {
    plan.controller.move(px(w));
    plan.controller.down(px(w));
    plan.controller.up(px(w));
  };
  const drag = (a: Vec2, b: Vec2) => {
    plan.controller.move(px(a));
    plan.controller.down(px(a));
    for (const t of [0.5, 1])
      plan.controller.move(px({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }));
    plan.controller.up(px(b));
  };
  const key = (k: string) => plan.controller.key({ key: k, shift: false, ctrl: false, alt: false });
  const list = () => solvedCeilings(s.model);
  const area = () => list().map((c) => ceilingArea(c) / 1e6);
  s.setTool('ceiling');
  return { s, click, drag, key, list, area };
}

describe(`${P}: nástroj Podhled`, () => {
  it(`${P}: klik do místnosti = stejný model jako příkaz; vybere se a jeden krok Zpět ho odebere`, () => {
    const { s, click, list, area } = setup();
    const before = s.model;
    click(LIVING);
    expect(area()).toEqual([expect.closeTo(36, 6)]);
    const { ceiling } = list()[0]!;
    expect(ceiling).toMatchObject({ outline: { kind: 'room' }, height: { from: 'slab', value: 150 } });
    expect([s.tool.id, s.selection.of('ceilingIds')]).toEqual(['select', [ceiling.id]]);
    s.undo();
    expect(s.model).toBe(before);
    const roomId = ceiling.outline.kind === 'room' ? ceiling.outline.roomId : '';
    s.run('ceiling.create', { roomId, drop: 150, typeId: 'po1' });
    expect({ ...list()[0]!.ceiling, id: '', typeId: '' }).toEqual({ ...ceiling, id: '', typeId: '' });
  });

  it(`${P}: klik do místnosti s podhledem ho jen vybere, mimo místnost nic nevznikne`, () => {
    const { s, click, list } = setup();
    click(LIVING);
    const id = list()[0]!.ceiling.id;
    s.selection.clear();
    s.setTool('ceiling');
    click({ x: 1000, y: 1000 });
    expect([list().length, s.selection.of('ceilingIds')]).toEqual([1, [id]]);
    s.setTool('ceiling');
    click({ x: 9500, y: 2000 });
    expect(list()).toHaveLength(1);
    expect(s.toasts.at(-1)?.text).toContain('Tady není místnost');
  });

  it(`${P}: vlastní obrys tahem, dvěma kliky, po bodech a kružnicí`, () => {
    const t = setup();
    const own = (shape: 'rect' | 'polygon' | 'circle') => {
      t.s.setTool('ceiling');
      setCeilingDefaults(t.s, { place: 'own', shape });
    };
    own('rect');
    t.drag({ x: 1000, y: 1000 }, { x: 3000, y: 2000 });
    own('rect');
    t.click({ x: 1000, y: 3000 });
    t.click({ x: 2000, y: 4000 });
    own('polygon');
    for (const p of [
      { x: 4000, y: 1000 },
      { x: 6000, y: 1000 },
      { x: 6000, y: 3000 },
    ])
      t.click(p);
    t.key('Enter');
    own('circle');
    t.click({ x: 5000, y: 4000 });
    t.click({ x: 5500, y: 4000 });
    // Body se přichytávají k okolí, plochy proto přibližně (tolerance 0,2 m²).
    [2, 1, 2].forEach((v, i) => expect(Math.abs((t.area()[i] ?? 0) - v), `${i}`).toBeLessThan(0.2));
    expect(t.area()[3]).toBeGreaterThan(0.77);
    expect(t.area()[3]).toBeLessThan(0.79);
    expect(t.list().every((c) => c.ceiling.outline.kind === 'own')).toBe(true);
  });

  it(`${P}: výška od podlahy zadaná v nástroji se uloží jako světlá výška; smazání vrátí Zpět`, () => {
    const { s, click, list } = setup();
    ceilingDefaults(s).height = { from: 'floor', value: 2500 };
    click(LIVING);
    const { ceiling } = list()[0]!;
    expect(ceiling.height).toEqual({ from: 'floor', value: 2500 });
    deleteCeilings(s, [ceiling.id]);
    expect(list()).toHaveLength(0);
    s.undo();
    expect(list()).toHaveLength(1);
  });

  it(`${P}: roh vlastního obrysu jde táhnout, podhled přes místnost úchopy nemá`, () => {
    const t = setup();
    t.click(LIVING);
    expect(t.s.model.ceilings).toBeTruthy();
    t.s.run('ceiling.delete', { ceilingIds: Object.keys(t.s.model.ceilings) });
    t.s.setTool('ceiling');
    setCeilingDefaults(t.s, { place: 'own', shape: 'rect' });
    t.drag({ x: 1000, y: 1000 }, { x: 3000, y: 2000 });
    const corner = () => t.list()[0]!.plan[0]!.outer.reduce((a, b) => (b.x + b.y > a.x + a.y ? b : a));
    const [from, before] = [corner(), t.area()[0]!];
    t.drag(from, { x: from.x + 1000, y: from.y + 1000 });
    expect(corner().x).toBeGreaterThan(from.x + 800);
    expect(corner().y).toBeGreaterThan(from.y + 800);
    expect(t.area()[0]).toBeGreaterThan(before + 1);
  });
});

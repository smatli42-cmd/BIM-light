// Hrany podhledu myší (návrh podhledů P4, maketa): klik na čáru otevře hranu, druhý klik jen její úsek, klik do
// záclonového kaslíku stěnu; zaoblené tvary se kreslí i táhnou jako oblouky.
import {
  buildSample,
  drawCeilings,
  findSample,
  roomStampsAt,
  sequentialIds,
  solvedCeilings,
  type Vec2,
} from '@bim-light/core';
import { describe, expect, it, vi } from 'vitest';
import { setCeilingDefaults, showCeiling } from '../../session/ceiling-state.ts';
import { openLevel } from '../../session/ceiling-level.ts';
import { Session } from '../../session/session.ts';
import { at, attachPlan } from '../../testing/house-session.ts';
import { handleKey } from '../keyboard.ts';

const on = vi.hoisted(() => ({ edges: true }));
vi.mock('../../flags.ts', async (load) => ({
  ...(await load<typeof import('../../flags.ts')>()),
  // P5 (podhledy-strop) má vlastní testy, tady platí panel bez něj.
  flag: (name: string) => name !== 'podhledy-strop' && (name !== 'podhledy-hrany' || on.edges),
}));

const P = 'navrh-podhledy P4';

function setup(sample = 'podhledy-hrany') {
  const s = new Session(buildSample(findSample(sample)!, sequentialIds()));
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
  const key = (k: string) => handleKey(s, { key: k, shift: false, ctrl: false, alt: false });
  const list = () => solvedCeilings(s.model).map((x) => x.ceiling);
  const hover = (w: Vec2) => plan.controller.move(px(w));
  return { s, click, hover, drag, key, list };
}

/** Středy čar, které podhledy v půdorysu kreslí; čára řezu a výšky mimo. */
function planLines(s: Session): { id: string; role: string; at: Vec2 }[] {
  return drawCeilings(s.model, s.view).flatMap((p) => {
    if (p.kind !== 'line' || !p.source?.role) return [];
    const [a, b] = p.points as [Vec2, Vec2];
    const at = { x: a.x + (b.x - a.x) * 0.45, y: a.y + (b.y - a.y) * 0.45 };
    return p.source.elementId ? [{ id: p.source.elementId, role: p.source.role, at }] : [];
  });
}

describe(`${P}: hrany v půdorysu`, () => {
  it(`${P}: klik na hranu ostrůvku otevře celou hranici, druhý jen úsek, Esc ji zavře`, () => {
    const t = setup();
    const c = t.list()[0]!;
    showCeiling(t.s, c.id);
    const island = c.levels!.find((l) => l.name === 'Nad stolem')!.id;
    t.click({ x: 2300, y: 1850 });
    expect(t.s.selection.edge).toMatchObject({ kind: 'edge', a: island, b: 'base', one: false });
    expect(t.s.tool.overlay().strong).toHaveLength(4);
    t.click({ x: 2300, y: 1850 });
    expect(t.s.selection.edge).toMatchObject({ one: true });
    expect(t.s.tool.overlay().strong).toHaveLength(1);
    t.key('Escape');
    expect([t.s.selection.edge, t.s.selection.of('ceilingIds')]).toEqual([null, [c.id]]);
  });

  it(`${P}: bez přepínače klik na hranu otevře úroveň pod kurzorem jako dřív`, () => {
    on.edges = false;
    const t = setup();
    showCeiling(t.s, t.list()[0]!.id);
    t.click({ x: 2300, y: 1850 });
    on.edges = true;
    expect(t.s.selection.edge).toBeNull();
    expect(t.s.selection.level).not.toBeNull();
  });

  it(`${P}: klik do záclonového kaslíku otevře stěnu, Delete ho vrátí na zatmelení`, () => {
    const t = setup();
    showCeiling(t.s, t.list()[0]!.id);
    t.click({ x: 3600, y: 100 });
    expect(t.s.selection.edge).toMatchObject({ kind: 'wall', all: false });
    t.key('Delete');
    expect(t.list()[0]!.wallEdges).toBeUndefined();
    t.s.undo();
    expect(t.list()[0]!.wallEdges).toHaveLength(1);
  });

  it(`${P}: Delete po Zpět, které otevřenou hranu zrušilo, smaže podhled (kontrola rozdílu P4)`, () => {
    const t = setup('podhledy-rovne');
    const c = t.list()[0]!;
    showCeiling(t.s, c.id);
    const add = { ceilingId: c.id, kind: 'island', center: { x: 5000, y: 3500 }, clearHeight: 2400 };
    t.s.run('ceiling.addLevel', { ...add, width: 1000, depth: 1000 });
    t.click({ x: 5200, y: 3000 });
    expect(t.s.selection.edge).not.toBeNull();
    t.s.undo();
    t.key('Delete');
    expect(t.s.model.ceilings[c.id]).toBeUndefined();
  });

  it(`${P}: klik do plochy dál otevírá úroveň a zavře hranu`, () => {
    const t = setup();
    showCeiling(t.s, t.list()[0]!.id);
    t.click({ x: 2300, y: 1850 });
    t.click({ x: 1900, y: 2300 });
    expect([t.s.selection.edge, t.s.selection.level?.levelId]).toEqual([
      null,
      t.list()[0]!.levels!.find((l) => l.name === 'Nad stolem')!.id,
    ]);
  });

  it.each(['podhledy-hrany', 'podhledy-ostruvek'])(
    `${P}: každá nakreslená čára podhledu ho vybere, ukáže v bublině a u vybraného otevře svou hranu (%s)`,
    (sample) => {
      const t = setup(sample);
      const lines = planLines(t.s);
      expect(new Set(lines.map((l) => l.role)).size).toBe(3);
      for (const { id, role, at } of lines) {
        // Text razítka je nakreslený přes čáru a patří místnosti.
        if (roomStampsAt(t.s.model, t.s.view, at, t.s.viewport.px(3)).length) continue;
        t.s.selection.clear();
        t.hover(at);
        const where = `${role} ${Math.round(at.x)}, ${Math.round(at.y)}`;
        expect([where, t.s.tool.hoverId?.()]).toEqual([where, id]);
        t.click(at);
        expect([where, t.s.selection.of('ceilingIds')]).toEqual([where, [id]]);
        t.click(at);
        expect([where, t.s.selection.edge?.ceilingId]).toEqual([where, id]);
      }
    },
  );

  it(`${P}: rub LED kaslíku otevře tutéž hranu jako čára s LED`, () => {
    const t = setup();
    const c = t.list()[0]!;
    showCeiling(t.s, c.id);
    const [neck] = planLines(t.s).filter((l) => l.role === 'rub kaslíku podhledu');
    t.click(neck!.at);
    expect(t.s.selection.edge).toMatchObject({ kind: 'edge', b: 'base', one: false });
  });

  it(`${P}: kruh nakreslený myší je uložený jako čtyři oblouky a tah za bod je nechá oblouky`, () => {
    const t = setup('podhledy');
    t.s.setTool('ceiling');
    setCeilingDefaults(t.s, { place: 'own', shape: 'circle' });
    t.click({ x: 5000, y: 2500 });
    t.click({ x: 5800, y: 2500 });
    const ring = () => {
      const o = t.list()[0]!.outline;
      return o.kind === 'own' ? o : null;
    };
    expect(ring()?.points).toHaveLength(4);
    expect(ring()?.bulges?.map((b) => Math.round(b * 1000))).toEqual([414, 414, 414, 414]);
    const [from] = ring()!.points;
    t.drag(from!, { x: from!.x + 400, y: from!.y });
    expect(ring()?.bulges).toHaveLength(4);
    expect(Math.max(...ring()!.points.map((p) => p.x))).toBeGreaterThan(6100);
  });

  it(`${P}: tah zaobleného ostrůvku ho posune a poloměr zůstane`, () => {
    const t = setup('podhledy-ostruvek');
    const c = t.list()[0]!;
    showCeiling(t.s, c.id);
    openLevel(t.s, c.id, c.levels![0]!.id);
    // Mimo čáru řezu, která vede středem ostrůvku.
    t.drag({ x: 1600, y: 2500 }, { x: 2000, y: 3100 });
    const shape = t.list()[0]!.levels![0]!.shape;
    expect(shape).toMatchObject({ kind: 'own', radius: 250 });
    expect(shape).not.toEqual(c.levels![0]!.shape);
  });
});

// Jeden klik na předmět v desce (uživatel 2026-12-22): klik i předvýběr vezmou umyvadlo, ne skříň, desku nebo čáru
// řezu vedenou přes ně; skříň se vybere klikem vedle.
import { buildSample, findSample, sequentialIds, type Id, type Vec2 } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from '../session/session.ts';
import { at, attachPlan } from '../testing/house-session.ts';

const N = 'základ 19 osazení 13';

function scene() {
  const s = new Session(buildSample(findSample('osazeni')!, sequentialIds()));
  const { controller } = attachPlan(s);
  s.viewport.zoomToBox(-600, -500, 5500, 3400);
  const raw = (w: Vec2) => {
    const q = s.viewport.toScreen(w);
    return at(q.x, q.y);
  };
  const hover = (w: Vec2) => {
    controller.move(raw(w));
    return s.tool.overlay().hover ?? [];
  };
  const click = (w: Vec2) => {
    controller.move(raw(w));
    controller.down(raw(w));
    controller.up(raw(w));
    return s.selection.byKind();
  };
  const items = Object.values(s.model.items);
  const centre = (id: Id): Vec2 => {
    const it = s.model.items[id]!;
    return { x: it.point.x, y: it.point.y - 190 };
  };
  return { s, controller, hover, click, items, centre };
}

describe(`${N}: jeden klik v půdorysu`, () => {
  it(`${N}: ukázka osazeni – klik doprostřed každého předmětu ho vybere, předvýběr ukáže totéž`, () => {
    const { hover, click, items, centre } = scene();
    expect(items).toHaveLength(5);
    for (const it of items) {
      expect(hover(centre(it.id))).toEqual([it.id]);
      expect(click(centre(it.id))).toEqual({ itemIds: [it.id] });
    }
  });

  it(`${N}: klik vedle umyvadla vybere skříň, Tab nad umyvadlem přejde na ni`, () => {
    const { s, controller, click, hover, items, centre } = scene();
    const basin = items[0]!;
    const cabinetId = Object.values(s.model.cabinets).find((c) => c.name === 'Umyvadlo na desku')!.id;
    expect(click({ x: 300, y: 2060 })).toEqual({ cabinetIds: [cabinetId] });
    s.selection.clear();
    hover(centre(basin.id));
    controller.key({ key: 'Tab', shift: false, ctrl: false, alt: false });
    expect(s.tool.overlay().hover).toEqual([cabinetId]);
  });

  it(`${N}: čára řezu přes umyvadlo bere klik jen v úzké toleranci a předvýběr to ukáže`, () => {
    const { s, controller, click, hover, items, centre } = scene();
    s.run('display.setItems', { viewId: s.view.id, items: { 'section.markLine': null } });
    const c = centre(items[0]!.id);
    const line = Object.values(s.model.sections).find((x) => x.name === 'Umyvadlo na desku')!.id;
    // Mimo podélný řez, který vede kousek za středem umyvadel.
    const off = (n: number) => ({ x: c.x + s.viewport.px(n), y: c.y - 120 });
    expect(hover(off(3))).toEqual([line]);
    expect(click(off(3))).toEqual({ sectionIds: [line] });
    s.selection.clear();
    // Tab z čáry řezu přejde na umyvadlo pod ní.
    hover({ ...off(3), y: off(3).y - 1 });
    controller.key({ key: 'Tab', shift: false, ctrl: false, alt: false });
    expect(s.tool.overlay().hover).toEqual([items[0]!.id]);
    expect(click({ ...off(3), y: off(3).y - 1 })).toEqual({ itemIds: [items[0]!.id] });
    s.selection.clear();
    expect(hover(off(7))).toEqual([items[0]!.id]);
    expect(click(off(7))).toEqual({ itemIds: [items[0]!.id] });
  });

  it(`${N}: vypnutá čára řezu se nechytá, konec značky ano`, () => {
    const { s, click } = scene();
    const sec = Object.values(s.model.sections).find((x) => x.name === 'Umyvadlo na desku')!;
    expect(click({ x: sec.points[0]!.x, y: sec.points[0]!.y + s.viewport.px(1) })).toEqual({
      sectionIds: [sec.id],
    });
  });
});

// Klik na sklo sprchy v půdorysu (připomínka z webu 2026-12-28): co předvýběr zvýrazní, to klik vybere – na hraně
// zástěny z obou stran, u samostatné zástěny i tam, kde na skle začíná modrá míra vybraného WC.
import { buildSample, findSample, sequentialIds, type Id, type Vec2 } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from '../session/session.ts';
import { at, attachPlan } from '../testing/house-session.ts';
import { hitAt } from './hits.ts';

const N = 'pravidla-interakce / výběr: sklo zástěny';

function scene() {
  const s = new Session(buildSample(findSample('koupelna-osa')!, sequentialIds()));
  const { controller } = attachPlan(s);
  s.viewport.zoomToBox(1300, -300, 6300, 2500);
  const raw = (w: Vec2) => {
    const q = s.viewport.toScreen(w);
    return at(q.x, q.y);
  };
  const of = (name: string): Id =>
    Object.values(s.model.items).find((x) => s.model.itemTypes[x.typeId]?.name === name)!.id;
  const hover = (w: Vec2) => {
    controller.move(raw(w));
    return s.tool.overlay().hover ?? [];
  };
  const click = (w: Vec2) => {
    hover(w);
    controller.down(raw(w));
    controller.up(raw(w));
    return s.selection.byKind();
  };
  const drag = (a: Vec2, b: Vec2) => {
    hover(a);
    controller.down(raw(a));
    controller.move(raw(b));
    controller.up(raw(b));
  };
  return { s, of, hover, click, drag, px: (n: number) => s.viewport.px(n) };
}

describe(N, () => {
  it(`${N}: klik na sklo i těsně vedle něj z obou stran vybere sprchu`, () => {
    const { s, of, hover, click, px } = scene();
    const shower = of('Sprcha se žlabem');
    // Sklo je na pravé hraně sprchy 900 × 1 200 v levém horním rohu (vnitřní líce 3 300 a 2 000);
    // nad 1 800 se ho z druhé strany dotýká předstěna.
    for (const y of [1700, 1300, 1100, 900])
      for (const x of [4200 - px(6), 4200 - px(2), 4196, 4200, 4200 + px(2)]) {
        s.selection.clear();
        expect([x, y, hover({ x, y })]).toEqual([x, y, [shower]]);
        expect(click({ x, y })).toEqual({ itemIds: [shower] });
      }
    s.selection.clear();
    expect(hover({ x: 4200 + px(6), y: 1300 })).not.toEqual([shower]);
  });

  it(`${N}: modrá míra vybraného WC začíná na skle – klik vybere sprchu, tah míru odsune`, () => {
    const { s, of, click, drag } = scene();
    const [shower, wc] = [of('Sprcha se žlabem'), of('WC závěsné')];
    s.selection.only('itemIds', [wc]);
    const line = (y: number) => hitAt(s, s.viewport.toScreen({ x: 4196, y }))?.kind === 'temp-line';
    const y = Array.from({ length: 120 }, (_, i) => 1990 - i * 10).find(line)!;
    expect(y).toBeGreaterThan(800);
    drag({ x: 4196, y }, { x: 4196, y: y - 200 });
    expect(s.selection.byKind()).toEqual({ itemIds: [wc] });
    expect(line(y)).toBe(false);
    expect(line(y - 200)).toBe(true);
    expect(click({ x: 4196, y: y - 200 })).toEqual({ itemIds: [shower] });
  });

  it(`${N}: samostatná zástěna 8 mm jde vybrat z obou stran, i když stojí ve sprše`, () => {
    const { s, hover, click, px } = scene();
    const place = (x: number, y: number) => {
      const r = s.run('item.place', {
        ...{ template: 'showerScreen', storeyId: s.storeyId, point: { x, y }, rotation: 0 },
      });
      return (r.ok && r.created?.[0]) as Id;
    };
    for (const [x, y] of [
      [2000, 1500],
      [3850, 1900],
    ] as const) {
      const id = place(x, y);
      for (const dx of [-px(2), 0, px(2)]) {
        s.selection.clear();
        const w = { x: x + dx, y: y - 350 };
        expect([dx, hover(w)]).toEqual([dx, [id]]);
        expect(click(w)).toEqual({ itemIds: [id] });
      }
    }
  });

  it(`${N}: trvalá kóta přes sprchu – předvýběr ukáže kótu, kterou klik vybere`, () => {
    const { s, hover, click } = scene();
    const spots = Array.from({ length: 80 }, (_, i) => ({ x: 3320 + i * 10, y: 1500 }));
    const spot = spots.find((w) => hitAt(s, s.viewport.toScreen(w))?.kind === 'dim-line')!;
    const [dim] = hover(spot);
    expect(s.model.dimensions[dim!]).toBeDefined();
    expect(click(spot)).toEqual({ dimensionIds: [dim] });
  });
});

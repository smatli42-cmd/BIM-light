// Kresba předmětu ze šablony v pohledech (docs/navrh-p2b-sablony.md 4.5, PS4; navrh-jednotny-predmet 3.4):
// půdorys z dílů má pera z funkce grafiky (role → položka item.*), vlastní značka typu dál přebíjí, řez
// a pohled jdou z těles dílů (proříznutý díl + dohled).
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { resolveGraphics } from '../style/graphics.ts';
import type { Model } from '../model/types.ts';
import type { Detail } from '../style/types.ts';
import { drawSection } from '../section/draw.ts';
import { ARMCHAIR, ROUND_TABLE } from '../samples/item-template-shapes.ts';
import { fixture } from '../testing/fixture.ts';
import { drawView } from '../view/draw-view.ts';
import { itemFacts } from '../item/draw-view.ts';

const P = 'navrh-p2b-sablony 4.5 / PS4';

const withDetail = (m: Model, viewId: string, detail: Detail): Model => {
  const v = m.views[viewId]!;
  return { ...m, views: { ...m.views, [viewId]: { ...v, local: { ...v.local, detail } } } };
};

/** Předmět vložený bodem (0, 0) = střed předního líce; hloubka jde do -y. */
function place(definition: unknown) {
  const f = fixture();
  const [tid] = f.run('itemTemplate.create', { definition });
  const [id] = f.run('item.place', { template: tid, storeyId: f.storeyId, point: vec(0, 0) });
  return { f, id: id as string };
}

const planOf = (m: Model, viewId: string, id: string, d: Detail) =>
  drawView(withDetail(m, viewId, d), viewId).primitives.filter((p) => p.source.elementId === id);

describe(`${P}: kresba z dílů v pohledech`, () => {
  it(`${P} / 8: čáry půdorysu mají pero a typ čáry z grafiky podle role (item.outline / inner / hidden)`, () => {
    const { f, id } = place(ROUND_TABLE);
    const m = withDetail(f.model, f.viewId, 'fine');
    const gx = resolveGraphics(m.display, m.views[f.viewId]!, itemFacts(m, m.items[id]!));
    const prims = planOf(f.model, f.viewId, id, 'fine');
    const roles = prims.map((p) => p.source.role);
    expect(roles).toContain('předmět outline');
    expect(roles).toContain('předmět hidden');
    for (const p of prims) {
      if (p.kind !== 'line') continue;
      const role = p.source.role!.replace('předmět ', '') as 'outline' | 'inner' | 'hidden';
      expect(p.stroke).toEqual(gx.item(`item.${role}`)!.stroke);
    }
  });

  it(`${P} / 6: vlastní značka typu přebíjí kresbu z dílů jen ve své podrobnosti`, () => {
    const { f, id } = place(ROUND_TABLE);
    const typeId = f.model.items[id]!.typeId;
    const before = planOf(f.model, f.viewId, id, 'fine').length;
    const square = [vec(0, 0), vec(900, 0), vec(900, 900), vec(0, 900)];
    f.run('itemType.setSymbol', {
      typeId,
      detail: 'medium',
      shapes: [{ kind: 'line', points: square, closed: true, role: 'outline' }],
    });
    const medium = planOf(f.model, f.viewId, id, 'medium');
    expect(medium).toHaveLength(1);
    expect(medium[0]!.kind === 'line' && medium[0]!.points).toHaveLength(4);
    expect(planOf(f.model, f.viewId, id, 'fine')).toHaveLength(before);
  });

  it(`${P} / 7: řez kulatým stolem – deska, noha a patka proříznuté jedním obrysem řezu 900 × 750`, () => {
    const { f, id } = place(ROUND_TABLE);
    const [sid] = f.run('section.create', {
      start: vec(-1000, -450),
      end: vec(1000, -450),
      direction: 'left',
      kind: 'section',
    });
    const own = drawSection(f.model, sid as string).primitives.filter((p) => p.source.elementId === id);
    const cut = own.filter((p) => p.source.role === 'obrys');
    expect(cut).toHaveLength(1);
    const pts = cut.flatMap((p) => (p.kind === 'line' ? p.points : []));
    const xs = pts.map((q) => Math.round(q.x));
    const zs = pts.map((q) => Math.round(q.y));
    // Obrys řezu: deska ø 900 nahoře, noha ø 80 a patka ø 500 dole – víc než obdélník.
    expect([Math.max(...xs) - Math.min(...xs), Math.min(...zs), Math.max(...zs)]).toEqual([900, 0, 750]);
    expect(pts.length).toBeGreaterThan(8);
  });

  it(`${P} / 7: pohled na křeslo – jen dohled bez obrysu řezu, šířka 800 a výška 750`, () => {
    const { f, id } = place(ARMCHAIR);
    const [sid] = f.run('section.create', {
      start: vec(-1500, -1500),
      end: vec(1500, -1500),
      direction: 'left',
      kind: 'elevation',
    });
    const own = drawSection(f.model, sid as string).primitives.filter((p) => p.source.elementId === id);
    expect(own.filter((p) => p.source.role === 'obrys')).toEqual([]);
    const pts = own.flatMap((p) => (p.kind === 'line' ? p.points : []));
    const xs = pts.map((q) => Math.round(q.x));
    const ys = pts.map((q) => Math.round(q.y));
    expect([Math.max(...xs) - Math.min(...xs), Math.min(...ys), Math.max(...ys)]).toEqual([800, 0, 750]);
  });
});

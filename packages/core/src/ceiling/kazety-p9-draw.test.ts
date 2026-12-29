// Kresba kazet, lamel a děrované desky (návrh podhledů P9 / 5): pohled na strop, řez, 3D a legenda z jednoho výpočtu.
import { describe, expect, it } from 'vitest';
import { ceilingLegend } from '../ceiling-sheet/legend.ts';
import { paintOrder } from '../drawing/paint-order.ts';
import { vec } from '../geometry/index.ts';
import { drawSection } from '../section/draw.ts';
import { sectionShapes } from '../section/pick.ts';
import type { Section } from '../section/types.ts';
import { ceilingSolids3d, shownCeilingBodies } from '../solids-3d/ceiling-solids.ts';
import { SYMBOL_MASK_ROLE } from '../symbol/types.ts';
import { drawView } from '../view/draw-view.ts';
import type { View } from '../view/types.ts';
import { drawCeilingPlan } from './draw-plan.ts';
import { boxOf } from './level-box.ts';
import { flat } from './testing.ts';

const P = 'navrh-podhledy P9 / 5';

function drawn(typeId: string, x = 1350) {
  const t = flat();
  const ceilingId = t.add({ clearHeight: 2600, typeId });
  const m = () => t.f.model;
  const strop = Object.values(m().views).find((v) => v.kind === 'ceiling') as View;
  const [sid = ''] = t.f.run('section.create', { start: vec(x, -800), end: vec(x, 5800), scale: 20 });
  t.f.run('section.update', { sectionId: sid, styleId: t.f.style('Projekt') });
  const plan = () => {
    const { under, over } = drawCeilingPlan(m(), m().views[strop.id] as View);
    return [...under, ...over];
  };
  const lines = (role: string) =>
    drawSection(m(), sid).primitives.flatMap((p) =>
      p.kind === 'line' && p.source.role === role ? [boxOf(p.points)] : [],
    );
  const cut = () =>
    sectionShapes(m(), m().sections[sid] as Section)
      .filter((q) => q.id === ceilingId && q.depth === -1)
      .flatMap((q) => q.shapes.map((s) => boxOf(s.outer)))
      .sort((a, b) => a.x0 - b.x0);
  const bodies = () =>
    shownCeilingBodies(m(), m().views[strop.id] as View).flatMap((b) => ceilingSolids3d(m(), b));
  return { ...t, ceilingId, strop, plan, lines, cut, bodies, m };
}

describe(`${P}: kazety`, () => {
  it(`${P}: pohled má 11 svislých a 8 vodorovných spár, šrafa skladby přes ně nejde`, () => {
    const t = drawn('po5');
    expect(t.plan().filter((p) => p.source.role === 'rastr podhledu')).toHaveLength(19);
    t.f.run('ceiling.createSheet', { viewId: t.strop.id });
    expect(t.plan().filter((p) => p.kind === 'hatch')).toEqual([]);
  });

  it(`${P}: popiska výšky a značka svítidla zakryjí spáry pod sebou`, () => {
    const t = drawn('po5');
    const { storeyId } = t.strop;
    t.f.run('ceiling.addFixture', { storeyId, kind: 'vent', point: vec(3600, 2500) });
    const order = paintOrder(drawView(t.m(), t.strop.id).primitives);
    const last = order.map((p) => p.source.role).lastIndexOf('rastr podhledu');
    expect(order.slice(last).filter((p) => p.source.role === SYMBOL_MASK_ROLE)).toHaveLength(2);
  });

  it(`${P}: řez napříč má T profil v každé z osmi spár a závěs v každé druhé`, () => {
    const t = drawn('po5');
    const tees = t.lines('profil roštu podhledu').filter((b) => b.x1 - b.x0 > 20);
    // Řez začíná 800 mm před lícem stěny; spáry jsou 400, 1 000 … 4 600 od stěny.
    expect(tees.map((b) => Math.round((b.x0 + b.x1) / 2 - 800))).toEqual(
      [0, 1, 2, 3, 4, 5, 6, 7].map((i) => 400 + i * 600),
    );
    for (const b of tees) expect([b.y0, b.y1]).toEqual([2598, 2600]);
    expect(t.lines('závěs podhledu')).toHaveLength(4);
  });

  it(`${P}: ve 3D jsou pod kazetami pásnice roštu 24 mm`, () => {
    const t = drawn('po5');
    const tee = t.bodies().find((b) => b.slabs[0]?.z1 === 2600);
    expect(tee?.slabs[0]).toMatchObject({ z0: 2598, z1: 2600 });
    // Jedna síť s otvory: 12 × 9 polí, krajní jsou otevřená ke stěně.
    expect(tee?.slabs[0]?.shape.flat().length).toBeGreaterThan(70);
  });
});

describe(`${P}: lamely a akustická deska`, () => {
  it(`${P}: řez napříč lamelami má kusy 90 × 20 s mezerou 20 a nad nimi textilii`, () => {
    const t = drawn('po7');
    const boards = t.cut();
    // 5 000 mm po 110 od středu: krajní díl 80 mm je nad polovinou modulu, lamela v něm má 70 mm.
    const inner = boards.slice(1, -1);
    for (const b of inner) expect([b.x1 - b.x0, b.y1 - b.y0].map(Math.round)).toEqual([90, 20]);
    for (const [i, b] of boards.slice(1).entries()) expect(b.x0 - (boards[i]?.x1 ?? 0)).toBeCloseTo(20, 3);
    for (const b of [boards[0], boards.at(-1)])
      expect((b?.x1 ?? 0) - (b?.x0 ?? 0)).toBeGreaterThanOrEqual(45);
    expect(t.lines('akustická textilie podhledu')).toMatchObject([{ y0: 2620, y1: 2620 }]);
  });

  it(`${P}: lamely jsou ve 3D po jedné a nad nimi je černá textilie`, () => {
    const t = drawn('po7');
    const [slats, felt] = t.bodies();
    expect(slats?.slabs[0]?.shape.length).toBe(t.cut().length);
    expect(felt).toMatchObject({ color: '#26282b', slabs: [{ z0: 2620, z1: 2621 }] });
  });

  it(`${P}: děrovaná deska má kroužky v pohledu i bez výkresu, ve 3D značky děr a v řezu textilii`, () => {
    const t = drawn('po6');
    const hatch = t.plan().filter((p) => p.kind === 'hatch');
    expect(hatch).toHaveLength(1);
    expect(hatch[0]?.kind === 'hatch' && hatch[0].hatch).toMatchObject({
      families: [{ shape: 'circle', size: 44 / t.strop.scale, dx: 160 / t.strop.scale }],
    });
    // Šrafa výkresu je v mm na papíře (jednotky „model“ kreslení pohledu nezná).
    expect(hatch[0]?.kind === 'hatch' && hatch[0].hatch.units).toBeUndefined();
    const holes = t.bodies().find((b) => b.decal);
    // 45 × 31 kroužků po čtyřech trojúhelnících, těsně pod deskou.
    expect(holes?.mesh).toHaveLength(45 * 31 * 4 * 9);
    expect(new Set(holes?.mesh?.filter((_, i) => i % 3 === 2))).toEqual(new Set([2599.5]));
    expect(t.lines('akustická textilie podhledu')).toHaveLength(1);
    expect(t.cut()).toHaveLength(1);
  });

  it(`${P}: legenda má u každé skladby její vzorek a popis dělení`, () => {
    for (const [type, words] of [
      ['po5', '600 × 600 × 15 mm, rošt T24, drátové'],
      ['po6', '12,5 mm, díry 8 po 18 mm, textilie'],
      ['po7', '90 × 20 mm, mezera 20 mm, textilie'],
    ] as const) {
      const t = drawn(type);
      const [row] = ceilingLegend(t.m(), t.m().views[t.strop.id] as View);
      expect(row?.label).toContain(words);
      expect(row?.hatch?.hatch.units, type).toBeUndefined();
      expect(row?.hatch?.hatch.families.length, type).toBeGreaterThan(0);
    }
  });
});

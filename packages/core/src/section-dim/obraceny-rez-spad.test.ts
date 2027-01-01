// Zkouška novinek 2. 1. 2027: kóty na vrstvy po obrácení řezu a na ploché střeše ve spádu. Míry jsou vymyšlené.
import { describe, expect, it } from 'vitest';
import { flatRoofType } from '../flat-roof/recipe.ts';
import type { Id } from '../ids/index.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import type { Slab } from '../slab/types.ts';
import { roofFixture } from '../testing/layer-dims-fixture.ts';
import { layerDimTargets, layerTargetAt, sectionDimPoints, type SectionDimRef } from './index.ts';

const N = 'zkouška novinek 2027-01-02';
const v = (x: number, y: number) => ({ x, y });

const dimsOf = (f: Fixture) => Object.values(f.model.sectionDims);
const values = (f: Fixture) =>
  dimsOf(f).map((d) => {
    const p = sectionDimPoints(f.model, f.model.sections[d.sectionId]!, d);
    return p && Math.round(Math.hypot(p[1].x - p[0].x, p[1].y - p[0].y) * 10) / 10;
  });

describe(`${N} / obrácený řez`, () => {
  function scene() {
    const f = roofFixture();
    // Čára řezu není souměrná podle domu, aby se překlopené místo poznalo.
    f.run('section.update', { sectionId: f.sec, start: v(5000, -3000) });
    const own = (id: Id) =>
      layerDimTargets(f.model, f.model.sections[f.sec]!).filter((t) => t.ref.elementId === id);
    const side = (s: 'left' | 'right'): SectionDimRef => ({ kind: 'side', elementId: f.wallId, side: s });
    const dim = (refs: readonly SectionDimRef[], more: object) => {
      const [a, b, ...chain] = refs;
      return f.run('sectionDim.create', { sectionId: f.sec, a, b, chain, ...more });
    };
    const wall = own(f.wallId).sort((a, b) => a.line.a.x - b.line.a.x);
    dim([side('left'), ...wall.map((t) => t.ref), side('right')], { offset: 400 });
    const [low] = own(f.roof).filter((t) => t.line.a.y < t.line.b.y && t.ref.boundary > 1);
    const ref = layerTargetAt(f.model, f.model.sections[f.sec]!, low!.line, v(4500, 0)).ref;
    dim([{ kind: 'storey', storeyId: f.storeyId }, ref], { offset: 4200 });
    return f;
  }

  it(`${N} / obrácený řez: kóty na vrstvy stěny a na střechu drží hodnoty i místo; zpět stejné`, () => {
    const f = scene();
    const [was, before] = [values(f), dimsOf(f)];
    expect(was).not.toContain(null);
    f.run('section.update', { sectionId: f.sec, direction: 'right' });
    expect(values(f)).toEqual(was);
    // Řez je dlouhý 13 m: svislá kóta leží zrcadlově.
    expect(dimsOf(f).at(-1)!.offset).toBeCloseTo(13000 - before.at(-1)!.offset, 6);
    f.run('section.update', { sectionId: f.sec, direction: 'left' });
    expect(dimsOf(f)).toEqual(before);
  });

  it(`${N} / obrácený řez: prohozené konce čáry jsou totéž co opačný směr`, () => {
    const f = scene();
    const was = values(f);
    const { points } = f.model.sections[f.sec]!;
    f.run('section.update', { sectionId: f.sec, points: [...points].reverse() });
    expect(values(f)).toEqual(was);
  });
});

describe(`${N} / plochá střecha ve spádu`, () => {
  function scene() {
    const f = fixture();
    const typeId = flatRoofType(f as never);
    const [slab = ''] = f.run('slab.create', {
      ...{ storeyId: f.storeyId, typeId, topOffset: 410 },
      rect: { a: v(0, 0), b: v(12000, 8000) },
    });
    f.run('drain.place', { slabId: slab, points: [v(3000, 4000), v(9000, 4000)] });
    const [sec = ''] = f.run('section.create', { start: v(-1000, 4000), end: v(13000, 4000) });
    const section = () => f.model.sections[sec]!;
    const at = (boundary: number, u: number) => {
      const line = layerDimTargets(f.model, section())
        .map((t) => t.line)
        .find((l) => l.elementId === slab && l.boundary === boundary && l.a.x <= u && l.b.x >= u)!;
      return layerTargetAt(f.model, section(), line, v(u, 0)).ref;
    };
    return { f, slab, sec, at };
  }

  it(`${N} / spád: horní líc jde kótovat a štěrk má svou tloušťku kdekoli, i když kliky nejsou nad sebou`, () => {
    const { f, sec, at } = scene();
    for (const u of [1500, 5000, 8000])
      f.run('sectionDim.create', { sectionId: sec, a: at(0, u), b: at(1, u + 300), offset: u });
    expect(values(f)).toEqual([50, 50, 50]);
  });

  it(`${N} / spád: dvě místa téhož povrchu po metru dají převýšení podle sklonu`, () => {
    const { f, slab, sec, at } = scene();
    const { drainage } = f.model.elements[slab] as Slab;
    f.run('sectionDim.create', { sectionId: sec, a: at(0, 2000), b: at(0, 3000), offset: 1000 });
    expect(values(f)).toEqual([drainage!.slope * 10]);
  });

  it(`${N} / spád: odkaz na líc bez místa je dál úroveň desky (formát 210)`, () => {
    const { f, sec, slab } = scene();
    const ref = (boundary: number) => ({ kind: 'layer', elementId: slab, boundary });
    f.run('sectionDim.create', { sectionId: sec, a: ref(0), b: ref(4), offset: 1000 });
    expect(values(f)).toEqual([410]);
  });
});

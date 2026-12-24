// Kontrola rozdílu základů Z1 (2026-12-23): kóty zaniklých pasů, schránka, dvojí stěna v příkazu, deska nad
// podlažím, osamostatnění pasu s osou u líce a vrstva Základy jen v projektu se základy.
import { describe, expect, it } from 'vitest';
import { packSelection } from '../clipboard/index.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample, type Sample } from '../samples/index.ts';
import { project } from '../clipboard/testing.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { FOUNDATION_LAYER_ID } from '../style/presets/foundation-layer.ts';
import { bareHouse as house } from '../testing/foundation-house.ts';
import { excavations } from './excavation.ts';
import { foundation } from './foundation.ts';
import { footingUnder } from './resolve.ts';

const N = 'navrh-zaklady Z1 (kontrola rozdílu)';
type House = ReturnType<typeof house>;

function founded(params: Record<string, unknown> = {}) {
  const h = house();
  h.run('foundation.createUnderWalls', params);
  return h;
}
const under = (h: House, wallId: string) => footingUnder(h.model, wallId)?.id ?? '';
/** Kóta šířky pasu v půdorysu základů. */
function widthDim(h: House, footingId: string): string {
  const plan = Object.values(h.model.views).find((v) => v.kind === 'foundation');
  const ref = (edge: number) => ({ outline: 'footing', ownerId: footingId, edge });
  return h.run('dimension.create', { kind: 'linear', refs: [ref(0), ref(1)], viewId: plan?.id })[0] ?? '';
}
const shapes = (h: House, id: string) =>
  foundation(h.model)
    .filter((s) => s.footing.id === id)
    .flatMap((s) =>
      s.bodies.map((b) => {
        const pts = b.shape.flatMap((p) => p.outer);
        const xs = pts.map((p) => Math.round(p.x));
        const ys = pts.map((p) => Math.round(p.y));
        return [b.z0, b.z1, Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      }),
    );

describe(`${N}: kóty pasů`, () => {
  it.each([
    ['footing.delete', 'footingIds'],
    ['selection.delete', 'footingIds'],
  ])(`${N}: kóta zanikne se smazaným pasem (%s)`, (command, key) => {
    const h = founded();
    const id = under(h, h.middle);
    const dim = widthDim(h, id);
    expect(h.model.dimensions[dim]).toBeDefined();
    h.run(command, { [key]: [id] });
    expect(h.model.dimensions[dim]).toBeUndefined();
    expect(checkIntegrity(h.model)).toEqual([]);
  });

  it(`${N}: i poslední pas projektu vezme svou kótu s sebou`, () => {
    const h = house();
    h.run('footing.create', { wallId: h.middle });
    const dim = widthDim(h, under(h, h.middle));
    h.run('footing.delete', { footingIds: [under(h, h.middle)] });
    expect(h.model.dimensions[dim]).toBeUndefined();
    expect(checkIntegrity(h.model)).toEqual([]);
  });

  it(`${N}: ručně upravený pas po smazání stěny zůstane i s kótou`, () => {
    const h = founded();
    const id = under(h, h.middle);
    h.run('footing.update', { footingIds: [id], bottom: -1500 });
    const dim = widthDim(h, id);
    h.run('wall.delete', { wallIds: [h.middle] });
    expect(h.model.footings[id]?.place.on).toBe('line');
    expect(h.model.dimensions[dim]).toBeDefined();
    expect(checkIntegrity(h.model)).toEqual([]);
  });
});

/** Poloha napříč (vodorovný pas → y) všech částí; podél jen spodní pas, horní části jdou až k jeho koncům. */
const across = (rows: readonly (readonly (number | undefined)[])[]) =>
  rows.map((r, i) => (i === rows.length - 1 ? r : [r[0], r[1], r[4], r[5]]));

describe(`${N}: osamostatněný pas zůstane přesně na místě`, () => {
  it.each(['outer', 'inner'])(
    `${N}: osa %s, šířky částí i konce beze změny, vrácení pod stěnu osu nechá`,
    (axis) => {
      const h = founded();
      const id = under(h, h.middle);
      h.run('footing.update', { footingIds: [id], axis, offset: 40 });
      const before = shapes(h, id);
      h.run('footing.update', { footingIds: [id], followWall: false });
      expect(h.model.footings[id]?.place.on).toBe('line');
      expect(across(shapes(h, id))).toEqual(across(before));
      h.run('footing.resetManual', { footingIds: [id] });
      expect(across(shapes(h, id))).toEqual(across(before));
      h.run('footing.update', { footingIds: [id], followWall: true });
      expect(h.model.footings[id]?.manual?.axis).toBe(axis);
    },
  );

  it(`${N}: typ s nesouměrným přesahem se osamostatněním neposune, zrcadlení ho převrátí`, () => {
    const h = founded();
    const id = under(h, h.outer[0] ?? '');
    const type = Object.values(h.model.footingTypes)[0];
    const parts = type?.parts.map((p) =>
      'from' in p.width && p.width.left ? { ...p, width: { ...p.width, left: 250, right: 50 } } : p,
    );
    h.run('footingType.update', { typeId: type?.id, parts });
    const before = shapes(h, id);
    h.run('footing.update', { footingIds: [id], followWall: false });
    expect(across(shapes(h, id))).toEqual(across(before));
    h.run('selection.transform', { footingIds: [id], mirror: { a: { x: 0, y: 0 }, b: { x: 1000, y: 0 } } });
    const mirrored = before.map(([z0, z1, x0, x1, y0 = 0, y1 = 0]) => [z0, z1, x0, x1, 0 - y1, 0 - y0]);
    // Mimo desku se horní líc počítá znovu; tady jde jen o polohu.
    const plan = (rows: (number | undefined)[][]) => across(rows).map((r) => r.slice(2));
    expect(plan(shapes(h, id))).toEqual(plan(mirrored));
  });
});

describe(`${N}: schránka, příkaz a deska`, () => {
  it(`${N}: samotný pas jde zkopírovat do jiného projektu jako samostatný`, () => {
    const h = founded();
    const id = under(h, h.middle);
    const t = project(7);
    const made = t.run('clipboard.paste', {
      package: packSelection(h.model, { footingIds: [id] }),
      storeyId: t.storeyId,
      point: { x: 0, y: 0 },
    });
    expect(t.model.footings[made[0] ?? '']?.place.on).toBe('line');
    expect(foundation(t.model)[0]?.bodies.length).toBe(2);
    expect(t.model.display.layers[FOUNDATION_LAYER_ID]).toBeDefined();
    expect(checkIntegrity(t.model, { errorsOnly: true })).toEqual([]);
  });

  it(`${N}: stejná stěna dvakrát v jednom příkazu neprojde`, () => {
    const h = house();
    const walls = [{ wallId: h.middle }, { wallId: h.middle }];
    expect(() => h.run('foundation.createUnderWalls', { walls })).toThrow(/dvakrát/);
  });

  it(`${N}: strop vedený v tomtéž podlaží nedá jámu ani horní líc pasu`, () => {
    const h = founded({ slab: false });
    const top = foundation(h.model).map((s) => s.range.top);
    const typeId = Object.values(h.model.slabTypes).find((t) => t.loadBearing)?.id;
    h.run('slab.create', {
      storeyId: h.storeyId,
      typeId,
      slabFunction: 'structure',
      topOffset: 2900,
      outline: [
        { x: -1000, y: -1000 },
        { x: 14000, y: -1000 },
        { x: 14000, y: 11000 },
        { x: -1000, y: 11000 },
      ],
    });
    expect(foundation(h.model).map((s) => s.range.top)).toEqual(top);
    expect(excavations(h.model).map((e) => e.kind)).toEqual(['trench']);
  });

  it(`${N}: vrstva Základy vznikne až s prvním základem a Zpět ji vrátí`, () => {
    const h = house();
    expect(h.model.display.layers[FOUNDATION_LAYER_ID]).toBeUndefined();
    h.run('foundation.createUnderWalls', {});
    expect(h.model.display.layers[FOUNDATION_LAYER_ID]?.name).toBe('Základy');
    h.editor.undo();
    expect(h.model.display.layers[FOUNDATION_LAYER_ID]).toBeUndefined();
  });
});

it(`${N}: stěna vikýře stojí na střeše, základ pod stěnami ji nebere`, () => {
  const e = new Editor(buildSample(findSample('skupiny') as Sample, sequentialIds()), {
    registry: createCoreRegistry(),
    newId: sequentialIds(2),
  });
  const run = (name: string, params: unknown) => {
    const r = e.execute(name, params);
    if (!r.ok) throw new Error(r.error.message);
  };
  const roofId = Object.values(e.model.elements).find((x) => x.category === 'roof')?.id;
  run('dormer.create', { roofId, edge: 0, along: 5001, eaveDistance: 0, front: 'facade', width: 3399 });
  run('foundation.createUnderWalls', { bottom: -1300, typeId: 'strip-600-blocks' });
  expect(foundation(e.model).length).toBeGreaterThan(3);
  expect(foundation(e.model).filter((s) => !s.bodies.length)).toEqual([]);
});

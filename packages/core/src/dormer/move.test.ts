// Tah za otvor vikýře posune celý vikýř (nález 2026-12-22); střešní okno se posouvá samo.
import { describe, expect, it } from 'vitest';
import { fixture } from '../testing/fixture.ts';
import type { Beam } from '../beam/types.ts';
import type { Model } from '../model/types.ts';
import type { SlabOpening } from '../slab-opening/types.ts';
import { dormerPart } from './generate.ts';
import { DORMER_PARTS } from './types.ts';

const P = 'prvky stavby 15 / vikýř tažený za otvor';

function setup(p: Record<string, unknown> = {}) {
  const f = fixture();
  const typeId = Object.values(f.model.roofTypes)[0]!.id;
  const rect = { a: { x: 0, y: 0 }, b: { x: 10000, y: 8000 } };
  const [roofId] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId,
    rect,
    shape: 'gable',
    slope: 45,
    refOffset: 800,
  });
  f.run('roofFrame.create', { roofId });
  const [id] = f.run('dormer.create', { roofId, edge: 0, along: 5000, eaveDistance: 600, ...p });
  return { f, roofId: roofId!, id: id! };
}
const part = (m: Model, id: string, key: (typeof DORMER_PARTS)[number]) =>
  dormerPart(m, m.dormers[id]!, key)!;
/** Díly vikýře, okna a trámy bez id – k porovnání dvou cest ke stejnému výsledku. */
const shape = (m: Model, id: string) => ({
  dormer: m.dormers[id],
  parts: DORMER_PARTS.map((k) => part(m, id, k)),
  openings: Object.values(m.openings),
  beams: Object.values(m.elements)
    .filter((e): e is Beam => e.category === 'beam')
    .map((b) => `${b.role} ${JSON.stringify([b.start, b.end])}`)
    .sort(),
});

describe(P, () => {
  const v = { x: 700, y: 200 };
  for (const [name, extra, eaveDistance] of [
    ['čelo na střeše', {}, 800],
    ['čelo v líci fasády (jen podél okapu)', { front: 'facade', eaveDistance: 0, frontHeight: 2600 }, 0],
  ] as const) {
    it(`${P}: ${name} – slabOpening.move i selection.move dají totéž co úchyt ve středu čela`, () => {
      const grip = setup(extra);
      grip.f.run('dormer.update', { dormerId: grip.id, along: 5700, eaveDistance });
      const want = shape(grip.f.model, grip.id);
      const drag = setup(extra);
      const hole = part(drag.f.model, drag.id, 'hole').id;
      drag.f.run('slabOpening.move', { openingIds: [hole], vector: v });
      expect(shape(drag.f.model, drag.id)).toEqual(want);
      const sel = setup(extra);
      sel.f.run('selection.move', { slabOpeningIds: [hole], vector: v });
      expect(shape(sel.f.model, sel.id)).toEqual(want);
      // Jeden krok Zpět vrátí celý vikýř.
      sel.f.editor.undo();
      expect(shape(sel.f.model, sel.id)).toEqual(shape(setup(extra).f.model, sel.id));
    });
  }

  it('zkušební stavby 3-8: tah za střechu vikýře posune celý vikýř, zamčená střecha se posune sama', () => {
    const grip = setup();
    grip.f.run('dormer.update', { dormerId: grip.id, along: 5700, eaveDistance: 800 });
    for (const command of ['selection.move', 'roof.move']) {
      const { f, id } = setup();
      f.run(command, { roofIds: [part(f.model, id, 'roof').id], vector: v });
      expect(shape(f.model, id)).toEqual(shape(grip.f.model, grip.id));
    }
    const own = setup();
    const roof = part(own.f.model, own.id, 'roof').id;
    own.f.run('roof.update', { roofIds: [roof], slope: 20 });
    own.f.run('roof.move', { roofIds: [roof], vector: v });
    expect(own.f.model.dormers[own.id]?.along).toBe(5000);
  });

  it(`${P}: výběr všech dílů s otvorem – vikýř se posune jednou a díly se nezamknou`, () => {
    const { f, id } = setup();
    const ids = (keys: readonly (typeof DORMER_PARTS)[number][]) => keys.map((k) => part(f.model, id, k).id);
    f.run('selection.move', {
      wallIds: ids(['front', 'cheekA', 'cheekB']),
      roofIds: ids(['roof']),
      slabOpeningIds: ids(['hole']),
      vector: v,
    });
    expect(f.model.dormers[id]).toMatchObject({ along: 5700, settings: { eaveDistance: 800 } });
    expect(DORMER_PARTS.filter((k) => part(f.model, id, k).generator?.locked)).toEqual([]);
  });

  it(`${P}: s hlavní střechou ve výběru jde vikýř se střechou, ne dvakrát`, () => {
    const { f, id, roofId } = setup();
    const x = () => Math.min(...(part(f.model, id, 'hole') as SlabOpening).outline.map((q) => q.x));
    const was = x();
    f.run('selection.move', { roofIds: [roofId], slabOpeningIds: [part(f.model, id, 'hole').id], vector: v });
    expect(x() - was).toBeCloseTo(700, 0);
    expect(f.model.dormers[id]?.along).toBe(5000);
  });

  it(`${P}: posun mimo rovinu střechy se odmítne s důvodem, nic se nezmění`, () => {
    const { f, id } = setup();
    const before = f.model;
    const r = f.editor.execute('slabOpening.move', {
      openingIds: [part(f.model, id, 'hole').id],
      vector: { x: 9000, y: 0 },
    });
    expect(!r.ok && r.error.message).toMatch(/nevychází do roviny/);
    expect(f.model).toBe(before);
  });

  it(`${P}: otvor střešního okna – slabOpening.move i selection.move posunou okno i s výškou`, () => {
    const place = () => {
      const s = setup();
      const [w] = s.f.run('roofWindow.place', {
        point: { x: 1500, y: 2000 },
        template: 'stresni-kyvne-78x118',
      });
      return { f: s.f, w: w!, was: s.f.model.slabOpenings[w!]!.roofPlace! };
    };
    const [a, b] = [place(), place()];
    a.f.run('slabOpening.move', { openingIds: [a.w], vector: { x: 300, y: 200 } });
    b.f.run('selection.move', { slabOpeningIds: [b.w], vector: { x: 300, y: 200 } });
    const now = a.f.model.slabOpenings[a.w]!.roofPlace!;
    expect(now.s - a.was.s).toBeCloseTo(300, 3);
    expect(now.sill - a.was.sill).toBeCloseTo(200, 3);
    expect(b.f.model.slabOpenings[b.w]!.roofPlace).toEqual(now);
  });
});

// Návrh docs/navrh-presah-krokve.md (P4, schváleno uživatelem 2026-12-09): nosná vrstva (krokve s TI) má
// v přesahu výchozí „jen krokve“ – izolace končí na hranici přesahu, na okapu pokračuje pás dřeva, u štítu
// jen krajní krokev (80 mm, s krovem šířka krokví krovu).
import { describe, expect, it } from 'vitest';
import { vec, type Vec2 } from '../geometry/index.ts';
import { roofCut } from '../roof/section.ts';
import { roofSolidsCut, type RoofSolid } from '../roof/solids.ts';
import { roofLayers } from '../roof/queries.ts';
import type { Roof } from '../roof/types.ts';
import { effectiveFrame } from '../section/frame.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { fixture } from '../testing/fixture.ts';
import { layerOverhang } from './clips.ts';
import { rafterMaterial } from './rafters.ts';

const P = 'navrh-presah-krokve';

/** Sedlová střecha 10 × 6 m (ref. čára = líc zdi), přesah 500, hřeben po x: okap y = 0 / 6000, štít x = 0. */
function scene(typeId = 'roof-type-tiles-240') {
  const f = fixture();
  const [id] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId,
    rect: { a: vec(0, 0), b: vec(10000, 6000) },
    shape: 'gable',
    slope: 40,
    overhang: 500,
  });
  const roof = () => f.model.elements[id!] as Roof;
  const at = (layer: number, q: Vec2): RoofSolid[] =>
    roofSolidsCut(f.model, roof()).filter((s) => s.layer === layer && pointInPolygon(q, s.top));
  const wood = () => rafterMaterial(f.model, roofLayers(f.model, roof())[2]);
  return { f, roof, at, wood };
}

describe(P, () => {
  it(`${P} 1: auto – nad nosnou pokračuje, nosná jen krokve, pod nosnou končí (R1, R2, R3)`, () => {
    for (const [typeId, core] of [
      ['roof-type-tiles-240', 2],
      ['roof-type-sheet-180', 2],
      ['roof-type-cold-160', 0],
    ] as const) {
      const { f, roof } = scene(typeId);
      const layers = roofLayers(f.model, roof());
      const want = layers.map((_, i) => (i < core ? 'stop' : i === core ? 'rafters' : 'continue'));
      expect(layers.map((_, i) => layerOverhang(layers, i))).toEqual(want);
    }
  });

  it(`${P} 2: okap – v přesahu jsou všechny vrstvy od krokví po krytinu (bez mezery nad podbitím)`, () => {
    const { at } = scene();
    const q = vec(5000, -250);
    for (const layer of [2, 3, 4, 5, 6]) expect(at(layer, q), `vrstva ${layer}`).toHaveLength(1);
    for (const layer of [0, 1]) expect(at(layer, q)).toHaveLength(0);
    // Izolace (původní materiál nosné vrstvy) končí na hranici přesahu: nad domem bez dílu krokví.
    const inside = at(2, vec(5000, 250));
    expect(inside.map((s) => s.rafter)).toEqual([undefined]);
  });

  it(`${P} 3: okap – materiál krokví v přesahu je Dřevo, vlastní materiál má přednost`, () => {
    const { f, at, wood } = scene();
    const q = vec(5000, -250);
    expect(f.model.materials[wood()]?.name).toBe('Dřevo');
    expect(at(2, q)[0]).toMatchObject({ materialId: wood(), rafter: 'eave' });
    const own = Object.values(f.model.materials).find((m) => m.name === 'Pojistná hydroizolace')!.id;
    f.run('roofType.setLayerOverhang', {
      typeId: 'roof-type-tiles-240',
      layerIndex: 2,
      overhang: 'rafters',
      materialId: own,
    });
    expect(at(2, q)[0]?.materialId).toBe(own);
  });

  it(`${P} 4: štít – jen krajní krokev 80 mm u čela, s krovem šířka typu krokví krovu`, () => {
    const { f, roof, at } = scene();
    // Čelo přesahu štítu x = −500; mezi krokví a zdí dutina.
    expect(at(2, vec(-460, 3000))[0]).toMatchObject({ rafter: 'gable' });
    expect(at(2, vec(-400, 3000))).toHaveLength(0);
    expect(at(2, vec(-250, 3000))).toHaveLength(0);
    expect(at(3, vec(-250, 3000))).toHaveLength(1);
    f.run('roofType.setOverhang', { typeId: 'roof-type-tiles-240', rafterWidth: 120 });
    expect(at(2, vec(-400, 3000))).toHaveLength(1);
    f.run('roofFrame.create', { roofId: roof().id });
    const frame = Object.values(f.model.roofFrames).find((x) => x.roofId === roof().id)!;
    const w = f.model.beamTypes[frame.settings.rafterTypeId]!.width;
    expect(at(2, vec(-500 + w - 5, 3000))).toHaveLength(1);
    expect(at(2, vec(-500 + w + 5, 3000))).toHaveLength(0);
  });

  it(`${P} 6 a 7: řez okapem – izolace končí v hranici přesahu, v přesahu pás dřeva (i s krovem)`, () => {
    const { f, roof, wood } = scene();
    const [sid] = f.run('section.create', { start: vec(5000, -2500), end: vec(5000, 8500) });
    const check = () => {
      const frame = effectiveFrame(f.model.sectionPresets, f.model.sections[sid!]!);
      const cut = roofCut(f.model, roof(), frame, null);
      const us = (p: (typeof cut)[number]) => p.shapes.flatMap((s) => s.outer.map((q) => q.x));
      const insul = roofLayers(f.model, roof())[2]!.materialId;
      // u = y + 2500: hranice přesahu (líc zdi) u = 2500 a 8500, čelo okapu u = 2000 a 9000.
      for (const p of cut.filter((x) => x.materialId === insul)) {
        expect(Math.min(...us(p))).toBeGreaterThan(2499);
        expect(Math.max(...us(p))).toBeLessThan(8501);
      }
      const rafters = cut.filter((x) => x.materialId === wood() && x.band.sideB > 150);
      expect(rafters.length).toBeGreaterThanOrEqual(2);
      expect(Math.min(...rafters.flatMap(us))).toBeLessThan(2100);
    };
    check();
    f.run('roofFrame.create', { roofId: roof().id });
    check();
  });
});

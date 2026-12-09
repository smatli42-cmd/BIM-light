// Pokyn uživatele 2026-12-01 (návrh docs/navrh-presah-strechy.md, schváleno P1 + P2): přesah střechy jen
// z části skladby – izolace a spodní vrstvy končí u líce zdi, do přesahu okapu i štítu jdou jen vrstvy nad
// krokvemi a podbití.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { roofSolidsCut } from '../roof/solids.ts';
import type { Roof } from '../roof/types.ts';
import { fixture } from '../testing/fixture.ts';
import { roofSoffits } from './soffit.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { tagLayout } from '../composition-tag/content.ts';

const P = 'pokyn uživatele 2026-12-01 / přesah střechy';

/** Sedlová střecha R1 10 × 6 m (ref. čára = líc zdi), přesah okapu i štítu 500, hřeben po x. */
function scene() {
  const f = fixture();
  const [id] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId: 'roof-type-tiles-240',
    rect: { a: vec(0, 0), b: vec(10000, 6000) },
    shape: 'gable',
    slope: 40,
    overhang: 500,
  });
  const roof = () => f.model.elements[id!] as Roof;
  return { f, roof };
}

const span = (pts: readonly { x: number; y: number }[]) => ({
  x0: Math.min(...pts.map((p) => p.x)),
  x1: Math.max(...pts.map((p) => p.x)),
  y0: Math.min(...pts.map((p) => p.y)),
  y1: Math.max(...pts.map((p) => p.y)),
});

describe(P, () => {
  it(`${P}: izolace krokví, parozábrana a SDK končí v líci zdi (okap i štít), krytina jde do přesahu 500`, () => {
    const { f, roof } = scene();
    // Krokve v přesahu (P4, rafters.test.ts) jsou zvláštní díly – tady jen původní materiál vrstvy.
    const solids = roofSolidsCut(f.model, roof()).filter((s) => !s.rafter);
    const of = (layer: number) =>
      span(solids.filter((s) => s.layer === layer).flatMap((s) => [...s.bottom, ...s.top]));
    for (const layer of [0, 1, 2]) {
      const s = of(layer);
      expect(s.x0).toBeGreaterThanOrEqual(-0.5);
      expect(s.x1).toBeLessThanOrEqual(10000.5);
      expect(s.y0).toBeGreaterThanOrEqual(-0.5);
      expect(s.y1).toBeLessThanOrEqual(6000.5);
    }
    const tiles = of(6);
    expect(tiles.x0).toBeLessThan(-450);
    expect(tiles.y0).toBeLessThan(-450);
  });

  it(`${P}: podbití okapu a štítu (prkna 20 mm) jen v přesahu, roh patří okapu`, () => {
    const { f, roof } = scene();
    f.run('roofType.setOverhang', { typeId: 'roof-type-tiles-240', eave: {}, gable: {} });
    const soffits = roofSoffits(f.model, roof());
    const eave = soffits.filter((s) => s.soffit === 'eave');
    const gable = soffits.filter((s) => s.soffit === 'gable');
    expect(eave).toHaveLength(2);
    expect(gable).toHaveLength(4);
    for (const s of eave) {
      const b = span(s.top);
      expect(b.y1 <= 0.5 || b.y0 >= 5999.5).toBe(true);
    }
    for (const s of gable) {
      const b = span(s.top);
      expect(b.x1 <= 0.5 || b.x0 >= 9999.5).toBe(true);
      expect(b.y0).toBeGreaterThanOrEqual(-0.5);
    }
  });

  it(`${P}: vrstva „pokračuje“ do přesahu jde, vodorovné podbití okapu leží ve výšce okapu`, () => {
    const { f, roof } = scene();
    f.run('roofType.setLayerOverhang', {
      typeId: 'roof-type-tiles-240',
      layerIndex: 2,
      overhang: 'continue',
    });
    const rafters = roofSolidsCut(f.model, roof()).filter((s) => s.layer === 2);
    expect(Math.min(...rafters.flatMap((s) => s.top.map((p) => p.y)))).toBeLessThan(-400);
    f.run('roofType.setOverhang', { typeId: 'roof-type-tiles-240', eave: { placement: 'horizontal' } });
    expect(roofSoffits(f.model, roof()).every((s) => s.soffit === 'eave')).toBe(true);
    const eave = roofSoffits(f.model, roof()).filter((s) => s.soffit === 'eave');
    const zs = eave.flatMap((s) => s.top.map((p) => Math.round(p.z)));
    expect(new Set(zs).size).toBe(1);
    f.run('roofType.setOverhang', { typeId: 'roof-type-tiles-240', eave: null, gable: null });
    expect(roofSoffits(f.model, roof())).toHaveLength(0);
  });

  it(`${P} / presah-strechy: popis skladby v přesahu okapu ukáže jen vrstvy, které do přesahu jdou`, () => {
    const m = buildSample(findSample('presah-strechy')!, sequentialIds());
    const s = Object.values(m.sections).find((x) => x.name === 'Řez okapy')!;
    const names = Object.values(m.compositionTags)
      .filter((t) => t.sectionId === s.id)
      .map((t) => tagLayout(m, s, t)?.layers.map((l) => l.material) ?? []);
    expect(names.map((n) => n.length).sort()).toEqual([5, 7]);
    // navrh-presah-krokve 5: v přesahu okapu krokve – Dřevo místo izolace.
    expect(names.find((n) => n.length === 5)).toEqual([
      'Krytina pálená',
      'Dřevo',
      'Dřevo',
      'Pojistná hydroizolace',
      'Krokve – Dřevo',
    ]);
    // navrh-presah-krokve 5: v přesahu štítu krajní krokev a dutina.
    const g = Object.values(m.sections).find((x) => x.name === 'Řez štíty')!;
    const gable = Object.values(m.compositionTags)
      .filter((t) => t.sectionId === g.id)
      .map((t) => tagLayout(m, g, t)?.lines.at(-1));
    expect(gable).toEqual(['Krajní krokev 80 – Dřevo / dutina tl. 200 mm']);
  });
});

describe('fronta-pripominek PR1209-2: kreslí se jen vrstvy ze skladby typu', () => {
  it('fronta-pripominek PR1209-2: jednovrstvá kopie typu z knihovny nemá podbití ani jinou vrstvu navíc', () => {
    const f = fixture();
    const [typeId] = f.run('roofType.duplicate', { typeId: 'roof-type-tiles-240', ownComposition: true });
    for (let i = 0; i < 6; i++) f.run('roofType.removeLayer', { typeId, layerIndex: 0 });
    const [id] = f.run('roof.create', {
      storeyId: f.storeyId,
      typeId,
      rect: { a: vec(0, 0), b: vec(10000, 6000) },
      shape: 'gable',
      slope: 40,
      overhang: 500,
    });
    const roof = f.model.elements[id!] as Roof;
    expect(roofSoffits(f.model, roof)).toHaveLength(0);
    expect(new Set(roofSolidsCut(f.model, roof).map((s) => s.layer))).toEqual(new Set([0]));
  });

  it('fronta-pripominek PR1209-2: typy střech nového projektu jsou bez podbití (zapíná se v typu)', () => {
    const f = fixture();
    const types = Object.values(f.model.roofTypes);
    expect(types.length).toBeGreaterThan(0);
    for (const t of types) expect(t.overhang?.eave ?? null).toBeNull();
    for (const t of types) expect(t.overhang?.gable ?? null).toBeNull();
  });
});

// Fronta připomínek PR1209-2 (2026-12-10): kreslí se jen vrstvy ze skladby typu. Pás dřeva v přesahu
// (navrh-presah-krokve, P4) vzniká jen z nosné vrstvy krokví (dřevo, krokve s izolací), nad kterou je další
// vrstva; jednovrstvá střecha jde do přesahu celá, nosná vrstva z jiného materiálu nikdy nezmění materiál.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { roofLayers } from '../roof/queries.ts';
import { roofSolidsCut } from '../roof/solids.ts';
import type { Roof } from '../roof/types.ts';
import { fixture } from '../testing/fixture.ts';
import { layerOverhang } from './clips.ts';

const P = 'fronta-pripominek PR1209-2';

/** Kopie R1 s vlastní skladbou z vrstev [název materiálu, tloušťka, funkce] odspodu; střecha s přesahem 500. */
function scene(layers: readonly (readonly [string, number, string])[]) {
  const f = fixture();
  const mat = (name: string) => Object.values(f.model.materials).find((m) => m.name === name)!.id;
  const [typeId] = f.run('roofType.duplicate', { typeId: 'roof-type-tiles-240', ownComposition: true });
  for (const [name, thickness, fn] of layers)
    f.run('roofType.addLayer', { typeId, layer: { materialId: mat(name), thickness, function: fn } });
  for (let i = 0; i < 7; i++) f.run('roofType.removeLayer', { typeId, layerIndex: 0 });
  const [id] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId,
    rect: { a: vec(0, 0), b: vec(10000, 6000) },
    shape: 'gable',
    slope: 40,
    overhang: 500,
  });
  const roof = () => f.model.elements[id!] as Roof;
  const solids = () => roofSolidsCut(f.model, roof());
  const own = () => new Set(roofLayers(f.model, roof()).map((l) => l.materialId as Id));
  return { f, roof, solids, own, mat, typeId: typeId! };
}

describe(P, () => {
  it(`${P}: jednovrstvá střecha (železobeton) jde do přesahu celá, bez pásu dřeva`, () => {
    const { solids, own } = scene([['Železobeton', 200, 'core']]);
    const s = solids();
    expect(s.every((x) => !x.rafter && own().has(x.materialId))).toBe(true);
    expect(Math.min(...s.flatMap((x) => x.top.map((p) => p.y)))).toBeLessThan(-400);
  });

  it(`${P}: jednovrstvá dřevěná deska jde do přesahu celá (u štítu žádná dutina)`, () => {
    const { solids, f, roof } = scene([['Dřevo', 160, 'core']]);
    const layers = roofLayers(f.model, roof());
    expect(layerOverhang(layers, 0, f.model.materials)).not.toBe('rafters');
    expect(solids().every((x) => !x.rafter)).toBe(true);
    expect(Math.min(...solids().flatMap((x) => x.top.map((p) => p.x)))).toBeLessThan(-400);
  });

  it(`${P}: nosná vrstva z jiného materiálu než dřevo – v přesahu žádné krokve ani cizí materiál`, () => {
    const { solids, own } = scene([
      ['Železobeton', 200, 'core'],
      ['Krytina pálená', 30, 'finish'],
    ]);
    expect(solids().every((x) => !x.rafter && own().has(x.materialId))).toBe(true);
  });

  it(`${P}: ruční „jen krokve“ u jednovrstvé skladby nic neořízne (žádný pás ani dutina u štítu)`, () => {
    const { solids, f, typeId } = scene([['Dřevo', 160, 'core']]);
    f.run('roofType.setLayerOverhang', { typeId, layerIndex: 0, overhang: 'rafters' });
    expect(solids().every((x) => !x.rafter)).toBe(true);
    expect(Math.min(...solids().flatMap((x) => x.top.map((p) => p.x)))).toBeLessThan(-400);
  });

  it(`${P}: ani volba „jen krokve“ nezmění materiál nosné vrstvy, která není dřevo ani krokve s izolací`, () => {
    const { solids, own, f, typeId } = scene([
      ['Železobeton', 200, 'core'],
      ['Krytina pálená', 30, 'finish'],
    ]);
    f.run('roofType.setLayerOverhang', { typeId, layerIndex: 0, overhang: 'rafters' });
    expect(solids().some((x) => x.rafter)).toBe(true);
    expect(solids().every((x) => own().has(x.materialId))).toBe(true);
  });

  it(`${P}: dřevěná nosná vrstva pod krytinou – pás v přesahu z jejího materiálu`, () => {
    const { solids, own } = scene([
      ['Dřevo', 160, 'core'],
      ['Krytina pálená', 30, 'finish'],
    ]);
    const eave = solids().filter((x) => x.rafter === 'eave');
    expect(eave.length).toBeGreaterThan(0);
    expect(solids().every((x) => own().has(x.materialId))).toBe(true);
  });
});

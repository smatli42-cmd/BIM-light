// Přesah napojené střechy (pultový vikýř 3°, i odpojený od generátoru; nálezy ze skutečného projektu 30. 12. 2026):
// krokve s izolací jdou za líc zdi jen jako dřevo a „V přesahu“ u vrstvy typu platí stejně jako u hlavní střechy.
import { describe, expect, it } from 'vitest';
import { roofHoles } from '../roof/holes.ts';
import { roofGeometry } from '../roof/planes.ts';
import { roofLayers } from '../roof/queries.ts';
import { roofSolidsCut } from '../roof/solids.ts';
import type { Roof } from '../roof/types.ts';
import { fixture } from '../testing/fixture.ts';
import { roofSoffits } from './soffit.ts';
import { overhangZone } from './zone.ts';

const OVER = 555;
function scene(detach: boolean) {
  const f = fixture();
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 30, refOffset: 800 },
    rect: { a: { x: 0, y: 0 }, b: { x: 14000, y: 12000 } },
  });
  const [id = ''] = f.run('dormer.create', {
    ...{ roofId, edge: 0, along: 7000, eaveDistance: 1200, roofTo: 'slope', slope: 3, window: false },
    ...{ overhangFront: OVER, overhangSide: OVER },
  });
  const dormer = () =>
    Object.values(f.model.elements).find((e): e is Roof => e.category === 'roof' && e.id !== roofId)!;
  if (detach) f.run('dormer.detach', { dormerIds: [id] });
  return { f, dormer, roofId };
}
/** Materiály vrstvy `layer` v přesahu před čelem (y pod lícem čela) a rozsah y všech těles té vrstvy. */
function layerAt({ f, dormer }: ReturnType<typeof scene>, layer: number) {
  const roof = dormer();
  const front = Math.min(...roof.outline.map((p) => p.y));
  const solids = roofSolidsCut(f.model, roof).filter((s) => s.layer === layer);
  const y0 = (s: { bottom: readonly { y: number }[] }) => Math.min(...s.bottom.map((p) => p.y));
  return {
    front,
    before: solids.filter((s) => y0(s) < front - 1).map((s) => f.model.materials[s.materialId]?.category),
    first: Math.min(...solids.map(y0)),
  };
}

describe('nálezy z praxe 30. 12. 2026 / okap pultové střechy napojené na hlavní střechu', () => {
  it.each([false, true])(
    'krokve s izolací jsou v přesahu dřevo, podhled končí u stěny (odpojený: %s)',
    (d) => {
      const s = scene(d);
      const core = roofLayers(s.f.model, s.dormer()).findIndex((l) => l.function === 'core');
      expect(new Set(layerAt(s, core).before)).toEqual(new Set(['Dřevo']));
      expect(layerAt(s, 0).first).toBeGreaterThan(layerAt(s, 0).front - 1);
      const top = roofLayers(s.f.model, s.dormer()).length - 1;
      expect(layerAt(s, top).first).toBeCloseTo(layerAt(s, top).front - OVER, 0);
    },
  );

  it('roofType.setLayerOverhang se projeví: „pokračuje“ vrátí izolaci do okapu, „končí“ ji ukončí', () => {
    const s = scene(true);
    const roof = s.dormer();
    const core = roofLayers(s.f.model, roof).findIndex((l) => l.function === 'core');
    const set = (overhang: string) =>
      s.f.run('roofType.setLayerOverhang', { typeId: roof.typeId, layerIndex: core, overhang });
    set('continue');
    expect(layerAt(s, core).before).not.toContain('Dřevo');
    expect(layerAt(s, core).before.length).toBeGreaterThan(0);
    set('stop');
    expect(layerAt(s, core).before).toHaveLength(0);
  });

  it('napojená hrana přesah nemá: skladba dojde až k hlavní střeše a popis skladby tam čte celou', () => {
    const s = scene(true);
    const roof = s.dormer();
    const geo = roofGeometry(s.f.model, roof);
    const end = Math.max(...roofHoles(s.f.model, s.roofId)[0]!.map((p) => p.y));
    const solids = roofSolidsCut(s.f.model, roof).filter((x) => x.layer === 0);
    expect(Math.max(...solids.flatMap((x) => x.bottom.map((p) => p.y)))).toBeCloseTo(end, 0);
    expect(overhangZone(s.f.model, roof, geo, 0, { x: 7000, y: end - 100 })).toBeNull();
    const front = Math.min(...roof.outline.map((p) => p.y));
    expect(overhangZone(s.f.model, roof, geo, 0, { x: 7000, y: front - 100 })?.kind).toBe('eave');
  });

  it('podbití typu je i pod přesahem vikýře, a jen nad krytinou hlavní střechy', () => {
    const s = scene(true);
    const roof = s.dormer();
    const materialId = Object.values(s.f.model.materials).find((m) => m.category === 'Dřevo')!.id;
    const board = { materialId, thickness: 20 };
    s.f.run('roofType.setOverhang', { typeId: roof.typeId, eave: board, gable: board });
    const main = s.f.model.elements[s.roofId] as Roof;
    const solids = roofSoffits(s.f.model, s.dormer());
    expect(new Set(solids.map((x) => x.soffit))).toEqual(new Set(['eave', 'gable']));
    const top = (y: number) => 800 + (y + 311 / Math.sin(Math.PI / 6)) * Math.tan(Math.PI / 6);
    expect(main.refOffset).toBe(800);
    for (const p of solids.flatMap((x) => x.top)) expect(p.z).toBeGreaterThan(top(p.y) - 1);
  });
});

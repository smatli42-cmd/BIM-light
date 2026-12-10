// Hlášení uživatele 2026-11-28: „testovací objekty s krovy mají připojenou stěnu ke střeše, a tím pádem je
// pozednice ve stěně“. Stěna připojená ke střeše se zastaví i o vodorovné trámy krovu, které na ní leží
// (pozednice, vaznice na zdi) – Archicad „oříznout k prvku“, tesařská praxe: pozednice leží na koruně zdi.
import { describe, expect, it } from 'vitest';
import { beamSolid } from '../beam/geometry.ts';
import type { Beam } from '../beam/types.ts';
import { wallRoofTop } from '../queries/wall-roof.ts';
import { fixture, room } from '../testing/fixture.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { findRoof } from '../roof/queries.ts';
import { roofLayerUnderside, zAt } from './underside.ts';

/** Dům 10 × 6 m (Zdivo 300 ven), nadezdívka 1000, sedlová 40°, okapové zdi nahoře a dole připojené. */
function house() {
  const f = fixture();
  const walls = room(f, 10000, 6000);
  f.run('wall.setHeight', {
    wallIds: walls,
    height: { baseOffset: 0, top: { kind: 'height', value: 1000 } },
  });
  const [roofId] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId: 'roof-type-tiles-240',
    rect: { a: { x: -300, y: -300 }, b: { x: 10300, y: 6300 } },
    shape: 'gable',
    slope: 40,
    refOffset: 1000,
  });
  const [left, top, right, bottom] = walls as [string, string, string, string];
  f.run('wall.attachRoof', { wallIds: walls, roofId });
  return { f, left, top, right, bottom, roofId: roofId as string };
}

/** Pozednice po okapové zdi nahoře (y = 6000…6300), horní líc 1000, osa ve středu zdi. */
function wallplate(f: ReturnType<typeof house>['f'], y = 6150, z = 1000) {
  const [id] = f.run('beam.create', {
    storeyId: f.storeyId,
    role: 'wallplate',
    vAlign: 'top',
    start: { x: -300, y, z },
    end: { x: 10300, y, z },
  });
  const beam = f.model.elements[id as string] as Beam;
  const zs = beamSolid(f.model, beam)
    .faces.flat()
    .map((p) => p.z);
  return { id: id as string, bottom: Math.min(...zs) };
}

describe('hlášení uživatele 2026-11-28 / pozednice: stěna připojená ke střeše končí pod trámem, který na ní leží', () => {
  it('okapová zeď (nadezdívka) končí pod pozednicí v celé tloušťce – koruna zdi je pod pozednicí rovná', () => {
    const { f, top } = house();
    const plate = wallplate(f);
    expect(plate.bottom).toBeLessThan(1000);
    const h = wallHeight(f.model, f.wall(top));
    expect(h.roofTop?.min).toBeCloseTo(plate.bottom, 3);
    expect(h.roofTop?.max).toBeCloseTo(plate.bottom, 3);
  });

  it('kratší pozednice: mimo její délku zeď dál sahá ke spodnímu líci střechy', () => {
    const { f, top, roofId } = house();
    const before = wallHeight(f.model, f.wall(top));
    const [id] = f.run('beam.create', {
      storeyId: f.storeyId,
      role: 'wallplate',
      vAlign: 'top',
      start: { x: 2000, y: 6150, z: 1000 },
      end: { x: 8000, y: 6150, z: 1000 },
    });
    const zs = beamSolid(f.model, f.model.elements[id as string] as Beam)
      .faces.flat()
      .map((p) => p.z);
    const h = wallHeight(f.model, f.wall(top));
    expect(h.roofTop?.min).toBeCloseTo(Math.min(...zs), 3);
    expect(h.roofTop?.max).toBeCloseTo(before.roofTop?.max ?? 0, 3);
    // Obvodová zeď dojde ke spodnímu líci krokví (vrstva 2), ne pod SDK (fronta-pripominek PR1209-3).
    const roof = findRoof(f.model, roofId);
    const faces = roof ? roofLayerUnderside(f.model, roof, 2) : [];
    const under = Math.min(...faces.map((p) => zAt(p, { x: 5000, y: 6000 })));
    expect(h.roofTop?.max).toBeCloseTo(under, 3);
  });

  it('dotaz wall.roofTop: profil osou okapové zdi pod pozednicí je rovný ve výšce spodního líce pozednice', () => {
    const { f, top } = house();
    const plate = wallplate(f);
    const row = (
      wallRoofTop.run(f.model, { wallIds: [top] }) as { profile: { z: number }[]; minTop: number }[]
    )[0];
    expect(row?.minTop).toBeCloseTo(plate.bottom, 0);
    for (const p of row?.profile ?? []) expect(p.z).toBeCloseTo(plate.bottom, 0);
  });

  it('pozednice mimo zeď, ani zeď bez vazby na střechu se nemění; štítová zeď ji nepotká', () => {
    const { f, top, bottom, left } = house();
    const gable = wallHeight(f.model, f.wall(left)).roofTop;
    const eave = wallHeight(f.model, f.wall(bottom)).roofTop;
    wallplate(f);
    // Spodní okapová zeď (y = −300…0) a štítová zeď vlevo pozednici nahoře nepotkají.
    expect(wallHeight(f.model, f.wall(bottom)).roofTop).toEqual(eave);
    expect(wallHeight(f.model, f.wall(left)).roofTop?.max).toBeCloseTo(gable?.max ?? 0, 3);
    f.run('wall.detachRoof', { wallIds: [top] });
    const h = wallHeight(f.model, f.wall(top));
    expect([h.roofTop, h.top]).toEqual([null, 1000]);
  });

  it('trám nad zdí výš než střecha nad ní (nad hřebenem) zeď neořízne', () => {
    const { f, top } = house();
    const before = wallHeight(f.model, f.wall(top)).roofTop;
    wallplate(f, 6150, 9000);
    expect(wallHeight(f.model, f.wall(top)).roofTop).toEqual(before);
  });
});

describe('hlášení uživatele 2026-11-28 / odpojení: volba Vršek „Nespojeno“ u stěny připojené ke střeše ji odpojí', () => {
  it('wall.setHeight s detachRoof: vazba na střechu zmizí, vršek = pevná výška; bez detachRoof zůstane', () => {
    const { f, top } = house();
    const height = { baseOffset: 0, top: { kind: 'height', value: 1200 } };
    f.run('wall.setHeight', { wallIds: [top], height });
    expect(f.wall(top).roofAttach).toBeDefined();
    f.run('wall.setHeight', { wallIds: [top], height, detachRoof: true });
    const h = wallHeight(f.model, f.wall(top));
    expect([f.wall(top).roofAttach, h.roofTop, h.top]).toEqual([undefined, null, 1200]);
  });

  it('wall.attachTop s detachRoof: vršek k desce místo ke střeše', () => {
    const { f, top } = house();
    f.run('slab.create', {
      storeyId: f.storeyId,
      typeId: Object.values(f.model.slabTypes).find((t) => t.name === 'ŽB strop 250')?.id,
      rect: { a: { x: -300, y: -300 }, b: { x: 10300, y: 6300 } },
      topOffset: 2500,
    });
    f.run('wall.attachTop', { wallIds: [top], detachRoof: true });
    expect([f.wall(top).roofAttach, f.wall(top).height.top.kind]).toEqual([undefined, 'slab']);
  });
});

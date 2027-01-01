// Hlášení uživatele 2026-11-28: „testovací objekty s krovy mají připojenou stěnu ke střeše, a tím pádem je
// pozednice ve stěně“. Stěna připojená ke střeše se zastaví i o vodorovné trámy krovu, které na ní leží
// (pozednice, vaznice na zdi) – Archicad „oříznout k prvku“, tesařská praxe: pozednice leží na koruně zdi.
// Rozhodnutí uživatele 2026-12-22 („Ano, dotáhnout“, DP-16): rovná je jen část přímo pod pozednicí, vrstvy zdi
// vedle ní pokračují k šikmině. Od 1. 1. 2027 je to volba „nosná vrstva ke sklonu“ (`slope`), výchozí je koruna
// zdiva rovně v celé šířce (plate-zone.test.ts).
import { describe, expect, it } from 'vitest';
import { beamSolid } from '../beam/geometry.ts';
import type { Beam } from '../beam/types.ts';
import { wallRoofTop } from '../queries/wall-roof.ts';
import { fixture, room, type Fixture } from '../testing/fixture.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { findRoof } from '../roof/queries.ts';
import { roofLayerUnderside, zAt } from './underside.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { wallQuantities } from '../schedule/quantities.ts';
import { crownAtGable, wallFootprint, wallLayerPrisms } from './attach.ts';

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
function wallplate(f: Fixture, y = 6150, z = 1000, [x0, x1] = [-300, 10300]) {
  const [id] = f.run('beam.create', {
    storeyId: f.storeyId,
    role: 'wallplate',
    vAlign: 'top',
    start: { x: x0 as number, y, z },
    end: { x: x1 as number, y, z },
  });
  const beam = f.model.elements[id as string] as Beam;
  const zs = beamSolid(f.model, beam)
    .faces.flat()
    .map((p) => p.z);
  return { id: id as string, bottom: Math.min(...zs) };
}

/** Nosná vrstva vedle pozednice ke sklonu (podoba DP-16). */
const slope = (f: Fixture, id: string) => f.run('wall.setPlateDetail', { wallIds: [id], core: 'slope' });

/** Hranoly celé stěny od výšky `from` (výchozí spodek stěny). */
function prismsOf(f: Fixture, id: string, from?: number) {
  const w = f.wall(id);
  const h = wallHeight(f.model, w);
  return wallLayerPrisms(f.model, w, [wallFootprint(f.model, w)], from ?? h.bottom, h.flatTop) ?? [];
}

/** Vršek stěny v bodě (x, y) půdorysu; −∞ = stěna tam není. */
function topsAcross(f: Fixture, id: string, from?: number) {
  const prisms = prismsOf(f, id, from);
  return (y: number, x = 5000) =>
    Math.max(...prisms.filter((p) => pointInPolygon({ x, y }, p.polygon)).map((p) => zAt(p.top, { x, y })));
}

describe('hlášení uživatele 2026-11-28 / pozednice: stěna připojená ke střeše končí pod trámem, který na ní leží', () => {
  it('uživatel 2026-12-22 „Ano, dotáhnout“ (DP-16): rovná je jen koruna přímo pod pozednicí, vedle ní jde zeď k šikmině', () => {
    const { f, top } = house();
    const free = topsAcross(f, top);
    const plate = wallplate(f);
    slope(f, top);
    const cut = topsAcross(f, top);
    // Pozednice 140 uprostřed zdi 300 (y = 6080…6220): pod ní rovně, z obou stran jako bez pozednice.
    for (const y of [6085, 6150, 6215]) expect(cut(y)).toBeCloseTo(plate.bottom, 3);
    for (const y of [6005, 6075, 6225, 6295]) {
      expect(cut(y), `y = ${y}`).toBeCloseTo(free(y), 3);
      expect(cut(y)).toBeGreaterThan(plate.bottom + 50);
    }
    const h = wallHeight(f.model, f.wall(top));
    expect(h.roofTop?.min).toBeCloseTo(plate.bottom, 3);
  });

  it('pozednice u líce zdi: rovná koruna u líce, zbytek tloušťky k šikmině; žádný tenký proužek u líce', () => {
    const { f, top } = house();
    const free = topsAcross(f, top);
    const plate = wallplate(f, 6230);
    slope(f, top);
    const cut = topsAcross(f, top);
    expect(cut(6295)).toBeCloseTo(plate.bottom, 3);
    expect(cut(6165)).toBeCloseTo(plate.bottom, 3);
    expect(cut(6100)).toBeCloseTo(free(6100), 3);
    expect(prismsOf(f, top)).toHaveLength(2);
  });

  it('pozednice přes celou tloušťku zdi: koruna rovná v celé tloušťce jako dřív', () => {
    const { f, top } = house();
    const ys = [6070, 6150, 6230];
    const bottoms = ys.map((y) => wallplate(f, y).bottom);
    const h = wallHeight(f.model, f.wall(top));
    expect(h.roofTop?.min).toBeCloseTo(Math.min(...bottoms), 3);
    // Nad pozednicemi je výplň až ke krokvím.
    expect(h.roofTop?.max).toBeGreaterThan(1000);
    expect(topsAcross(f, top)(6020)).toBeCloseTo(Math.min(...bottoms), 3);
    slope(f, top);
    expect(wallHeight(f.model, f.wall(top)).roofTop?.max).toBeCloseTo(Math.min(...bottoms), 3);
  });

  it('pozednice kratší než zeď uprostřed tloušťky: zeď trámem neprochází ani v pásu nad jeho spodkem', () => {
    const { f, top } = house();
    const free = topsAcross(f, top);
    const plate = wallplate(f, 6150, 1000, [2000, 8000]);
    slope(f, top);
    const cut = topsAcross(f, top);
    expect(cut(6150)).toBeCloseTo(plate.bottom, 3);
    expect(cut(6150, 1000)).toBeCloseTo(free(6150, 1000), 3);
    expect(cut(6020)).toBeCloseTo(free(6020), 3);
    // Pás tělesa (3D), který začíná nad spodkem pozednice, v místě trámu chybí.
    expect(topsAcross(f, top, plate.bottom + 20)(6150)).toBe(-Infinity);
    expect(topsAcross(f, top, plate.bottom + 20)(6020)).toBeCloseTo(free(6020), 3);
  });

  it('tenká vrstva (fólie 0,2 mm) vedle pozednice nezmizí', () => {
    const { f, top } = house();
    wallplate(f);
    const w = f.wall(top);
    const film = [{ x: 0, y: 6000 }, { x: 10000, y: 6000 }, { x: 10000, y: 6000.2 }, { x: 0, y: 6000.2 }]; // prettier-ignore
    const prisms = wallLayerPrisms(f.model, w, [film], 0, 1000) ?? [];
    expect(prisms).toHaveLength(1);
  });

  it.each([0, 17, 33.3])(
    'natočený dům (%s°): pozednice o štít drží korunu pod trámem po celé délce',
    (deg) => {
      const [cos, sin] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
      const at = (x: number, y: number) => ({ x: x * cos - y * sin, y: x * sin + y * cos });
      const f = fixture();
      const t = f.type('Zdivo 300');
      const height = (value: number) => ({ baseStoreyId: f.storeyId, baseOffset: 0, top: { kind: 'height', value } }); // prettier-ignore
      const eave = f.line(at(5000, 0), at(0, 0), { typeId: t, height: height(1000) });
      const gable = f.line(at(0, 0), at(0, 5000), {
        ...{ typeId: t, height: height(6000) },
        connections: [{ end: 'start', wallId: eave, at: 'ATEND' }],
      });
      const [roofId = ''] = f.run('roof.create', {
        ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', refOffset: 1200 },
        outline: [at(-600, -600), at(5600, -600), at(5600, 5600), at(-600, 5600)],
        edges: [{ kind: 'slope', slope: 40, overhang: 0 }, { kind: 'gable', slope: 40, overhang: 0 }, { kind: 'slope', slope: 40, overhang: 0 }, { kind: 'gable', slope: 40, overhang: 0 }], // prettier-ignore
      });
      f.run('wall.attachRoof', { wallIds: [eave], roofId });
      f.run('beam.onWall', { wallIds: [eave], align: 'center' });
      const beam = Object.values(f.model.elements).find((e) => e.category === 'beam') as Beam;
      const pts = beamSolid(f.model, beam).faces.flat();
      const bottom = Math.min(...pts.map((p) => p.z));
      expect(crownAtGable(f.model, f.wall(eave), gable)).toBeCloseTo(bottom, 1);
      const prisms = prismsOf(f, eave);
      const topOf = (q: { x: number; y: number }) =>
        Math.max(...prisms.filter((p) => pointInPolygon(q, p.polygon)).map((p) => zAt(p.top, q)));
      // Pod trámem rovně po celé délce.
      for (const x of [5, 500, 2500]) expect(topOf(at(x, -150)), `x = ${x}`).toBeCloseTo(bottom, 1);
      expect(topOf(at(2500, -20))).toBeCloseTo(bottom, 1);
    },
  );

  it('objem ve výkazu = zeď bez pozednice minus prostor nad spodkem trámu, s výplní jen minus trám', () => {
    const { f, top } = house();
    const volume = () => wallQuantities(f.model, f.wall(top), 0).volume;
    const before = volume();
    const free = topsAcross(f, top);
    const plate = wallplate(f, 6150, 1000, [2000, 8000]);
    expect(before - volume()).toBeCloseTo((6000 * 140 * 140) / 1e9, 4);
    slope(f, top);
    const gone = (6000 * 140 * (free(6150) - plate.bottom)) / 1e9;
    expect(before - volume()).toBeCloseTo(gone, 4);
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

// Testovací scéna terénu (navrh-teren, etapa T1a): dům se sedlovou střechou na vymyšleném kopci, tři vymyšlené
// parcely, natočení 34° a ±0,000 = 250,200 podle makety. Žádné skutečné místo, výšky spočítá vzorec.
import { vec } from '../geometry/index.ts';
import { placedAt } from '../terrain/index.ts';
import type { Sample, SampleContext } from './types.ts';

/** Jihozápadní bod sítě (m S-JTSK); vymyšlené místo. */
const [E0, N0] = [-700_100, -1_060_100];
const SIDE = 101;
const STEP = 2;

/** Výška vymyšleného kopce (m Bpv): svah asi 13 % k severozápadu s mírnými vlnami. */
const height = (x: number, y: number) =>
  250.2 +
  0.09 * (x - 100) -
  0.09 * (y - 100) +
  1.6 * Math.sin(x / 31) * Math.cos(y / 27) -
  1.6 * Math.sin(100 / 31) * Math.cos(100 / 27);

const elevations = () =>
  Array.from({ length: SIDE * SIDE }, (_, i) => {
    const z = height((i % SIDE) * STEP, Math.floor(i / SIDE) * STEP);
    return Math.round(z * 100) / 100;
  });

const parcel = (number: string, areaM2: number, pts: readonly (readonly [number, number])[]) => ({
  number,
  cadastre: 999_999,
  areaM2,
  rings: [pts.map(([x, y]) => [E0 + x, N0 + y])],
});

/** Dům 11 × 8 m se sedlovou střechou uprostřed kopce. */
function hillHouse(c: SampleContext) {
  const typeId = Object.values(c.model.roofTypes).find((t) => t.name === 'Šikmá střecha, pálená krytina')?.id;
  const wallIds = c.run('wall.rectangle', {
    storeyId: c.storeyId,
    typeId: c.type('Zdivo 300'),
    a: vec(0, 0),
    b: vec(11000, 8000),
  });
  c.run('slab.create', {
    storeyId: c.storeyId,
    typeId: c.slabType('ŽB strop 250'),
    rect: { a: vec(0, 0), b: vec(11000, 8000) },
    topOffset: 0,
  });
  c.run('roof.create', {
    storeyId: c.storeyId,
    typeId,
    shape: 'gable',
    slope: 40,
    refOffset: 3000,
    rect: { a: vec(0, 0), b: vec(11000, 8000) },
  });
  c.run('wall.attachRoof', { wallIds: [wallIds[1], wallIds[3]] });
  // Střed domu leží uprostřed sítě.
  const georef = placedAt(
    { ...c.model.project.georef, rotationDeg: 34, elevationBpv: 250.2 },
    vec(5500, 4000),
    [E0 + 100, N0 + 100],
  );
  c.run('terrain.create', {
    grid: { x0: E0, y0: N0, step: STEP, cols: SIDE, rows: SIDE, elevations: elevations(), origin: 'other', fetched: '2026-12-23' }, // prettier-ignore
    georef,
    parcels: [
      parcel('12/3', 2720, [[72, 74], [140, 82], [134, 124], [68, 114]]), // prettier-ignore
      parcel('12/4', 2500, [[140, 82], [198, 88], [198, 134], [134, 124]]), // prettier-ignore
      parcel('12/1', 4300, [[2, 66], [72, 74], [68, 114], [2, 104]]), // prettier-ignore
    ],
  });
}

export const TERRAIN_SCENE: Sample = {
  key: 'teren',
  title: 'Terén – dům ve svahu, vrstevnice a parcely ve 3D',
  kind: 'scena',
  date: '2026-12-23',
  description:
    'Vymyšlený kopec 200 × 200 m. Otevři 3D (Obsah › 3D): terén má pod domem místo pro stavbu. Klik na terén ho vybere: ' +
    'info box Terén zapíná vrstevnice a parcely, volí okolí 10 až 100 m nebo celý terén a mění ±0,000 (terén ' +
    'se posune, dům stojí). Del terén smaže, Ctrl+Z ho vrátí. Pak zkus paletu › Terén: napiš „Riegrovy sady, ' +
    'Praha“, Enter, posuň rámeček a dej Stáhnout a pokračovat.',
  build: hillHouse,
};

/** Sklep pod celým domem na základových pasech. */
function cellar(c: SampleContext) {
  const buildingId = c.model.storeys[c.storeyId]?.buildingId;
  const [storeyId] = c.run('storey.create', { buildingId, name: '1.PP', elevation: -2700, height: 2700 });
  const typeId = c.type('Zdivo 300');
  c.run('wall.rectangle', { storeyId, typeId, a: vec(0, 0), b: vec(11_000, 8000) });
  c.run('foundation.createUnderWalls', { storeyId, typeId: 'strip-600-blocks', bottom: -900 });
}

/** Tentýž kopec se sklepem: vrstevnice v půdorysu, terén v řezu a pohledech, kóty RT u nároží. */
export const TERRAIN_DRAWINGS: Sample = {
  key: 'teren-vykresy',
  title: 'Terén ve výkresech – vrstevnice, řez, pohledy a kóty RT',
  kind: 'scena',
  date: '2026-12-24',
  description:
    'Vrstevnice po 0,5 m v půdorysu 1.NP, terén v Řezu A (dům se sklepem na základových pasech) a v pohledech, ' +
    'kóty RT u nároží braté z terénu a jedna zadaná ručně, kterou hlásí kontrola modelu.',
  build(c) {
    hillHouse(c);
    cellar(c);
    const styleId = Object.values(c.model.display.styles).find((x) => x.name === 'Projekt')?.id;
    const [section] = c.run('section.create', {
      ...{ start: vec(-9000, 3000), end: vec(20_000, 3000), scale: 50, styleId },
    });
    for (const [x, y] of [
      [-300, -300],
      [11_300, -300],
      [11_300, 8300],
      [-300, 8300],
    ] as const)
      // prettier-ignore
      c.run('planLevelDim.create', { storeyId: c.storeyId, point: vec(x, y), marker: 'circle' });
    const last = Object.values(c.model.planLevelDims).at(-1);
    c.run('planLevelDim.update', { levelDimId: last?.id, rt: -1000, ut: -900 });
    for (const s of Object.values(c.model.sections))
      if (s.id === section || s.name.includes('Jižní')) c.run('levelDim.terrain', { sectionId: s.id });
  },
};

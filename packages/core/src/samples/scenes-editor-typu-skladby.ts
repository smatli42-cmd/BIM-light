// Testovací scéna Editoru typů pro stěny, desky a střechy (docs/maketa-editor-typu-ostatni.md 2.1–2.3): typy ze
// seznamů makety – 7 stěn, 9 desek (z toho 3 ploché střechy) a 3 šikmé střechy, některé zatím nepoužité. Zleva dům se
// sedlovou střechou, plochá střecha s atikou a řada příček. Vymyšlená data, jen příkazy.
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

type L = readonly [material: string, thickness: number, fn: string, variable?: 'slope' | 'level'];

const LOAD = [
  'lime-plaster',
  'aerated-concrete',
  'insulation-xps',
  'bitumen-membrane',
  'pvc-membrane',
  'cement-screed',
  'pebble',
  'pedestals',
  'paving-concrete',
  'oak-solid',
];
/** Materiály navíc: název, kategorie, barva, šrafa, λ, hustota. */
const OWN = [
  ['Omítka silikonová', 'Omítky', '#e9e4d6', 'hatch.omitky', 0.7, 1800],
  ['Omítka soklová', 'Omítky', '#9b9484', 'hatch.omitky', 0.8, 1800],
  ['Systémová deska EPS', 'Izolace', '#ece6cf', 'hatch.tepelna-izolace', 0.034, 30],
  ['EPS kročejový', 'Izolace', '#e6e0c4', 'hatch.tepelna-izolace', 0.044, 13],
  ['Separační fólie', 'Izolace', '#c8d2d8', 'hatch.izolace-voda', 0.2, 1000],
] as const;
/** Ukázkové vlastnosti materiálů střech (v knihovně neurčené): λ, hustota. */
const PHYSICS = [
  ['Krokve s tepelnou izolací', 0.047, 90],
  ['Pojistná hydroizolace', 0.2, 1000],
  ['Parozábrana', 0.2, 1000],
  ['Krytina pálená', 1, 1900],
] as const;

const PLASTER: L = ['Omítka', 10, 'finish'];
const RENDER: L = ['Omítka silikonová', 10, 'finish'];
const EPS = 'Tepelná izolace EPS';
const XPS = 'Tepelná izolace XPS';
const RC = 'Železobeton';
const BIT: L = ['Hydroizolace asfaltová', 4, 'finish'];

const OUTER = { function: 'exterior', isExternal: true, loadBearing: true };
/** Stěny: název, vrstvy vně → uvnitř, vlastnosti. */
const WALLS: readonly (readonly [string, readonly L[], object])[] = [
  [
    'Obvodová zateplená 480',
    [RENDER, [EPS, 160, 'insulation'], ['Zdivo keramické', 300, 'core'], PLASTER],
    { ...OUTER, fireRating: 'REI 180 DP1' },
  ],
  ['Obvodová jednovrstvá 460', [RENDER, ['Pórobeton', 440, 'core'], PLASTER], OUTER],
  [
    'Suterénní s XPS',
    [
      ['Omítka soklová', 10, 'finish'],
      [XPS, 120, 'insulation'],
      [RC, 250, 'core'],
    ],
    { ...OUTER, function: 'foundation' },
  ],
  [
    'Nosná zeď 330',
    [
      ['Omítka', 15, 'finish'],
      ['Zdivo keramické', 300, 'core'],
      ['Omítka', 15, 'finish'],
    ],
    { function: 'interior', loadBearing: true, isExternal: false },
  ],
  [
    'Příčka 125',
    [
      ['Omítka', 5, 'finish'],
      ['Zdivo keramické', 115, 'core'],
      ['Omítka', 5, 'finish'],
    ],
    { function: 'partition', loadBearing: false, isExternal: false },
  ],
  [
    'Příčka SDK 100',
    [
      ['Sádrokarton', 12.5, 'finish'],
      ['Minerální vata', 75, 'core'],
      ['Sádrokarton', 12.5, 'finish'],
    ],
    { function: 'partition', loadBearing: false, isExternal: false },
  ],
  ['Železobetonová 200', [[RC, 200, 'core']], { function: 'interior', loadBearing: true, isExternal: false }],
];
/** Desky: značka, název, druh, nosná, vrstvy shora. */
const SLABS: readonly (readonly [string, string, string, boolean, readonly L[]])[] = [
  ['D1', 'Železobeton 250', 'structure', true, [[RC, 240, 'core'], PLASTER]],
  [
    'D2',
    'Základová deska 300',
    'structure',
    true,
    [
      [RC, 150, 'core'],
      ['Štěrk', 150, 'finish'],
    ],
  ],
  [
    'P1',
    'Podlaha s topením',
    'floor',
    false,
    [
      ['Dub masiv', 14, 'finish'],
      ['Anhydrit', 55, 'core'],
      ['Separační fólie', 1, 'insulation'],
      ['Systémová deska EPS', 30, 'insulation'],
      ['EPS kročejový', 30, 'insulation'],
    ],
  ],
  [
    'P2',
    'Podlaha na terénu',
    'floor',
    false,
    [
      ['Dub masiv', 14, 'finish'],
      ['Cementový potěr', 56, 'core'],
      [EPS, 160, 'insulation'],
    ],
  ],
  [
    'P3',
    'Podlaha dřevěná',
    'floor',
    false,
    [
      ['Dub masiv', 22, 'finish'],
      ['Minerální vata', 98, 'insulation'],
    ],
  ],
  [
    'SP1',
    'Strop podkroví',
    'ceiling',
    true,
    [
      ['Krokve s tepelnou izolací', 200, 'core'],
      ['Sádrokarton', 14, 'finish'],
    ],
  ],
  [
    'PS1',
    'Jednoplášťová, klíny',
    'roof',
    true,
    [
      ['Hydroizolace fólie PVC-P', 2, 'finish'],
      [EPS, 20, 'insulation', 'slope'],
      [EPS, 160, 'insulation'],
      BIT,
      [RC, 200, 'core'],
    ],
  ],
  [
    'PS3',
    'Obrácená, kačírek',
    'roof',
    true,
    [
      ['Kačírek 16/32', 50, 'finish'],
      [XPS, 160, 'insulation'],
      BIT,
      ['Beton prostý', 30, 'core', 'slope'],
      [RC, 200, 'core'],
    ],
  ],
  [
    'PS6',
    'Terasa na terčích',
    'roof',
    true,
    [
      ['Dlažba betonová 600 × 600', 40, 'finish'],
      ['Terče rektifikační (vzduchová vrstva)', 60, 'finish', 'level'],
      [XPS, 160, 'insulation'],
      BIT,
      ['Beton prostý', 30, 'core', 'slope'],
      [RC, 200, 'core'],
    ],
  ],
];

function materials(c: SampleContext) {
  const has = (name: string) => Object.values(c.model.materials).some((m) => m.name === name);
  c.run('material.load', { keys: LOAD });
  for (const [name, category, color, hatchId, lambda, density] of OWN)
    if (!has(name)) c.run('material.create', { name, category, color, hatchId, lambda, density });
  for (const [name, lambda, density] of PHYSICS)
    c.run('material.update', { materialId: material(c, name), lambda, density });
}

function material(c: SampleContext, name: string): Id {
  const m = Object.values(c.model.materials).find((x) => x.name === name);
  if (!m) throw new Error(`Ukázka: chybí materiál ${name}`);
  return m.id;
}

/** Vrstvy shora / zvenku v pořadí dat (index 0 = dole / uvnitř). */
const layers = (c: SampleContext, ls: readonly L[]) =>
  [...ls].reverse().map(([name, thickness, fn, variable]) => ({
    materialId: material(c, name),
    thickness,
    function: fn,
    ...(variable ? { variable } : {}),
  }));

/** Typy makety místo výchozích typů projektu; vrací id podle značky. */
function types(c: SampleContext): (mark: string) => Id {
  // Výchozí typy projektu uvolní jména i značky a zmizí, až budou nové (projekt nesmí být bez typu stěny).
  const old = Object.keys(c.model.wallTypes);
  old.forEach((typeId, i) => c.run('wallType.rename', { typeId, name: `Výchozí ${i + 1}` }));
  const walls = WALLS.map(
    ([name, ls, properties]) =>
      c.run('wallType.create', { name, layers: layers(c, ls), properties })[0] as Id,
  );
  for (const typeId of old) c.run('wallType.delete', { typeId });
  walls.forEach((typeId, i) => c.run('wallType.setMark', { typeId, mark: `S${i + 1}` }));
  for (const typeId of Object.keys(c.model.slabTypes)) c.run('slabType.delete', { typeId });
  const slabs = SLABS.map(
    ([mark, name, slabFunction, loadBearing, ls]) =>
      c.run('slabType.create', { mark, name, slabFunction, loadBearing, layers: layers(c, ls) })[0] as Id,
  );
  roofTypes(c);
  return (mark) =>
    walls[Number(mark.slice(1)) - 1] && mark.startsWith('S') && mark[1] !== 'P'
      ? (walls[Number(mark.slice(1)) - 1] as Id)
      : (slabs[SLABS.findIndex(([m]) => m === mark)] as Id);
}

const roofOf = (c: SampleContext, mark: string): Id =>
  Object.values(c.model.roofTypes).find((t) => t.mark === mark)?.id ?? '';

function roofTypes(c: SampleContext) {
  const names = { R1: 'Pálená krytina', R2: 'Plechová krytina', R3: 'Studená, bez podkroví' };
  for (const [mark, name] of Object.entries(names))
    c.run('roofType.update', { typeId: roofOf(c, mark), name });
  const wood = material(c, 'Dřevo');
  const typeId = roofOf(c, 'R1');
  const board = { materialId: wood, thickness: 20 };
  c.run('roofType.setOverhang', {
    typeId,
    rafterWidth: 80,
    eave: { ...board, placement: 'horizontal' },
    gable: { ...board, placement: 'parallel' },
  });
  c.run('roofType.setEdgeProfiles', {
    typeId,
    fascia: { materialId: wood, thickness: 24, height: 200, edges: 'eave' },
    gutter: { materialId: material(c, 'Krytina plechová'), shape: 'half', size: 125 },
  });
}

const rect = (x: number, y: number, w: number, d: number) => ({ a: vec(x, y), b: vec(x + w, y + d) });

const line = (c: SampleContext, typeId: Id, start: Vec2, end: Vec2) =>
  c.run('wall.create', {
    storeyId: c.storeyId,
    typeId,
    path: { kind: 'line', start, end },
    autoConnect: true,
  });

/** Dům 10 × 8 m se sedlovou střechou, příčkami, podlahami a stropem. */
function house(c: SampleContext, id: (mark: string) => Id) {
  const { storeyId } = c;
  const box = rect(0, 0, 10000, 8000);
  const wallIds = c.run('wall.rectangle', { storeyId, typeId: id('S1'), ...box });
  line(c, id('S4'), vec(480, 4000), vec(9520, 4000));
  for (const x of [3200, 6400]) line(c, id('S5'), vec(x, 480), vec(x, 4000));
  line(c, id('S6'), vec(5000, 4330), vec(5000, 7520));
  const floor = (mark: string, r: { a: Vec2; b: Vec2 }) =>
    c.run('slab.create', { storeyId, typeId: id(mark), rect: r, topOffset: 0 });
  floor('P1', rect(480, 480, 2720, 3520));
  floor('P1', rect(3325, 480, 3075, 3520));
  floor('P1', rect(6525, 480, 2995, 3520));
  floor('P2', rect(480, 4330, 4520, 3190));
  floor('P2', rect(5100, 4330, 4420, 3190));
  c.run('slab.create', { storeyId, typeId: id('D2'), rect: box, topOffset: -230 });
  const typeId = roofOf(c, 'R1');
  const roof = { storeyId, rect: box, shape: 'gable', slope: 35, overhang: 600, refOffset: 2800 };
  const [roofId = ''] = c.run('roof.create', { typeId, ...roof });
  c.run('wall.attachRoof', { wallIds, roofId });
}

/** Přístavba 8 × 6 m s plochou střechou, atikou a vpustí. */
function annex(c: SampleContext, id: (mark: string) => Id) {
  const { storeyId } = c;
  const x = 14000;
  const box = rect(x, 0, 8000, 6000);
  const height = { baseStoreyId: storeyId, baseOffset: 0, top: { kind: 'height', value: 3900 } };
  const wallIds = c.run('wall.rectangle', { storeyId, typeId: id('S1'), ...box, height });
  const [slabId = ''] = c.run('slab.create', {
    storeyId,
    typeId: id('PS1'),
    walls: { wallIds },
    topOffset: 3200,
  });
  c.run('drain.place', { slabId, points: [vec(x + 4000, 3000)] });
  c.run('slab.setDrainage', { slabIds: [slabId], mode: 'drains', slope: 2 });
  c.run('slab.create', { storeyId, typeId: id('D1'), rect: rect(x + 480, 480, 7040, 5040), topOffset: 0 });
  line(c, id('S3'), vec(x, 9000), vec(x + 4000, 9000));
  line(c, id('S7'), vec(x + 5000, 9000), vec(x + 8000, 9000));
}

export const EDITOR_TYPU_SKLADBY: Sample = {
  key: 'editor-typu-skladby',
  title: 'Editor typů – stěny, desky a střechy s velkým náhledem',
  kind: 'scena',
  date: '2026-12-22',
  description:
    'Dům se sedlovou střechou a přístavba s plochou střechou; 7 typů stěn, 9 desek a 3 střechy (některé nepoužité). ' +
    'Otevři s ?flags=editor-typu-skladby. Zkus: 1) Editor typů ▸ Stěny, S1: najeď na vrstvu v seznamu nebo v řezu – ' +
    'zvýrazní se obojí; klikni na kótu tloušťky a přepiš ji. 2) Klikni na číslo vrstvy: Rozdělit, Kopie, Smazat, tahem ' +
    'za číslo změníš pořadí. 3) Referenční čára – dlaždice a půdorys. 4) Tepelná technika – U a co se nezapočetlo. ' +
    '5) Desky ▸ PS1: Od vpusti k atice, spádová vrstva a vytažení. 6) Střechy ▸ R1: Okap a Štít, podbití, čelní prkno ' +
    'a žlab. 7) „Upravit jen kopii…“ přiřadí kopii kusům vybraným v modelu.',
  build(c) {
    materials(c);
    const id = types(c);
    house(c, id);
    annex(c, id);
  },
};

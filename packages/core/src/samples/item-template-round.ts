// Vymyšlené vlastní šablony s rotací a trubkou (navrh-3d-tvary T2): kulaté a oválné umyvadlo na desku a sifon.
// Slouží testům, scénáři AI i ukázce `tvary3d`.
import type { CustomTemplateDef, PartDef } from '../item-template/custom-types.ts';

/** Čtvrtkruh jako vyboulení hrany (tan 22,5°) a půlkruh. */
const QUARTER = Math.tan(Math.PI / 8);
const HALF = 1;

const CERAMIC = [
  { key: 'body', label: 'Keramika' },
  { key: 'metal', label: 'Kov' },
];

/**
 * Profil stěny mísy [poloměr, výška]: plochá pata, oblý vnější plášť, půlkruhový okraj tloušťky `stěna`, oblý
 * vnitřek a dno s výpustí uprostřed. `r` = vnější poloměr okraje.
 */
const bowlProfile = (r: string) => ({
  points: [
    [0, 0],
    [`${r} * 0.5`, 0],
    [r, 'výška - stěna / 2'],
    [`${r} - stěna`, 'výška - stěna / 2'],
    [`${r} * 0.5 - stěna / 2`, 'stěna'],
    [0, 'stěna'],
  ] as [string | number, string | number][],
  bulges: [0, 0.22, HALF, -0.2, 0, 0],
});

/** Bod profilu, kde okraj přechází do mísy – vyznačená hrana (v půdorysu druhá čára okraje). */
const INNER_RIM = 3;

const waste = (x: string, y: string): PartDef => ({
  id: 'v',
  name: 'Výpust',
  role: 'metal',
  shape: { kind: 'cylinder', axis: 'z', sides: 32 },
  ...{ x: `${x} - 32`, y: `${y} - 32`, z: 'stěna', dx: '64', dy: '64', dz: '4' },
});

/** Otvor pro odpad v desce (díl výřez pod umyvadlem). */
const hole = (x: string, y: string): PartDef => ({
  id: 'o',
  name: 'Otvor odpadu',
  role: 'výřez',
  shape: { kind: 'cylinder', axis: 'z', sides: 24 },
  ...{ x: `${x} - 22.5`, y: `${y} - 22.5`, z: '-60', dx: '45', dy: '45', dz: '60' },
});

const HEIGHT = { key: 'výška', label: 'Výška', unit: 'mm', default: 140, min: 100, max: 200 } as const;
const WALL = { key: 'stěna', label: 'Tloušťka stěny', unit: 'mm', default: 14, min: 8, max: 25 } as const;

/** Kulaté umyvadlo na desku ø 420 × 140. */
export const ROUND_BASIN: CustomTemplateDef = {
  name: 'Umyvadlo na desku kulaté',
  markPrefix: 'UM',
  function: 'fixture',
  mounts: ['faceTop', 'free'],
  seating: { kinds: ['top', 'recessed', 'under'], above: 20 },
  params: [{ key: 'průměr', label: 'Průměr', unit: 'mm', default: 420, min: 320, max: 500 }, HEIGHT, WALL],
  roles: CERAMIC,
  parts: [
    {
      id: 'm',
      name: 'Mísa',
      role: 'body',
      shape: { kind: 'revolve', axis: 'z', profile: bowlProfile('průměr / 2'), edges: [INNER_RIM] },
      ...{ x: 'průměr / 2', y: 'průměr / 2', z: '0' },
    },
    waste('průměr / 2', 'průměr / 2'),
    hole('průměr / 2', 'průměr / 2'),
  ],
};

/** Oválné umyvadlo na desku 560 × 400: stejný profil, měřítko kolmo na osu. */
export const OVAL_BASIN: CustomTemplateDef = {
  name: 'Umyvadlo na desku oválné',
  markPrefix: 'UM',
  function: 'fixture',
  mounts: ['faceTop', 'free'],
  seating: { kinds: ['top', 'recessed', 'under'], above: 20 },
  params: [
    { key: 'šířka', label: 'Šířka', unit: 'mm', default: 560, min: 400, max: 700 },
    { key: 'hloubka', label: 'Hloubka', unit: 'mm', default: 400, min: 300, max: 500 },
    HEIGHT,
    WALL,
  ],
  roles: CERAMIC,
  parts: [
    {
      id: 'm',
      name: 'Mísa',
      role: 'body',
      shape: {
        kind: 'revolve',
        axis: 'z',
        profile: bowlProfile('šířka / 2'),
        scale: [1, 'hloubka / šířka'],
        edges: [INNER_RIM],
      },
      ...{ x: 'šířka / 2', y: 'hloubka / 2', z: '0' },
    },
    waste('šířka / 2', 'hloubka / 2'),
    hole('šířka / 2', 'hloubka / 2'),
  ],
};

/** Trubkový sifon ø 32: jedna dutá trubka se smyčkou (ohyby R 40) do stěny, převlečná matice a růžice u stěny. */
export const TUBE_TRAP: CustomTemplateDef = {
  name: 'Sifon trubkový',
  markPrefix: 'SI',
  function: 'accessory',
  mounts: ['faceSide', 'free'],
  params: [
    { key: 'odstup', label: 'Osa odpadu od stěny', unit: 'mm', default: 200, min: 160, max: 300 },
    { key: 'přívod', label: 'Délka přívodu', unit: 'mm', default: 260, min: 120, max: 400 },
    { key: 'ohyb', label: 'Poloměr ohybu', unit: 'mm', default: 40, min: 25, max: 40 },
  ],
  roles: [{ key: 'metal', label: 'Kov' }],
  parts: [
    {
      id: 't',
      name: 'Trubka',
      role: 'metal',
      shape: {
        kind: 'tube',
        d: 32,
        wall: 1.5,
        bend: 'ohyb',
        path: [
          { x: 0, y: 0, z: 'přívod' },
          { x: 0, y: 0, z: 0 },
          { x: 0, y: '-2 * ohyb', z: 0 },
          { x: 0, y: '-2 * ohyb', z: '2 * ohyb' },
          { x: 0, y: '-odstup', z: '2 * ohyb' },
        ],
      },
      ...{ x: '35', y: 'odstup', z: '16' },
    },
    {
      id: 'm',
      name: 'Převlečná matice',
      role: 'metal',
      shape: {
        kind: 'revolve',
        axis: 'z',
        offset: 15,
        profile: {
          points: [
            [0, 0],
            [8, 0],
            [8, 22],
            [0, 22],
          ],
        },
      },
      ...{ x: '35', y: 'odstup', z: 'přívod - 40' },
    },
    {
      id: 'r',
      name: 'Růžice',
      role: 'metal',
      shape: {
        kind: 'revolve',
        axis: 'y',
        profile: {
          points: [
            [15, 0],
            [35, 0],
            [35, 3],
            [20, 12],
            [15, 12],
          ],
          bulges: [0, 0, QUARTER / 2, 0, 0],
        },
      },
      ...{ x: '35', y: '0', z: '16 + 2 * ohyb' },
    },
  ],
};

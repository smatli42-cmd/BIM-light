// Ukázkové šablony s tvary PS3 (navrh-p2b-sablony 4.2, 8, 10): válec, vytažený obrys, profil po dráze,
// kulatý výřez a výřez obrysem, stolek pro zkoušku rozsahů. Pro AI scénář, testy i ?ukazka=sablony-tvary.
// Data jsou vymyšlená.
import type { CustomTemplateDef } from '../item-template/custom-types.ts';
import { COFFEE_TABLE } from './item-template-defs.ts';

const mm = (key: string, label: string, def: number, min: number, max: number) =>
  ({ key, label, unit: 'mm', default: def, min, max }) as const;

/** Kulatý stůl: deska a noha jako válce (osa z), patka nízký válec. */
export const ROUND_TABLE: CustomTemplateDef = {
  name: 'Kulatý stůl na noze',
  markPrefix: 'ST',
  function: 'furniture',
  mounts: ['free'],
  params: [
    mm('průměr', 'Průměr', 900, 600, 1400),
    mm('výška', 'Výška', 750, 650, 800),
    mm('deska', 'Tloušťka desky', 30, 20, 50),
    mm('noha', 'Průměr nohy', 80, 50, 120),
  ],
  roles: [
    { key: 'top', label: 'Deska' },
    { key: 'frame', label: 'Noha' },
  ],
  parts: [
    {
      id: 'd',
      name: 'Deska',
      role: 'top',
      shape: { kind: 'cylinder', axis: 'z', sides: 48 },
      ...{ x: '0', y: '0', z: 'výška - deska', dx: 'průměr', dy: 'průměr', dz: 'deska' },
    },
    {
      id: 'n',
      name: 'Noha',
      role: 'frame',
      shape: { kind: 'cylinder', axis: 'z' },
      ...{ x: 'průměr/2 - noha/2', y: 'průměr/2 - noha/2', z: '10' },
      ...{ dx: 'noha', dy: 'noha', dz: 'výška - deska - 10' },
    },
    {
      id: 'p',
      name: 'Patka',
      role: 'frame',
      shape: { kind: 'cylinder', axis: 'z' },
      ...{ x: 'průměr/2 - 250', y: 'průměr/2 - 250', z: '0', dx: '500', dy: '500', dz: '10' },
    },
  ],
};

/** Křeslo: boky z obrysu (tvar L z boku, natažený do hloubky × výšky), sedák a opěradlo kvádry. */
export const ARMCHAIR: CustomTemplateDef = {
  name: 'Křeslo s tvarovanými boky',
  markPrefix: 'K',
  function: 'furniture',
  mounts: ['free'],
  params: [
    mm('šířka', 'Šířka', 800, 650, 1000),
    mm('hloubka', 'Hloubka', 800, 650, 950),
    mm('výška', 'Výška', 750, 650, 900),
    mm('bok', 'Šířka boku', 80, 50, 150),
  ],
  roles: [
    { key: 'body', label: 'Korpus' },
    { key: 'cushion', label: 'Čalounění' },
  ],
  parts: [
    {
      id: 'b',
      name: 'Bok',
      role: 'body',
      // Obrys z boku: vysoko u zad (u = 0), níž opěrka ruky; body v libovolném měřítku (fit stretch).
      shape: {
        kind: 'extrusion',
        axis: 'x',
        fit: 'stretch',
        contour: {
          points: [
            [0, 0],
            [10, 0],
            [10, 6],
            [3, 6],
            [3, 9],
            [0, 9],
          ],
        },
      },
      ...{ x: '0', y: '0', z: '0', dx: 'bok', dy: 'hloubka', dz: 'výška' },
      repeat: { count: '2', dx: 'šířka - bok' },
    },
    {
      id: 's',
      name: 'Sedák',
      role: 'cushion',
      shape: { kind: 'roundedBox', r: '20' },
      ...{ x: 'bok', y: 'hloubka*0.3', z: '250', dx: 'šířka - 2*bok', dy: 'hloubka*0.7', dz: '180' },
    },
    {
      id: 'o',
      name: 'Opěradlo',
      role: 'cushion',
      shape: { kind: 'box' },
      ...{ x: 'bok', y: '0', z: '250', dx: 'šířka - 2*bok', dy: 'hloubka*0.3', dz: 'výška - 250' },
    },
  ],
};

/** Odkládací stolek s nohami z trubky profilu `profileId` po svislé dráze. */
export const tubeTable = (profileId: string): CustomTemplateDef => ({
  name: 'Odkládací stolek trubkový',
  markPrefix: 'ST',
  function: 'furniture',
  mounts: ['free'],
  params: [
    mm('šířka', 'Šířka', 600, 400, 900),
    mm('hloubka', 'Hloubka', 500, 400, 800),
    mm('výška', 'Výška', 450, 350, 600),
    mm('deska', 'Tloušťka desky', 25, 18, 40),
  ],
  roles: [
    { key: 'top', label: 'Deska' },
    { key: 'frame', label: 'Nohy' },
  ],
  parts: [
    {
      id: 'd',
      name: 'Deska',
      role: 'top',
      shape: { kind: 'box' },
      ...{ x: '0', y: '0', z: 'výška - deska', dx: 'šířka', dy: 'hloubka', dz: 'deska' },
    },
    {
      id: 'n',
      name: 'Noha',
      role: 'frame',
      shape: {
        kind: 'pathProfile',
        profileId,
        path: [
          { x: 0, y: 0, z: 0 },
          { x: 0, y: 0, z: 'výška - deska' },
        ],
      },
      ...{ x: '40', y: '40', z: '0' },
      mirror: 'x',
      repeat: { count: '2', dy: 'hloubka - 80' },
    },
  ],
});

/** Kulatá průchodka do desky: krytka válec, výřez válec (kruhový otvor v hostiteli). */
export const GROMMET: CustomTemplateDef = {
  name: 'Průchodka kulatá',
  markPrefix: 'PR',
  function: 'hardware',
  mounts: ['faceTop'],
  seating: { kinds: ['recessed'], above: 3, maxAbove: 3 },
  params: [mm('průměr', 'Průměr otvoru', 60, 40, 100)],
  roles: [{ key: 'body', label: 'Krytka' }],
  parts: [
    {
      id: 'k',
      name: 'Krytka',
      role: 'body',
      shape: { kind: 'cylinder', axis: 'z' },
      ...{ x: '0', y: '0', z: '0', dx: 'průměr + 10', dy: 'průměr + 10', dz: '3' },
    },
    {
      id: 'v',
      name: 'Otvor',
      role: 'výřez',
      shape: { kind: 'cylinder', axis: 'z' },
      ...{ x: '5', y: '5', z: '-40', dx: 'průměr', dy: 'průměr', dz: '40' },
    },
  ],
};

/** Zápustná vanička s osmibokým otvorem: lem zaoblený kvádr, výřez obrysem (osa z, natažený). */
export const OCTAGON_TRAY: CustomTemplateDef = {
  name: 'Vanička osmiboká',
  markPrefix: 'V',
  function: 'fixture',
  mounts: ['faceTop'],
  seating: { kinds: ['recessed'], above: 5, maxAbove: 5 },
  params: [mm('šířka', 'Šířka', 400, 300, 600), mm('hloubka', 'Hloubka', 300, 200, 450)],
  roles: [{ key: 'body', label: 'Lem' }],
  parts: [
    {
      id: 'l',
      name: 'Lem',
      role: 'body',
      shape: { kind: 'roundedBox', r: '10' },
      ...{ x: '0', y: '0', z: '0', dx: 'šířka', dy: 'hloubka', dz: '5' },
    },
    {
      id: 'v',
      name: 'Otvor',
      role: 'výřez',
      shape: {
        kind: 'extrusion',
        axis: 'z',
        fit: 'stretch',
        contour: {
          points: [
            [1, 0],
            [3, 0],
            [4, 1],
            [4, 2],
            [3, 3],
            [1, 3],
            [0, 2],
            [0, 1],
          ],
        },
      },
      ...{ x: '20', y: '20', z: '-150', dx: 'šířka - 40', dy: 'hloubka - 40', dz: '150' },
    },
  ],
};

/** Stolek 4.3 s přísnější kontrolou police: výchozí míry projdou, nejnižší výška ne (zkouška rozsahů). */
export const FLEX_TABLE: CustomTemplateDef = {
  ...COFFEE_TABLE,
  name: 'Stolek s policí – zkouška rozsahů',
  checks: [{ formula: 'z_police + deska/2 + 100 <= výška - deska', message: 'Police musí být pod deskou.' }],
};

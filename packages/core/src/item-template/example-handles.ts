// Vzorová vlastní madla (STAV-p2b KOV): oblé třmenové madlo, plochý profil a válcový knopek. Osy úchytky čela:
// x = šířka, y = délka po čele, z = odstup od líce ven. Popis jazyka (frontHandle) vrací třmen jako příklad;
// stejná slouží testům a ukázce ?ukazka=vlastni-madla. Data jsou vymyšlená.
import type { CustomTemplateDef } from './custom-types.ts';

const HANDLE_ROLES = [{ key: 'metal', label: 'Kov' }];

/** Oblé třmenové madlo: dvě kulaté nožky a kulatá rukojeť, rozteč = osová vzdálenost nožek. */
export const ROUND_STIRRUP: CustomTemplateDef = {
  name: 'Třmen oblý',
  markPrefix: 'UCH',
  function: 'hardware',
  mounts: ['front'],
  params: [
    { key: 'rozteč', label: 'Rozteč', unit: 'mm', default: 128, min: 32, max: 1200, step: 32 },
    { key: 'průměr', label: 'Průměr', unit: 'mm', default: 12, min: 8, max: 30 },
    { key: 'odstup', label: 'Odstup od čela', unit: 'mm', default: 35, min: 20, max: 80 },
  ],
  derived: [],
  checks: [{ formula: 'odstup > 1.5*průměr', message: 'Odstup musí být větší než 1,5 průměru.' }],
  roles: HANDLE_ROLES,
  parts: [
    {
      id: 'n',
      name: 'Nožka',
      role: 'metal',
      shape: { kind: 'cylinder', axis: 'z' },
      ...{ x: '0', y: '0', z: '0', dx: 'průměr', dy: 'průměr', dz: 'odstup - průměr' },
      repeat: { count: '2', dy: 'rozteč' },
    },
    {
      id: 'r',
      name: 'Rukojeť',
      role: 'metal',
      shape: { kind: 'cylinder', axis: 'y' },
      ...{ x: '0', y: '0', z: 'odstup - průměr', dx: 'průměr', dy: 'rozteč + průměr', dz: 'průměr' },
    },
  ],
};

/** Plochý profil: plochá lišta na dvou nožkách. */
export const FLAT_PROFILE: CustomTemplateDef = {
  name: 'Profil plochý',
  markPrefix: 'UCH',
  function: 'hardware',
  mounts: ['front'],
  params: [
    { key: 'délka', label: 'Délka', unit: 'mm', default: 320, min: 60, max: 1200, step: 10 },
    { key: 'šířka', label: 'Šířka', unit: 'mm', default: 20, min: 10, max: 40 },
    { key: 'odstup', label: 'Odstup od čela', unit: 'mm', default: 25, min: 15, max: 60 },
  ],
  derived: [{ key: 'tl', formula: '5' }],
  checks: [],
  roles: HANDLE_ROLES,
  parts: [
    {
      id: 'n',
      name: 'Nožka',
      role: 'metal',
      shape: { kind: 'box' },
      ...{ x: 'šířka/2 - 4', y: '20', z: '0', dx: '8', dy: '8', dz: 'odstup - tl' },
      repeat: { count: '2', dy: 'délka - 48' },
    },
    {
      id: 'l',
      name: 'Lišta',
      role: 'metal',
      shape: { kind: 'roundedBox', r: '2' },
      ...{ x: '0', y: '0', z: 'odstup - tl', dx: 'šířka', dy: 'délka', dz: 'tl' },
    },
  ],
};

/** Válcový knopek: krček a hlava. */
export const ROUND_KNOB: CustomTemplateDef = {
  name: 'Knopek válcový',
  markPrefix: 'UCH',
  function: 'hardware',
  mounts: ['front'],
  params: [
    { key: 'průměr', label: 'Průměr', unit: 'mm', default: 25, min: 15, max: 50 },
    { key: 'odstup', label: 'Odstup od čela', unit: 'mm', default: 28, min: 15, max: 50 },
  ],
  derived: [{ key: 'hlava', formula: '12' }],
  checks: [],
  roles: HANDLE_ROLES,
  parts: [
    {
      id: 'k',
      name: 'Krček',
      role: 'metal',
      shape: { kind: 'cylinder', axis: 'z' },
      ...{ x: 'průměr/2 - 5', y: 'průměr/2 - 5', z: '0', dx: '10', dy: '10', dz: 'odstup - hlava' },
    },
    {
      id: 'h',
      name: 'Hlava',
      role: 'metal',
      shape: { kind: 'cylinder', axis: 'z' },
      ...{ x: '0', y: '0', z: 'odstup - hlava', dx: 'průměr', dy: 'průměr', dz: 'hlava' },
    },
  ],
};

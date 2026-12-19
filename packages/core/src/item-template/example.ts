// Vzorová šablona pro AI (navrh-p2b-sablony 4.3, PS5): konferenční stolek s policí. Popis jazyka
// (itemTemplate.language) ji vrací jako příklad; stejná slouží testům a ukázkám. Data jsou vymyšlená.
import type { CustomTemplateDef } from './custom-types.ts';

/** Příklad 4.3: konferenční stolek s policí (deska se zaoblenými rohy, čtyři nohy, volitelná police). */
export const COFFEE_TABLE: CustomTemplateDef = {
  name: 'Konferenční stolek s policí',
  markPrefix: 'ST',
  function: 'furniture',
  mounts: ['free'],
  params: [
    { key: 'šířka', label: 'Šířka', unit: 'mm', default: 1200, min: 600, max: 2000, step: 10 },
    { key: 'hloubka', label: 'Hloubka', unit: 'mm', default: 600, min: 400, max: 1000 },
    { key: 'výška', label: 'Výška', unit: 'mm', default: 420, min: 300, max: 600 },
    { key: 'deska', label: 'Tloušťka desky', unit: 'mm', default: 40, min: 18, max: 60 },
    { key: 'noha', label: 'Noha', unit: 'mm', default: 50, min: 30, max: 80 },
    { key: 'police', label: 'Police', unit: 'ano/ne', default: 1 },
  ],
  derived: [{ key: 'z_police', formula: '150' }],
  checks: [{ formula: 'z_police + 2*deska < výška', message: 'Police musí být pod deskou.' }],
  roles: [
    { key: 'top', label: 'Deska' },
    { key: 'frame', label: 'Nohy' },
  ],
  parts: [
    {
      id: 'd',
      name: 'Deska',
      role: 'top',
      shape: { kind: 'roundedBox', r: '10' },
      ...{ x: '0', y: '0', z: 'výška - deska', dx: 'šířka', dy: 'hloubka', dz: 'deska' },
    },
    {
      id: 'n',
      name: 'Noha',
      role: 'frame',
      shape: { kind: 'box' },
      ...{ x: '30', y: '0', z: '0', dx: 'noha', dy: 'noha', dz: 'výška - deska' },
      mirror: 'x',
      repeat: { count: '2', dy: 'hloubka - noha' },
    },
    {
      id: 'p',
      name: 'Police',
      role: 'top',
      shape: { kind: 'box' },
      when: 'police',
      ...{ x: '30 + noha', y: 'noha', z: 'z_police' },
      ...{ dx: 'šířka - 2*(30 + noha)', dy: 'hloubka - 2*noha', dz: 'deska/2' },
    },
  ],
};

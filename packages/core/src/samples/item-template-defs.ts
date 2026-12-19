// Ukázkové definice vlastních šablon předmětů (navrh-p2b-sablony 4.3, navrh-jednotny-predmet 5.1 J6): stejné
// pro AI scénář, testy i ukázku ?ukazka=sablony. Data jsou vymyšlená.
import type { CustomTemplateDef } from '../item-template/custom-types.ts';

// Příklad 4.3 je zároveň vzor pro AI v popisu jazyka (itemTemplate.language, PS5) – drží ho jádro šablon.
export { COFFEE_TABLE } from '../item-template/example.ts';

/** J6: elektrická zásuvka do boku skříňky – těleso na líci, výřez za zády přes tloušťku dílce. */
export const SIDE_SOCKET: CustomTemplateDef = {
  name: 'El. zásuvka do boku skříňky',
  markPrefix: 'EZ',
  function: 'electrical',
  mounts: ['faceSide'],
  params: [
    { key: 'šířka', label: 'Šířka', unit: 'mm', default: 80, min: 60, max: 240, step: 1 },
    { key: 'výška', label: 'Výška', unit: 'mm', default: 80, min: 60, max: 160 },
    { key: 'hloubka', label: 'Hloubka na líci', unit: 'mm', default: 12, min: 5, max: 40 },
    { key: 'krabice', label: 'Hloubka krabice', unit: 'mm', default: 18, min: 10, max: 40 },
  ],
  roles: [{ key: 'body', label: 'Rámeček' }],
  parts: [
    {
      id: 'r',
      name: 'Rámeček',
      role: 'body',
      shape: { kind: 'roundedBox', r: '4' },
      ...{ x: '0', y: '0', z: '0', dx: 'šířka', dy: 'hloubka', dz: 'výška' },
    },
    {
      id: 'v',
      name: 'Krabice',
      role: 'výřez',
      shape: { kind: 'box' },
      ...{ x: '10', y: '-krabice', z: '10', dx: 'šířka - 20', dy: 'krabice', dz: 'výška - 20' },
    },
  ],
};

// Vymyšlená šablona s odečítanými díly (STAV-tvary-3d O): umyvadlo z jednoho přechodu, ze kterého se odečte otvor
// baterie, přepad, výpust a kapsa pro sifon zezadu. Slouží testům, scénáři AI i ukázce `tvary3d`.
import type { CustomTemplateDef } from '../item-template/custom-types.ts';

const drill = (axis: 'y' | 'z') => ({ kind: 'cylinder' as const, axis, sides: 32 });

export const DRILLED_BASIN: CustomTemplateDef = {
  name: 'Umyvadlo s otvory',
  markPrefix: 'UO',
  function: 'fixture',
  mounts: ['free'],
  params: [
    { key: 'šířka', label: 'Šířka', unit: 'mm', default: 600, min: 500, max: 800 },
    { key: 'hloubka', label: 'Hloubka', unit: 'mm', default: 460, min: 420, max: 520 },
    { key: 'baterie', label: 'Průměr otvoru baterie', unit: 'mm', default: 35, min: 0, max: 40 },
  ],
  roles: [{ key: 'body', label: 'Keramika' }],
  parts: [
    {
      id: 't',
      name: 'Umyvadlo',
      role: 'body',
      shape: {
        kind: 'loft',
        axis: 'z',
        rimFillet: 5,
        baseFillet: 10,
        sections: [
          { at: 0, contour: { roundRect: ['šířka - 60', 'hloubka - 40', 20] }, shift: [0, -20] },
          { at: 150, contour: { roundRect: ['šířka', 'hloubka', 20] } },
        ],
        hollow: {
          bottomFillet: 30,
          sections: [
            {
              at: 150,
              contour: { roundRect: ['šířka - 40', 'hloubka - 150', 40] },
              shift: [0, 55],
              edge: true,
            },
            { at: 40, contour: { roundRect: ['šířka - 160', 'hloubka - 240', 40] }, shift: [0, 50] },
          ],
        },
      },
      ...{ x: 'šířka / 2', y: 'hloubka / 2', z: 0 },
    },
    {
      id: 'b',
      name: 'Otvor baterie',
      role: 'odečíst',
      when: 'baterie > 0',
      shape: drill('z'),
      ...{ x: '(šířka - baterie) / 2', y: '65 - baterie / 2', z: 60, dx: 'baterie', dy: 'baterie', dz: 100 },
    },
    {
      id: 'p',
      name: 'Přepad',
      role: 'odečíst',
      shape: drill('y'),
      ...{ x: 'šířka / 2 - 12', y: 70, z: 105, dx: 24, dy: 100, dz: 24 },
    },
    {
      id: 'v',
      name: 'Výpust',
      role: 'odečíst',
      shape: drill('z'),
      ...{ x: 'šířka / 2 - 23', y: 'hloubka / 2 + 27', z: -10, dx: 46, dy: 46, dz: 80 },
    },
    {
      id: 'k',
      name: 'Kapsa pro připojení',
      role: 'odečíst',
      shape: { kind: 'box' },
      ...{ x: 'šířka / 2 - 90', y: -10, z: -10, dx: 180, dy: 90, dz: 90 },
    },
  ],
};

// Vymyšlená šablona umyvadla na desku z jednoho kusu (STAV-tvary-3d K, Z): stěny mísy podle sklonu, dno se spádem
// a zaoblením, zespodu dutá skořepina, odečtená výpust. Slouží testům, scénáři AI i ukázce `tvary3d`.
import type { CustomTemplateDef } from '../item-template/custom-types.ts';

export const SHELL_BASIN: CustomTemplateDef = {
  name: 'Umyvadlo duté zespodu',
  markPrefix: 'UD',
  function: 'fixture',
  mounts: ['free'],
  params: [
    { key: 'šířka', label: 'Šířka', unit: 'mm', default: 620, min: 480, max: 900 },
    { key: 'hloubka', label: 'Hloubka', unit: 'mm', default: 440, min: 380, max: 520 },
    { key: 'sklon', label: 'Sklon stěn mísy', unit: '°', default: 72, min: 65, max: 85 },
    { key: 'stěna', label: 'Tloušťka stěny', unit: 'mm', default: 8, min: 6, max: 10 },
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
        rimFillet: 3,
        baseFillet: 2,
        sections: [
          { at: 0, contour: { roundRect: ['šířka - 12', 'hloubka - 12', 14] } },
          { at: 130, contour: { roundRect: ['šířka', 'hloubka', 14] } },
        ],
        hollow: {
          wall: 4,
          sections: [
            { at: 130, contour: { roundRect: ['šířka - 20', 'hloubka - 20', 12] }, edge: true },
            { at: 40, slope: ['sklon', 'sklon', 84, 'sklon'], fillet: 14 },
            { at: 32, contour: { ellipse: [90, 90] } },
          ],
        },
        shell: { wall: 'stěna', open: 'base' },
      },
      ...{ x: 'šířka / 2', y: 'hloubka / 2', z: 0 },
    },
    {
      id: 'v',
      name: 'Výpust',
      role: 'odečíst',
      shape: { kind: 'cylinder', axis: 'z', sides: 32 },
      ...{ x: 'šířka / 2 - 23', y: 'hloubka / 2 - 23', z: 10, dx: 46, dy: 46, dz: 40 },
    },
  ],
};

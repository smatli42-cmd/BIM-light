// Vymyšlené vlastní šablony s prohlubní (navrh-3d-tvary T4): závěsné umyvadlo, rohová vana s obrysem z bodů
// a nerezový dřez se dvěma nádobami. Slouží testům, scénáři AI i ukázce `tvary3d`.
import type { CustomTemplateDef } from '../item-template/custom-types.ts';

const BODY = [{ key: 'body', label: 'Keramika' }];

/** Závěsné umyvadlo 600 × 450 s mísou posunutou dopředu (vzadu plocha pro baterii). */
export const WALL_BASIN: CustomTemplateDef = {
  name: 'Umyvadlo závěsné vlastní',
  markPrefix: 'UZ',
  function: 'fixture',
  mounts: ['free'],
  params: [
    { key: 'šířka', label: 'Šířka', unit: 'mm', default: 600, min: 450, max: 800 },
    { key: 'hloubka', label: 'Hloubka', unit: 'mm', default: 450, min: 400, max: 520 },
    { key: 'okraj', label: 'Horní hrana', unit: 'mm', default: 850, min: 800, max: 900 },
    { key: 'mísa', label: 'Hloubka mísy', unit: 'mm', default: 120, min: 90, max: 130 },
  ],
  roles: BODY,
  parts: [
    {
      id: 't',
      name: 'Umyvadlo',
      role: 'body',
      shape: {
        kind: 'loft',
        axis: 'z',
        rimFillet: 6,
        baseFillet: 25,
        sections: [
          { at: -160, contour: { roundRect: ['šířka - 220', 'hloubka - 180', 10, 80] }, shift: [0, -90] },
          { at: 0, contour: { roundRect: ['šířka', 'hloubka', 10, 60] } },
        ],
        hollow: {
          smooth: true,
          bottomFillet: 30,
          sections: [
            {
              at: 0,
              contour: { superellipse: ['šířka - 80', 'hloubka - 150', 4] },
              shift: [0, 40],
              edge: true,
            },
            {
              at: '-mísa',
              contour: { superellipse: ['šířka - 300', 'hloubka - 300', 3] },
              shift: [0, -10],
            },
          ],
        },
      },
      ...{ x: 'šířka / 2', y: 'hloubka / 2', z: 'okraj' },
    },
  ],
};

/** Rohová vana: obrys z bodů (dvě stěny a oblouk), vnitřek odsazením. */
export const CORNER_TUB: CustomTemplateDef = {
  name: 'Vana rohová',
  markPrefix: 'VR',
  function: 'fixture',
  mounts: ['free'],
  params: [
    { key: 'výška', label: 'Výška', unit: 'mm', default: 560, min: 480, max: 650 },
    { key: 'hloubka', label: 'Hloubka vany', unit: 'mm', default: 420, min: 350, max: 460 },
    { key: 'okraj', label: 'Šířka okraje', unit: 'mm', default: 70, min: 50, max: 120 },
  ],
  roles: BODY,
  parts: [
    {
      id: 'v',
      name: 'Vana',
      role: 'body',
      shape: (() => {
        const outline = {
          points: [
            [0, 0],
            [1400, 0],
            [1400, 500],
            [500, 1400],
            [0, 1400],
          ] as [number, number][],
          bulges: [0, 0, 0.25, 0, 0],
        };
        return {
          kind: 'loft' as const,
          axis: 'z' as const,
          rimFillet: 10,
          sections: [
            { at: 0, contour: outline },
            { at: 'výška', contour: outline },
          ],
          hollow: {
            bottomFillet: 80,
            sections: [
              { at: 'výška', contour: { offset: outline, by: 'okraj' }, edge: true },
              { at: 'výška - hloubka', contour: { offset: outline, by: 'okraj + 110' } },
            ],
          },
        };
      })(),
      ...{ x: 0, y: 0, z: 0 },
    },
  ],
};

/** Dvojdřez = dva díly vedle sebe (Rozhodl Code 6), tenký plech. */
export const DOUBLE_SINK: CustomTemplateDef = {
  name: 'Dřez dvojitý',
  markPrefix: 'DD',
  function: 'fixture',
  mounts: ['free'],
  params: [{ key: 'šířka', label: 'Šířka', unit: 'mm', default: 800, min: 700, max: 900 }],
  roles: [{ key: 'metal', label: 'Nerez' }],
  parts: [0, 1].map((i) => ({
    id: `n${i}`,
    name: `Nádoba ${i + 1}`,
    role: 'metal',
    shape: {
      kind: 'loft' as const,
      axis: 'z' as const,
      sections: [-181, 0].map((at) => ({ at, contour: { roundRect: ['šířka / 2 - 10', 460, 40] } })),
      hollow: {
        wall: 1,
        bottomFillet: 20,
        sections: [0, -180].map((at) => ({ at, contour: { roundRect: ['šířka / 2 - 12', 458, 39] } })),
      },
    },
    ...{ x: `šířka / 4 + ${i} * šířka / 2`, y: 230, z: 900 },
  })),
};

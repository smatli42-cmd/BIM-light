// Vymyšlené vlastní šablony s přechodem mezi obrysy (navrh-3d-tvary T3): plné tělo závěsného WC se sedátkem
// a mýdlenka. Slouží testům, scénáři AI i ukázce `tvary3d`.
import type { CustomTemplateDef } from '../item-template/custom-types.ts';

/** Závěsné WC bez prohlubně: tělo ze čtyř obrysů „D“ a sedátko s poklopem (T3). */
export const WC_BODY: CustomTemplateDef = {
  name: 'Tělo závěsného WC',
  markPrefix: 'WT',
  function: 'fixture',
  mounts: ['free'],
  params: [
    { key: 'šířka', label: 'Šířka', unit: 'mm', default: 360, min: 330, max: 400 },
    { key: 'hloubka', label: 'Vyložení', unit: 'mm', default: 530, min: 480, max: 580 },
    { key: 'sedátko', label: 'Výška sedátka', unit: 'mm', default: 420, min: 380, max: 500 },
  ],
  derived: [{ key: 'okraj', formula: 'sedátko - 40' }],
  roles: [
    { key: 'body', label: 'Keramika' },
    { key: 'seat', label: 'Sedátko' },
  ],
  parts: [
    {
      id: 't',
      name: 'Tělo',
      role: 'body',
      shape: {
        kind: 'loft',
        axis: 'z',
        smooth: true,
        baseFillet: 20,
        rimFillet: 8,
        sections: [
          { at: 'okraj - 300', contour: { dShape: ['šířka * 0.6', 'hloubka * 0.5', 'hloubka * 0.2'] } },
          { at: 'okraj - 200', contour: { dShape: ['šířka * 0.68', 'hloubka * 0.64', 'hloubka * 0.28'] } },
          { at: 'okraj - 90', contour: { dShape: ['šířka * 0.92', 'hloubka * 0.9', 'hloubka * 0.4', 2.2] } },
          { at: 'okraj', contour: { dShape: ['šířka', 'hloubka', 'hloubka * 0.45', 2.2] } },
        ],
      },
      ...{ x: 'šířka / 2', y: 0, z: 0 },
    },
    {
      id: 's',
      name: 'Sedátko s poklopem',
      role: 'seat',
      shape: {
        kind: 'loft',
        axis: 'z',
        rimFillet: 12,
        baseFillet: 4,
        sections: [0, 36].map((at) => ({
          at,
          contour: { dShape: ['šířka', 'hloubka - 80', 'hloubka * 0.45 - 80', 2.2] },
        })),
      },
      ...{ x: 'šířka / 2', y: 80, z: 'okraj + 4' },
    },
  ],
};

/** Mýdlenka: hranatá pata přechází do oválného okraje. */
export const SOAP_DISH: CustomTemplateDef = {
  name: 'Mýdlenka',
  markPrefix: 'MY',
  function: 'accessory',
  mounts: ['faceTop', 'free'],
  seating: { kinds: ['top', 'recessed', 'under'], above: 20 },
  params: [
    { key: 'šířka', label: 'Šířka', unit: 'mm', default: 130, min: 100, max: 160 },
    { key: 'hloubka', label: 'Hloubka', unit: 'mm', default: 90, min: 70, max: 110 },
  ],
  roles: [{ key: 'body', label: 'Keramika' }],
  parts: [
    {
      id: 'm',
      name: 'Miska',
      role: 'body',
      shape: {
        kind: 'loft',
        axis: 'z',
        rimFillet: 5,
        baseFillet: 2,
        sections: [
          { at: 0, contour: { offset: { roundRect: ['šířka', 'hloubka', 12] }, by: 18 } },
          { at: 24, contour: { ellipse: ['šířka', 'hloubka'] } },
        ],
      },
      ...{ x: 'šířka / 2', y: 'hloubka / 2', z: 0 },
    },
  ],
};

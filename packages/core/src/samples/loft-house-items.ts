// Vlastní šablony předmětů domu s podkrovím, které knihovna nemá: sprchový kout, pračka, tepelné čerpadlo se
// zásobníkem a televize. Jazyk šablon popisuje dotaz itemTemplate.language; data jsou vymyšlená.
import type { CustomTemplateDef } from '../item-template/custom-types.ts';

const mm = (key: string, label: string, value: number, min: number, max: number) => ({
  ...{ key, label, unit: 'mm' as const, default: value, min, max },
});

/** Sprchový kout: vanička ve výklenku, pevné sklo zleva (při pohledu od vstupu) a hlavice na zdi. */
export const SHOWER: CustomTemplateDef = {
  name: 'Sprchový kout',
  markPrefix: 'SK',
  function: 'fixture',
  mounts: ['free'],
  params: [mm('width', 'Šířka', 1400, 800, 1800), mm('depth', 'Hloubka', 850, 700, 1200)],
  roles: [
    { key: 'ceramic', label: 'vanička' },
    { key: 'glass', label: 'sklo' },
    { key: 'metal', label: 'kov' },
  ],
  parts: [
    {
      ...{ id: 'v', name: 'Vanička', role: 'ceramic', shape: { kind: 'roundedBox', r: '20' } },
      ...{ x: '0', y: '0', z: '0', dx: 'width', dy: 'depth', dz: '35' },
    },
    {
      ...{ id: 'o', name: 'Odtok', role: 'metal', shape: { kind: 'cylinder', axis: 'z' } },
      ...{ x: 'width / 2 - 55', y: 'depth / 2 - 55', z: '35', dx: '110', dy: '110', dz: '4' },
    },
    {
      ...{ id: 's', name: 'Pevné sklo', role: 'glass', shape: { kind: 'box' } },
      ...{ x: '0', y: 'depth - 10', z: '35', dx: 'width - 650', dy: '8', dz: '1965' },
    },
    {
      ...{ id: 't', name: 'Sprchová tyč', role: 'metal', shape: { kind: 'cylinder', axis: 'z' } },
      ...{ x: 'width / 2 - 12', y: '30', z: '1050', dx: '24', dy: '24', dz: '1100' },
    },
    {
      ...{ id: 'h', name: 'Hlavice', role: 'metal', shape: { kind: 'cylinder', axis: 'z' } },
      ...{ x: 'width / 2 - 110', y: '60', z: '2100', dx: '220', dy: '220', dz: '15' },
    },
  ],
};

/** Automatická pračka s předním plněním. */
export const WASHER: CustomTemplateDef = {
  name: 'Pračka',
  markPrefix: 'PR',
  function: 'appliance',
  mounts: ['free'],
  params: [mm('width', 'Šířka', 600, 400, 700), mm('depth', 'Hloubka', 580, 400, 700)],
  roles: [
    { key: 'body', label: 'plášť' },
    { key: 'glass', label: 'dvířka' },
  ],
  parts: [
    {
      ...{ id: 'p', name: 'Plášť', role: 'body', shape: { kind: 'box' } },
      ...{ x: '0', y: '0', z: '0', dx: 'width', dy: 'depth - 20', dz: '850' },
    },
    {
      ...{ id: 'd', name: 'Dvířka', role: 'glass', shape: { kind: 'cylinder', axis: 'y' } },
      ...{ x: 'width / 2 - 170', y: 'depth - 20', z: '270', dx: '340', dy: '20', dz: '340' },
    },
  ],
};

/** Vnitřní jednotka tepelného čerpadla se zásobníkem teplé vody. */
export const HEAT_PUMP: CustomTemplateDef = {
  name: 'Tepelné čerpadlo se zásobníkem',
  markPrefix: 'TC',
  function: 'appliance',
  mounts: ['free'],
  params: [mm('width', 'Šířka', 600, 500, 800), mm('depth', 'Hloubka', 600, 500, 800)],
  roles: [
    { key: 'body', label: 'plášť' },
    { key: 'metal', label: 'displej' },
  ],
  parts: [
    {
      ...{ id: 'p', name: 'Plášť', role: 'body', shape: { kind: 'roundedBox', r: '25' } },
      ...{ x: '0', y: '0', z: '20', dx: 'width', dy: 'depth - 10', dz: '1780' },
    },
    {
      ...{ id: 'd', name: 'Displej', role: 'metal', shape: { kind: 'box' } },
      ...{ x: 'width / 2 - 100', y: 'depth - 10', z: '1350', dx: '200', dy: '10', dz: '120' },
    },
  ],
};

/** Televize na podstavci. */
export const TELEVISION: CustomTemplateDef = {
  name: 'Televize',
  markPrefix: 'TV',
  function: 'appliance',
  mounts: ['free'],
  params: [mm('width', 'Šířka', 1230, 700, 1800), mm('depth', 'Hloubka podstavce', 240, 150, 350)],
  roles: [{ key: 'body', label: 'plášť' }],
  parts: [
    {
      ...{ id: 'n', name: 'Podstavec', role: 'body', shape: { kind: 'box' } },
      ...{ x: 'width / 2 - 200', y: '0', z: '0', dx: '400', dy: 'depth', dz: '15' },
    },
    {
      ...{ id: 'k', name: 'Stojna', role: 'body', shape: { kind: 'box' } },
      ...{ x: 'width / 2 - 40', y: 'depth / 2 - 15', z: '15', dx: '80', dy: '30', dz: '65' },
    },
    {
      ...{ id: 'o', name: 'Obrazovka', role: 'body', shape: { kind: 'box' } },
      ...{ x: '0', y: 'depth / 2 - 20', z: '80', dx: 'width', dy: '40', dz: 'width * 0.58' },
    },
  ],
};
